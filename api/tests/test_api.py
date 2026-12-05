import json
import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import func, select

import app.engine
from app import auth, db
from app.main import app as api
from tests import fake_engine

ENGINE_FUNCS = [
    "detect_mode",
    "scope_of",
    "emissions_kg",
    "parse_csv",
    "footprint",
    "rank_actions",
    "benchmark",
    "projection",
    "factors",
    "benchmarks",
]
CAFE = {
    "name": "Test Café",
    "business_type": "restaurant",
    "building_id": None,
    "floor_area_m2": 180,
    "lng": -79.68,
    "lat": 43.45,
}
ROWS = [
    {
        "period_start": "2025-01-01",
        "period_end": "2025-01-31",
        "category": "electricity",
        "quantity": 4200,
        "unit": "kWh",
    },
    {
        "period_start": "2025-01-01",
        "period_end": "2025-01-31",
        "category": "natural_gas",
        "quantity": 610,
        "unit": "m3",
    },
]


@pytest.fixture
def client(tmp_path, monkeypatch):
    # Use the real engine once feat/engine has merged; until then, the contract-shaped fake.
    if not hasattr(app.engine, "footprint"):
        for name in ENGINE_FUNCS:
            monkeypatch.setattr(
                app.engine, name, getattr(fake_engine, name), raising=False
            )
    monkeypatch.delenv("CLERK_JWKS_URL", raising=False)
    db.init_db(f"sqlite:///{tmp_path}/test.db")
    return TestClient(api)


def test_full_year_estimate(client):
    bid = client.post("/api/businesses", json=CAFE).json()["id"]
    client.post(f"/api/businesses/{bid}/activities", json=ROWS)
    url = f"/api/businesses/{bid}"
    entered = client.get(f"{url}/footprint?year=2025").json()
    full = client.get(f"{url}/footprint?year=2025&full_year=true").json()
    assert entered["estimate"] is None
    # one January hydro and gas bill, scaled to a year: more than the bills, with the bills still reported
    assert full["estimate"]["entered_t"] == entered["total_t"]
    assert full["total_t"] > 5 * entered["total_t"]
    assert {r["category"] for r in full["estimate"]["scaled"]} == {"electricity", "natural_gas"}
    assert full["by_month"] == entered["by_month"]
    for path in ("actions", "benchmark", "projection"):
        assert client.get(f"{url}/{path}?year=2025&full_year=true").status_code == 200
    plain_led = client.get(f"{url}/actions?year=2025").json()
    full_led = client.get(f"{url}/actions?year=2025&full_year=true").json()
    assert max(a["reduction_t_per_year"] for a in full_led) > max(a["reduction_t_per_year"] for a in plain_led)
    assert all(a["first_step"] for a in full_led)


def test_demo_happy_path(client):
    b = client.post("/api/businesses", json=CAFE).json()
    assert b["mode"] == "small_business" and b["id"] and b["created_at"]
    bid = b["id"]
    assert client.get(f"/api/businesses/{bid}").json()["name"] == "Test Café"

    r = client.post(f"/api/businesses/{bid}/activities", json=ROWS)
    assert r.status_code == 200 and r.json() == {"imported": 2, "errors": []}

    # bad JSON rows reject the whole request
    assert (
        client.post(
            f"/api/businesses/{bid}/activities", json=[{**ROWS[0], "quantity": -1}]
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/businesses/{bid}/activities", json=[{**ROWS[0], "unit": "MWh"}]
        ).status_code
        == 422
    )

    csv = (
        b"period_start,period_end,category,quantity,unit,subcategory,notes\n"
        b"2025-02-01,2025-02-28,electricity,3900,kWh,,Feb\n"
        b"2025-02-01,2025-02-28,unicorns,1,kg,,bad\n"
        b"2025-03-31,2025-03-01,natural_gas,500,m3,,end before start\n"
    )
    r = client.post(
        f"/api/businesses/{bid}/activities/csv",
        files={"file": ("a.csv", csv, "text/csv")},
    ).json()
    assert r["imported"] == 1 and len(r["errors"]) == 2
    assert all(isinstance(e["row"], int) and e["message"] for e in r["errors"])

    acts = client.get(f"/api/businesses/{bid}/activities").json()
    assert len(acts) == 3 and {a["source"] for a in acts} == {"form", "csv"}
    assert all(a["scope"] in (1, 2, 3) and a["kg_co2e"] >= 0 for a in acts)

    fp = client.get(f"/api/businesses/{bid}/footprint?year=2025").json()
    assert (
        fp["year"] == 2025
        and fp["total_t"] > 0
        and set(fp["by_scope"]) == {"1", "2", "3"}
    )
    assert {"by_category", "by_month", "intensity_kg_m2", "factors_used"} <= fp.keys()

    actions = client.get(f"/api/businesses/{bid}/actions").json()
    costs = [a["cost_per_tonne_cad"] for a in actions]
    assert costs == sorted(costs)

    bench = client.get(f"/api/businesses/{bid}/benchmark").json()
    assert {
        "property_type",
        "intensity_kg_m2",
        "peer_median_kg_m2",
        "percentile",
        "peer_count",
        "source",
    } <= bench.keys()

    proj = client.get(f"/api/businesses/{bid}/projection").json()
    assert proj["years"][0] == 2025 and proj["years"][-1] == 2050
    assert (
        len(proj["baseline_t"])
        == len(proj["with_actions_t"])
        == len(proj["target_t"])
        == len(proj["years"])
    )


