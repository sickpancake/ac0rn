"""Temporary stand-in for app.engine (docs/CONTRACTS.md "Engine functions"), used by test_api*.py
until feat/engine merges. Shapes match the contract; numbers are made up."""

import csv
import io

SCOPES = {
    "electricity": 2,
    "natural_gas": 1,
    "gasoline": 1,
    "diesel": 1,
    "propane": 1,
    "refrigerant": 1,
    "waste": 3,
    "freight": 3,
    "business_travel": 3,
    "commuting": 3,
    "purchased_goods": 3,
    "purchased_services": 3,
}
UNITS = {
    "electricity": "kWh",
    "natural_gas": "m3",
    "gasoline": "L",
    "diesel": "L",
    "propane": "L",
    "refrigerant": "kg",
    "waste": "kg",
    "freight": "tkm",
    "business_travel": "km",
    "commuting": "km",
    "purchased_goods": "CAD",
    "purchased_services": "CAD",
}


def detect_mode(floor_area_m2, business_type):
    return (
        "large_property"
        if floor_area_m2 >= 4645.15 or business_type == "property_owner"
        else "small_business"
    )


def scope_of(category):
    if category not in SCOPES:
        raise ValueError(f"unknown category {category!r}")
    return SCOPES[category]


def emissions_kg(activity):
    scope_of(activity["category"])
    if activity["unit"] != UNITS[activity["category"]]:
        raise ValueError(f"unit must be {UNITS[activity['category']]}")
    return float(activity["quantity"]) * 0.5


def parse_csv(content):
    rows, errors = [], []
    for n, r in enumerate(
        csv.DictReader(io.StringIO(content.decode("utf-8-sig"))), start=2
    ):
        try:
            scope_of(r["category"])
            rows.append(
                {
                    **r,
                    "quantity": float(r["quantity"]),
                    "subcategory": r.get("subcategory") or None,
                }
            )
        except (ValueError, KeyError) as e:
            errors.append({"row": n, "message": str(e)})
    return rows, errors


def footprint(activities, year, floor_area_m2, full_year=False):
    acts = [a for a in activities if a["period_start"].startswith(str(year))]
    total = sum(a["kg_co2e"] for a in acts) / 1000
    return {
        "year": year,
        "total_t": total,
        "by_scope": {
            s: sum(a["kg_co2e"] for a in acts if str(a["scope"]) == s) / 1000
            for s in "123"
        },
        "by_category": [],
        "by_month": [],
        "intensity_kg_m2": total * 1000 / floor_area_m2 if floor_area_m2 else None,
        "factors_used": [],
        "estimate": None,
    }


def rank_actions(fp, business):
    return [
        {
            "id": "led",
            "title": "LED lighting",
            "description": "",
            "scope": 2,
            "reduction_t_per_year": 1.0,
            "upfront_cost_cad": 1000,
            "annual_savings_cad": 500,
            "cost_per_tonne_cad": -100,
            "payback_years": 2.0,
            "incentives": [],
            "first_step": "",
        }
    ]


def benchmark(fp, business):
    return {
        "property_type": business["business_type"],
        "intensity_kg_m2": fp["intensity_kg_m2"] or 0,
        "peer_median_kg_m2": 20,
        "percentile": 50,
        "peer_count": 10,
        "source": "fake",
    }


def projection(fp, actions):
    years = list(range(2025, 2051))
    return {
        "years": years,
        "baseline_t": [fp["total_t"]] * 26,
        "with_actions_t": [fp["total_t"]] * 26,
        "target_t": [fp["total_t"]] * 26,
        "target_label": "fake",
    }


def factors():
    return [
        {
            "category": "electricity",
            "subcategory": None,
            "unit": "kWh",
            "kg_co2e_per_unit": 0.038,
            "scope": 2,
            "source": "fake",
            "source_url": None,
            "year": 2025,
        },
        {
            "subcategory": "food_and_beverage",
            "label": "Food",
            "kg_co2e_per_cad": 0.4,
            "source": "fake",
            "source_url": None,
            "year": 2022,
        },
    ]


def benchmarks():
    return [
        {
            "property_type": "office",
            "n": 10,
            "p10": 5,
            "p25": 10,
            "median": 20,
            "p75": 30,
            "p90": 40,
            "unit": "kg_m2",
            "source": "fake",
            "year": 2024,
        }
    ]
