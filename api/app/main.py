import logging
import os
import uuid
from datetime import date
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, HTTPException, Path, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, ValidationError, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import db, engine, seed
from app.auth import DEMO_USER, cors_origins, current_user

log = logging.getLogger(__name__)
MAX_CSV_BYTES = 2 * 1024 * 1024

BusinessType = Literal[
    "office",
    "retail",
    "restaurant",
    "grocery",
    "warehouse",
    "manufacturing",
    "multifamily_residential",
    "hotel",
    "property_owner",
    "other",
]
Category = Literal[
    "electricity",
    "natural_gas",
    "gasoline",
    "diesel",
    "propane",
    "refrigerant",
    "waste",
    "freight",
    "business_travel",
    "commuting",
    "purchased_goods",
    "purchased_services",
]


class BusinessDetails(BaseModel):
    name: str = Field(min_length=1)
    business_type: BusinessType
    building_id: str | None = None
    floor_area_m2: float = Field(gt=0)
    lng: float | None = Field(default=None, ge=-180, le=180)
    lat: float | None = Field(default=None, ge=-90, le=90)


class BusinessCreate(BusinessDetails):
    name: str = Field(min_length=1, max_length=200)


class ActivityInput(BaseModel):
    period_start: date
    period_end: date
    category: Category
    quantity: float = Field(ge=0)
    unit: str = Field(min_length=1)
    subcategory: str | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def _period(self):
        if self.period_end < self.period_start:
            raise ValueError("period_end is before period_start")
        return self


class BrowserActivity(ActivityInput):
    source: Literal["form", "csv"]

    @model_validator(mode="after")
    def preserve_legacy_refrigerant(self):
        if self.category == "refrigerant" and not self.subcategory:
            self.subcategory = "R-410A"  # The browser mock used its first refrigerant factor.
        return self


class BrowserBuilding(BaseModel):
    business: BusinessDetails
    activities: list[BrowserActivity]