def test_delete_business_removes_it_and_its_activities(client):
    keep = client.post("/api/businesses", json=CAFE).json()["id"]
    bid = client.post("/api/businesses", json={**CAFE, "name": "Going"}).json()["id"]
    client.post(f"/api/businesses/{keep}/activities", json=ROWS)
    client.post(f"/api/businesses/{bid}/activities", json=ROWS)

    r = client.delete(f"/api/businesses/{bid}")
    assert r.status_code == 200 and r.json() == {"deleted": True}
    assert client.get(f"/api/businesses/{bid}").status_code == 404
    assert client.get(f"/api/businesses/{bid}/activities").status_code == 404
    assert client.delete(f"/api/businesses/{bid}").status_code == 404
    with db.SessionLocal() as s:
        left = s.scalars(select(db.Activity.business_id)).all()
    assert left and uuid.UUID(bid) not in left  # its rows are gone, nobody else's are

    ids = [b["id"] for b in client.get("/api/businesses").json()]
    assert keep in ids and bid not in ids
    assert len(client.get(f"/api/businesses/{keep}/activities").json()) == 2


def test_deleting_the_last_business_brings_the_demos_back(client):
    for b in client.get("/api/businesses").json():
        assert client.delete(f"/api/businesses/{b['id']}").status_code == 200
    again = client.get("/api/businesses").json()
    assert len(again) == 3 and all("(demo)" in b["name"] for b in again)


def test_public_routes(client):
    assert client.get("/health").json() == {"ok": True, "demo": True}
    assert client.get("/api/detect?floor_area_m2=9000&business_type=office").json() == {
        "mode": "large_property"
    }
    assert (
        client.get("/api/detect?floor_area_m2=100&business_type=nope").status_code
        == 422
    )
    assert isinstance(client.get("/api/factors").json(), list)
    assert isinstance(client.get("/api/benchmarks").json(), list)


