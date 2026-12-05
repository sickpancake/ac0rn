import pytest

from app.engine import (
    benchmark,
    benchmarks,
    detect_mode,
    emissions_kg,
    factors,
    footprint,
    parse_csv,
    projection,
    rank_actions,
    scope_of,
)


def act(category, quantity, unit, sub=None, start="2025-01-01", end="2025-12-31"):
    a = {
        "period_start": start,
        "period_end": end,
        "category": category,
        "quantity": quantity,
        "unit": unit,
        "subcategory": sub,
    }
    return a | {"scope": scope_of(category), "kg_co2e": emissions_kg(a)}


def test_detect_mode_boundary():
    assert detect_mode(4645.15, "office") == "large_property"
    assert detect_mode(4645.14, "office") == "small_business"
    assert detect_mode(50, "property_owner") == "large_property"


def test_scope_of():
    assert [scope_of(c) for c in ("natural_gas", "electricity", "waste")] == [1, 2, 3]
    with pytest.raises(ValueError):
        scope_of("unicorns")


@pytest.mark.parametrize(
    "category,qty,unit,sub,kg",
    [
        # 1921 g CO2 + 0.037*28 CH4 + 0.035*265 N2O = 1931.311 g/m3 (ECCC v4.0, Ontario marketable)
        ("natural_gas", 1000, "m3", None, 1931.311),
        ("electricity", 1000, "kWh", None, 73.0),  # 73 g/kWh, ECCC Table 5.4
        ("gasoline", 100, "L", None, 231.51),  # 2307 + 2.8 + 5.3 g/L
        ("diesel", 100, "L", None, 268.9014),  # 2681 + 2.184 + 5.83 g/L
        ("propane", 100, "L", None, 154.4292),  # 1515 + 0.672 + 28.62 g/L
        ("refrigerant", 2, "kg", "R-410A", 3847.0),  # (677 + 3170) / 2 = 1923.5
        ("purchased_goods", 1000, "CAD", "food_and_beverage", 308.2),  # 0.401 / 1.3013
        ("purchased_services", 1000, "CAD", None, 132.9),  # defaults to "other"
        ("waste", 1000, "kg", "landfill", 520.533),
        ("freight", 1000, "tkm", None, 101.63),
        ("business_travel", 1000, "km", "air_long", 152.82),
        ("natural_gas", 1000, "m³", None, 1931.311),  # unit spelling tolerated
    ],
)
def test_emissions_kg(category, qty, unit, sub, kg):
    a = {"category": category, "quantity": qty, "unit": unit, "subcategory": sub}
    assert emissions_kg(a) == pytest.approx(kg, abs=0.01)


@pytest.mark.parametrize(
    "bad",
    [
        {"category": "electricity", "quantity": 1, "unit": "m3"},
        {"category": "refrigerant", "quantity": 1, "unit": "kg"},
        {
            "category": "refrigerant",
            "quantity": 1,
            "unit": "kg",
            "subcategory": "R-999",
        },
        {"category": "nope", "quantity": 1, "unit": "kg"},
        {"category": "electricity", "quantity": -5, "unit": "kWh"},
    ],
)
def test_emissions_kg_rejects(bad):
    with pytest.raises(ValueError):
        emissions_kg(bad)


def test_parse_csv_good_and_bad_rows():
    content = (
        "﻿period_start,period_end,category,quantity,unit,subcategory,notes\n"
        "2025-01-01,2025-01-31,electricity,4200,kWh,,Jan hydro bill\n"
        "2025-01-01,2025-01-31,natural_gas,lots,m3,,Enbridge\n"
        "2025-01-01,2025-03-31,purchased_goods,18000,CAD,food_and_beverage,Sysco Q1\n"
        "2025-02-30,2025-03-31,diesel,10,L,,bad date\n"
        ",,,,,,\n"
    ).encode()
    rows, errors = parse_csv(content)
    assert len(rows) == 2 and len(errors) == 2
    assert [e["row"] for e in errors] == [3, 5]
    assert rows[0] == {
        "period_start": "2025-01-01",
        "period_end": "2025-01-31",
        "category": "electricity",
        "quantity": 4200.0,
        "unit": "kWh",
        "subcategory": None,
        "notes": "Jan hydro bill",
    }


def test_parse_csv_bad_header_and_encoding():
    assert parse_csv(b"date,amount\n2025-01-01,4\n")[1][0]["row"] == 1
    assert parse_csv(b"\xff\xfe\x00")[1][0]["row"] == 0


def test_footprint_splits_periods_across_years():
    acts = [
        act(
            "electricity", 10000, "kWh", start="2025-01-01", end="2025-12-31"
        ),  # 730 kg
        act(
            "natural_gas", 1000, "m3", start="2024-12-17", end="2025-01-15"
        ),  # 30 days, 15 in 2025
    ]
    fp = footprint(acts, 2025, 100.0)
    gas_2025 = 1931.311 / 2
    assert fp["total_t"] == pytest.approx((730 + gas_2025) / 1000, abs=0.001)
    assert fp["by_scope"] == {"1": pytest.approx(0.966, abs=0.001), "2": 0.73, "3": 0.0}
    assert len(fp["by_month"]) == 12 and fp["by_month"][0]["month"] == "2025-01"
    assert sum(m["t"] for m in fp["by_month"]) == pytest.approx(
        fp["total_t"], abs=0.002
    )
    assert fp["intensity_kg_m2"] == pytest.approx((730 + gas_2025) / 100, abs=0.01)
    assert {f["category"] for f in fp["factors_used"]} == {"electricity", "natural_gas"}
    assert footprint(acts, 2025, None)["intensity_kg_m2"] is None