app = FastAPI(title="ac0rn API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    with db.SessionLocal() as s:
        yield s


DB = Annotated[Session, Depends(get_db)]
User = Annotated[str, Depends(current_user)]


def business_out(b: db.Business) -> dict:
    return {
        "id": str(b.id),
        "name": b.name,
        "business_type": b.business_type,
        "mode": b.mode,
        "building_id": b.building_id,
        "floor_area_m2": b.floor_area_m2,
        "lng": b.lng,
        "lat": b.lat,
        "created_at": b.created_at.isoformat(),
    }


def activity_out(a: db.Activity) -> dict:
    return {
        "id": str(a.id),
        "period_start": a.period_start.isoformat(),
        "period_end": a.period_end.isoformat(),
        "category": a.category,
        "quantity": a.quantity,
        "unit": a.unit,
        "subcategory": a.subcategory,
        "notes": a.notes,
        "scope": a.scope,
        "kg_co2e": a.kg_co2e,
        "source": a.source,
    }


def build_activity(
    business_id: uuid.UUID, a: ActivityInput, source: str
) -> db.Activity:
    """Price one activity with the engine. Raises ValueError on an unknown unit/subcategory."""
    data = a.model_dump(mode="json")
    return db.Activity(
        business_id=business_id,
        **a.model_dump(exclude={"source"}),
        source=source,
        scope=engine.scope_of(a.category),
        kg_co2e=engine.emissions_kg(data),
    )


def owned(s: Session, user: str, business_id: uuid.UUID) -> db.Business:
    b = s.get(db.Business, business_id)
    if b is None or b.owner_id != user:
        raise HTTPException(
            404, "Business not found"
        )  # 404, not 403: don't reveal other users' ids
    return b


def create_business(
    s: Session, user: str, body: BusinessDetails, *, business_id: uuid.UUID | None = None
) -> db.Business:
    b = db.Business(
        id=business_id,
        owner_id=user,
        mode=engine.detect_mode(body.floor_area_m2, body.business_type),
        **body.model_dump(),
    )
    s.add(b)
    s.flush()
    return b


def seed_demo(s: Session, user: str) -> None:
    """Give an account with no businesses the 3 labelled demo businesses, so a new sign-up sees a full dashboard."""
    existing = select(db.Business.id).where(db.Business.owner_id == user).limit(1)
    if s.scalar(existing):
        return
    if s.get_bind().dialect.name == "postgresql":
        # The dashboard's sidebar and main view can both reach an empty account at once.
        s.execute(
            select(
                func.pg_advisory_xact_lock(
                    func.hashtextextended(f"ac0rn:seed:{user}", 0)
                )
            )
        )
        if s.scalar(existing):
            return
    for name, btype, area, lng, lat, rows in seed.DEMO_BUSINESSES:
        b = create_business(
            s,
            user,
            BusinessCreate(
                name=name, business_type=btype, floor_area_m2=area, lng=lng, lat=lat
            ),
        )
        for row in seed.demo_activities(rows):
            try:
                s.add(build_activity(b.id, ActivityInput(**row), "form"))
            except (
                ValueError
            ) as e:  # engine may not know a demo subcategory; skip that line only
                log.warning(
                    "demo seed skipped %s/%s: %s",
                    row["category"],
                    row["subcategory"],
                    e,
                )
    s.commit()


def engine_inputs(
    s: Session, b: db.Business, year: int, full_year: bool = False
) -> tuple[dict, dict]:
    """Footprint and business for the engine. `full_year` scales part-year hydro and gas bills up to twelve months."""
    acts = s.scalars(select(db.Activity).where(db.Activity.business_id == b.id)).all()
    return engine.footprint(
        [activity_out(a) for a in acts], year, b.floor_area_m2, full_year=full_year
    ), business_out(b)


@app.get("/health")
def health():
    return {"ok": True, "demo": not os.getenv("CLERK_JWKS_URL")}


@app.get("/api/detect")
def detect(floor_area_m2: Annotated[float, Query(gt=0)], business_type: BusinessType):
    return {"mode": engine.detect_mode(floor_area_m2, business_type)}


@app.get("/api/factors")
def factors():
    return engine.factors()


@app.get("/api/benchmarks")
def benchmarks():
    return engine.benchmarks()


@app.get("/api/businesses")
def list_businesses(s: DB, user: User):
    q = (
        select(db.Business)
        .where(db.Business.owner_id == user)
        .order_by(db.Business.created_at)
    )
    rows = s.scalars(q).all()
    if not rows:
        seed_demo(s, user)
        rows = s.scalars(q).all()
    return [business_out(b) for b in rows]


@app.post("/api/businesses")
def post_business(body: BusinessCreate, s: DB, user: User):
    seed_demo(s, user)  # first contact may be onboarding, before any list call
    b = create_business(s, user, body)
    s.commit()
    return business_out(b)


@app.put("/api/businesses/import/{browser_id}")
def import_browser_building(
    browser_id: Annotated[str, Path(pattern=r"^[0-9a-f]{8}$")],
    body: BrowserBuilding,
    s: DB,
    user: User,
):
    if user == DEMO_USER:
        raise HTTPException(401, "Sign in to recover a building")
    business_id = uuid.uuid5(
        uuid.NAMESPACE_URL, f"ac0rn:browser-building:{user}:{browser_id}"
    )
    if s.get(db.Business, business_id) is not None:
        return business_out(owned(s, user, business_id))

    rows = []
    for i, a in enumerate(body.activities, start=1):
        try:
            rows.append(build_activity(business_id, a, a.source))
        except ValueError as e:
            raise HTTPException(422, f"Activity {i} could not be recovered. {e}") from e
    seed_demo(s, user)
    try:
        b = create_business(s, user, body.business, business_id=business_id)
        s.add_all(rows)
        s.commit()
    except IntegrityError:
        s.rollback()
        if s.get(db.Business, business_id) is None:
            raise
        b = owned(s, user, business_id)  # Another request finished the same import.
    return business_out(b)


@app.get("/api/businesses/{business_id}")
def get_business(business_id: uuid.UUID, s: DB, user: User):
    return business_out(owned(s, user, business_id))


@app.delete("/api/businesses/{business_id}")
def delete_business(business_id: uuid.UUID, s: DB, user: User):
    """Remove a business and everything entered for it. There is no undo."""
    b = owned(s, user, business_id)
    # Activities first, by hand: SQLite only follows ON DELETE CASCADE when foreign keys are switched on.
    s.execute(delete(db.Activity).where(db.Activity.business_id == b.id))
    s.delete(b)
    s.commit()
    return {"deleted": True}


@app.post("/api/businesses/{business_id}/activities")
def post_activities(
    business_id: uuid.UUID, body: list[ActivityInput], s: DB, user: User
):
    b = owned(s, user, business_id)
    errors, new = [], []
    for i, a in enumerate(body):
        try:
            new.append(build_activity(b.id, a, "form"))
        except ValueError as e:
            errors.append({"row": i, "message": str(e)})
    if errors:  # JSON is all-or-nothing, so the form can show every problem at once
        raise HTTPException(422, errors)
    s.add_all(new)
    s.commit()
    return {"imported": len(new), "errors": []}


@app.post("/api/businesses/{business_id}/activities/csv")
async def post_activities_csv(
    business_id: uuid.UUID, file: UploadFile, s: DB, user: User
):
    b = owned(s, user, business_id)
    content = await file.read(MAX_CSV_BYTES + 1)
    if len(content) > MAX_CSV_BYTES:
        raise HTTPException(413, "CSV is larger than 2 MB")
    rows, errors = engine.parse_csv(content)
    errors = list(errors)
    imported = 0
    for i, row in enumerate(rows):
        # shortcut: parse_csv rows don't carry their line number; 0 = unknown, message names the line instead.
        line = row.pop("row", 0) if isinstance(row, dict) else 0
        try:
            s.add(build_activity(b.id, ActivityInput.model_validate(row), "csv"))
            imported += 1
        except (ValidationError, ValueError) as e:
            what = (
                f"{row.get('category')} {row.get('period_start')}"
                if isinstance(row, dict)
                else f"item {i}"
            )
            msg = e.errors()[0]["msg"] if isinstance(e, ValidationError) else str(e)
            errors.append({"row": line, "message": f"{what}: {msg}"})
    s.commit()
    return {"imported": imported, "errors": sorted(errors, key=lambda e: e["row"])}


@app.get("/api/businesses/{business_id}/activities")
def list_activities(business_id: uuid.UUID, s: DB, user: User):
    b = owned(s, user, business_id)
    q = (
        select(db.Activity)
        .where(db.Activity.business_id == b.id)
        .order_by(db.Activity.period_start)
    )
    return [activity_out(a) for a in s.scalars(q)]


@app.get("/api/businesses/{business_id}/footprint")
def get_footprint(
    business_id: uuid.UUID, s: DB, user: User, year: int = 2025, full_year: bool = False
):
    return engine_inputs(s, owned(s, user, business_id), year, full_year)[0]


@app.get("/api/businesses/{business_id}/actions")
def get_actions(
    business_id: uuid.UUID, s: DB, user: User, year: int = 2025, full_year: bool = False
):
    return engine.rank_actions(
        *engine_inputs(s, owned(s, user, business_id), year, full_year)
    )


@app.get("/api/businesses/{business_id}/benchmark")
def get_benchmark(
    business_id: uuid.UUID, s: DB, user: User, year: int = 2025, full_year: bool = False
):
    return engine.benchmark(
        *engine_inputs(s, owned(s, user, business_id), year, full_year)
    )


@app.get("/api/businesses/{business_id}/projection")
def get_projection(
    business_id: uuid.UUID, s: DB, user: User, year: int = 2025, full_year: bool = False
):
    fp, b = engine_inputs(s, owned(s, user, business_id), year, full_year)
    return engine.projection(fp, engine.rank_actions(fp, b))