def test_vercel_without_clerk_refuses_private_routes(client, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    r = client.get("/api/businesses")
    assert r.status_code == 500 and "CLERK_JWKS_URL" in r.json()["detail"]
    assert client.get("/api/factors").status_code == 200  # public data still works


def test_local_demo_refuses_account_token(client):
    assert (
        client.post("/api/businesses", json=CAFE, headers=hdr(token())).status_code
        == 503
    )
    assert (
        client.put(
            "/api/businesses/import/deadbeef", json={"business": CAFE, "activities": []}
        ).status_code
        == 401
    )


def test_csv_too_large(client):
    bid = client.post("/api/businesses", json=CAFE).json()["id"]
    big = b"period_start,period_end,category,quantity,unit\n" + b"x" * (2 * 1024 * 1024)
    assert (
        client.post(
            f"/api/businesses/{bid}/activities/csv", files={"file": ("a.csv", big)}
        ).status_code
        == 413
    )


def test_demo_seed(client):
    bs = client.get("/api/businesses").json()
    assert [b["mode"] for b in bs] == [
        "small_business",
        "small_business",
        "large_property",
    ]
    for b in bs:
        acts = client.get(f"/api/businesses/{b['id']}/activities").json()
        assert {a["scope"] for a in acts} == {1, 2, 3}
        assert {a["period_start"][:7] for a in acts} == {
            f"2025-{m:02d}" for m in range(1, 13)
        }
    assert len(client.get("/api/businesses").json()) == 3  # seeds once


# --- Clerk JWT mode ---------------------------------------------------------------------------

KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
ISSUER = "https://clerk.example.dev"


def token(sub="user_a", key=KEY, **claims):
    now = int(time.time())
    payload = {
        "sub": sub,
        "iss": ISSUER,
        "iat": now,
        "nbf": now - 5,
        "exp": now + 60,
        "azp": "http://localhost:3000",
        **claims,
    }
    return jwt.encode(payload, key, algorithm="RS256", headers={"kid": "k1"})


@pytest.fixture
def clerk(client, monkeypatch):
    jwk = {
        **json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(KEY.public_key())),
        "kid": "k1",
        "use": "sig",
        "alg": "RS256",
    }
    monkeypatch.setenv(
        "CLERK_JWKS_URL", "https://clerk.example.dev/.well-known/jwks.json"
    )
    monkeypatch.setenv("CLERK_ISSUER", ISSUER)
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda self: {"keys": [jwk]})
    auth.jwks_client.cache_clear()
    yield client
    auth.jwks_client.cache_clear()


def hdr(t):
    return {"Authorization": f"Bearer {t}"}


def test_jwt_required_and_checked(clerk):
    assert clerk.get("/health").json()["demo"] is False
    assert clerk.get("/api/businesses").status_code == 401
    assert clerk.get("/api/businesses", headers=hdr("garbage")).status_code == 401
    other_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert (
        clerk.get("/api/businesses", headers=hdr(token(key=other_key))).status_code
        == 401
    )
    assert (
        clerk.get(
            "/api/businesses", headers=hdr(token(exp=int(time.time()) - 10))
        ).status_code
        == 401
    )
    assert (
        clerk.get(
            "/api/businesses", headers=hdr(token(iss="https://evil.dev"))
        ).status_code
        == 401
    )
    assert (
        clerk.get(
            "/api/businesses", headers=hdr(token(azp="https://evil.dev"))
        ).status_code
        == 401
    )
    names = [
        b["name"] for b in clerk.get("/api/businesses", headers=hdr(token())).json()
    ]
    assert len(names) == 3 and all(
        "(demo)" in n for n in names
    )  # new account gets the demos


def test_new_account_onboarding_first_gets_demos_once(clerk):
    h = hdr(token("user_new"))
    assert clerk.post("/api/businesses", json=CAFE, headers=h).status_code == 200
    assert len(clerk.get("/api/businesses", headers=h).json()) == 4
    assert (
        len(clerk.get("/api/businesses", headers=hdr(token("user_other"))).json()) == 3
    )


def test_additional_origins_keep_existing_account_access(clerk, monkeypatch):
    primary = "https://primary.example"
    legacy = "https://legacy.example"
    monkeypatch.setenv("CORS_ORIGINS", primary)
    monkeypatch.setenv("CORS_ADDITIONAL_ORIGINS", f" {legacy}, ")
    assert auth.cors_origins() == [primary, legacy]
    for origin in (primary, legacy):
        response = clerk.get("/api/businesses", headers=hdr(token(azp=origin)))
        assert response.status_code == 200
    assert clerk.get(
        "/api/businesses", headers=hdr(token(azp="https://unlisted.example"))
    ).status_code == 401


def test_buildings_and_bills_survive_a_new_session(clerk):
    first = hdr(token(sid="session_one"))
    building = {**CAFE, "building_id": "oakville-123"}
    saved = clerk.post("/api/businesses", json=building, headers=first).json()
    path = f"/api/businesses/{saved['id']}"
    assert clerk.post(f"{path}/activities", json=ROWS, headers=first).status_code == 200

    with TestClient(api) as other_browser:
        second = hdr(token(sid="session_two"))
        response = other_browser.get("/api/businesses", headers=second)
        assert response.headers["cache-control"] == "private, no-store"
        loaded = next(b for b in response.json() if b["id"] == saved["id"])
        assert {key: loaded[key] for key in building} == building
        assert other_browser.get(path, headers=second).json() == loaded
        bills = other_browser.get(f"{path}/activities", headers=second).json()
        assert {bill["category"]: bill["quantity"] for bill in bills} == {
            row["category"]: row["quantity"] for row in ROWS
        }