def small_office():
    # 200 m2 office: 40,000 kWh (2.92 t) and 5,000 m3 gas (9.657 t)
    acts = [act("electricity", 40000, "kWh"), act("natural_gas", 5000, "m3")]
    return footprint(acts, 2025, 200), {"business_type": "office", "floor_area_m2": 200}


def test_rank_actions_led_by_hand():
    fp, biz = small_office()
    led = next(a for a in rank_actions(fp, biz) if a["id"] == "led_lighting")
    # 15% of 40,000 kWh = 6,000 kWh -> 0.438 t, $720/yr at $0.12; cost max(1500, 12*200) = 2400
    # CRF(5%, 12y) = 0.112825 -> $270.78/yr; (270.78 - 720) / 0.438 = -1025.6 $/t
    assert led["reduction_t_per_year"] == pytest.approx(0.438, abs=0.001)
    assert led["upfront_cost_cad"] == 2400
    assert led["annual_savings_cad"] == 720
    assert led["cost_per_tonne_cad"] == -1026
    assert led["payback_years"] == pytest.approx(3.3, abs=0.05)


def test_rank_actions_order_and_relevance():
    fp, biz = small_office()
    ranked = rank_actions(fp, biz)
    costs = [a["cost_per_tonne_cad"] for a in ranked]
    assert costs == sorted(costs)
    ids = [a["id"] for a in ranked]
    assert ids.index("led_lighting") < ids.index("air_source_heat_pump")
    assert not {
        "fleet_ev",
        "refrigerant_leak_checks",
        "waste_diversion",
        "supplier_switch",
    } & set(ids)
    hp = next(a for a in ranked if a["id"] == "air_source_heat_pump")
    # 3,500 m3 gas gone (6.760 t) minus 11,655 kWh added (0.851 t)
    assert hp["reduction_t_per_year"] == pytest.approx(5.909, abs=0.002)
    for a in ranked:
        assert set(a) == {
            "id",
            "title",
            "description",
            "scope",
            "reduction_t_per_year",
            "upfront_cost_cad",
            "annual_savings_cad",
            "cost_per_tonne_cad",
            "payback_years",
            "incentives",
        }


def test_rank_actions_fleet_and_refrigerant_appear_when_relevant():
    acts = [act("gasoline", 5000, "L"), act("refrigerant", 3, "kg", "R-404A")]
    ids = {
        a["id"]
        for a in rank_actions(
            footprint(acts, 2025, 300),
            {"business_type": "restaurant", "floor_area_m2": 300},
        )
    }
    assert ids == {"fleet_ev", "refrigerant_leak_checks"}


def test_benchmark_median_is_50th_percentile():
    office = next(r for r in benchmarks() if r["property_type"] == "office")
    kwh = (
        office["median"] * 1000 / 0.073
    )  # whole-year electricity hitting the median for 1000 m2
    fp = footprint([act("electricity", kwh, "kWh")], 2025, 1000)
    b = benchmark(fp, {"business_type": "office", "floor_area_m2": 1000})
    assert b["percentile"] == pytest.approx(50, abs=0.5)
    assert (
        b["peer_median_kg_m2"] == office["median"]
        and b["peer_count"] == office["n"] > 100
    )
    assert b["source"].startswith("Ontario EWRB 2024")


def test_benchmark_annualizes_part_year():
    fp = footprint(
        [act("electricity", 10000, "kWh", start="2025-01-01", end="2025-03-31")],
        2025,
        100,
    )
    assert benchmark(fp, {"business_type": "retail", "floor_area_m2": 100})[
        "intensity_kg_m2"
    ] == pytest.approx(29.2)


def test_projection():
    fp, biz = small_office()
    actions = rank_actions(fp, biz)
    p = projection(fp, actions)
    n = len(p["years"])
    assert p["years"][0] == 2025 and p["years"][-1] == 2050 and n == 26
    assert len(p["baseline_t"]) == len(p["with_actions_t"]) == len(p["target_t"]) == n
    base = fp["total_t"]
    assert p["target_t"][0] == base and p["target_t"][5] == pytest.approx(
        0.6 * base, abs=0.001
    )
    assert p["target_t"][-1] == 0
    cut = sum(
        a["reduction_t_per_year"]
        for a in actions
        if a["payback_years"] and a["payback_years"] <= 10
    )
    assert p["with_actions_t"][1] == pytest.approx(base - cut, abs=0.001)
    assert "2050" in p["target_label"]


def test_data_files_carry_sources():
    for r in factors() + benchmarks():
        assert r["source"] and r["year"]
    assert len(benchmarks()) == 10