def test_browser_recovery_is_atomic_and_account_scoped(clerk):
    path = "/api/businesses/import/deadbeef"
    first = hdr(token(sid="session_one"))
    rows = [{**row, "source": "csv"} for row in ROWS]
    payload = {"business": CAFE, "activities": rows}
    assert clerk.put(path, json=payload).status_code == 401
    invalid = {**payload, "activities": [rows[0], {**rows[1], "unit": "unknown"}]}
    assert clerk.put(path, json=invalid, headers=first).status_code == 422
    assert CAFE["name"] not in [
        b["name"] for b in clerk.get("/api/businesses", headers=first).json()
    ]

    result = clerk.put(path, json=payload, headers=first)
    assert result.status_code == 200
    building = result.json()
    api_path = f"/api/businesses/{building['id']}"
    second = hdr(token(sid="session_two"))
    assert clerk.put(path, json=payload, headers=second).json()["id"] == building["id"]
    bills = clerk.get(f"{api_path}/activities", headers=second).json()
    assert len(bills) == len(rows)
    assert all(bill["source"] == "csv" for bill in bills)
    other = hdr(token("user_b"))
    assert clerk.get(api_path, headers=other).status_code == 404
    assert clerk.put(path, json=payload, headers=other).json()["id"] != building["id"]


def test_browser_recovery_preserves_legacy_name_and_refrigerant(clerk):
    headers = hdr(token())
    building = {**CAFE, "name": "A" * 201}
    refrigerant = {
        **ROWS[0],
        "category": "refrigerant",
        "quantity": 3,
        "unit": "kg",
        "subcategory": None,
        "source": "csv",
    }
    assert clerk.post("/api/businesses", json=building, headers=headers).status_code == 422
    saved = clerk.put(
        "/api/businesses/import/abcdef12",
        json={"business": building, "activities": [refrigerant]},
        headers=headers,
    )
    assert saved.status_code == 200
    assert saved.json()["name"] == building["name"]
    rows = clerk.get(f"/api/businesses/{saved.json()['id']}/activities", headers=headers).json()
    assert len(rows) == 1
    assert rows[0]["subcategory"] == "R-410A"
    assert rows[0]["quantity"] == 3


def test_other_users_business_is_404(clerk):
    bid = clerk.post("/api/businesses", json=CAFE, headers=hdr(token("user_a"))).json()[
        "id"
    ]
    assert (
        clerk.get(f"/api/businesses/{bid}", headers=hdr(token("user_a"))).status_code
        == 200
    )
    b = hdr(token("user_b"))
    for path in [
        "",
        "/activities",
        "/footprint",
        "/actions",
        "/benchmark",
        "/projection",
    ]:
        assert (
            clerk.get(f"/api/businesses/{bid}{path}", headers=b).status_code == 404
        ), path
    assert (
        clerk.post(
            f"/api/businesses/{bid}/activities", json=ROWS, headers=b
        ).status_code
        == 404
    )
    assert (
        clerk.post(
            f"/api/businesses/{bid}/activities/csv",
            files={"file": ("a.csv", b"x")},
            headers=b,
        ).status_code
        == 404
    )
    assert bid not in [x["id"] for x in clerk.get("/api/businesses", headers=b).json()]
    assert clerk.delete(f"/api/businesses/{bid}", headers=b).status_code == 404
    assert (
        clerk.get(f"/api/businesses/{bid}", headers=hdr(token("user_a"))).status_code
        == 200
    )


def test_seed_reference(client, tmp_path):
    from scripts.seed_reference import seed

    db.init_db(f"sqlite:///{tmp_path}/ref.db")
    with db.SessionLocal() as s:
        for _ in range(2):  # idempotent
            seed(s)
        assert s.scalar(select(func.count()).select_from(db.EmissionFactor)) == len(
            app.engine.factors()
        )
        assert s.scalar(select(func.count()).select_from(db.BenchmarkRow)) == len(
            app.engine.benchmarks()
        )
