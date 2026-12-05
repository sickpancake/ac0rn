"""ac0rn calculation engine. Pure functions over plain dicts; see docs/CONTRACTS.md."""

import csv
import io
import json
import math
import re
from calendar import monthrange
from datetime import date, timedelta
from functools import cache
from pathlib import Path

DATA = Path(__file__).parent / "data"
LARGE_PROPERTY_M2 = 4645.15  # 50,000 sq ft, Ontario EWRB threshold (O. Reg. 506/18)
SCOPES = {
    "electricity": 2, "natural_gas": 1, "gasoline": 1, "diesel": 1, "propane": 1, "refrigerant": 1,
    "waste": 3, "freight": 3, "business_travel": 3, "commuting": 3, "purchased_goods": 3, "purchased_services": 3,
}
UNITS = {
    "electricity": "kWh", "natural_gas": "m3", "gasoline": "L", "diesel": "L", "propane": "L", "refrigerant": "kg",
    "waste": "kg", "freight": "tkm", "business_travel": "km", "commuting": "km",
    "purchased_goods": "CAD", "purchased_services": "CAD",
}
# Activities are stored in the units above. A CSV row may use the next unit up, always 1,000 of the base unit.
UNIT_STEP = 1000
NEXT_UNIT_UP = {"kWh": "MWh", "m3": "1000 m3", "L": "kL", "kg": "t", "tkm": "1000 tkm", "km": "1000 km", "CAD": "1000 CAD"}
DEFAULT_SUB = {"waste": "landfill", "business_travel": "car", "purchased_goods": "other", "purchased_services": "other"}
SPEND = ("purchased_goods", "purchased_services")
BUILDING_ENERGY = ("electricity", "natural_gas", "propane")  # what EWRB GHG intensity covers
YEARS = list(range(2025, 2051))


@cache
def _load(name: str):
    return json.loads((DATA / name).read_text())


def factors() -> list[dict]:
    return _load("factors.json") + _load("spend_factors.json")


def benchmarks() -> list[dict]:
    return _load("benchmarks.json")


def detect_mode(floor_area_m2: float, business_type: str) -> str:
    big = (floor_area_m2 or 0) >= LARGE_PROPERTY_M2 or business_type == "property_owner"
    return "large_property" if big else "small_business"


def scope_of(category: str) -> int:
    if category not in SCOPES:
        raise ValueError(f"unknown category {category!r}")
    return SCOPES[category]


def _factor(category: str, subcategory: str | None) -> dict:
    """Factor row for an activity; spend rows are reshaped to the factors.json shape."""
    scope_of(category)
    sub = (subcategory or "").strip() or DEFAULT_SUB.get(category)
    if category in SPEND:
        for r in _load("spend_factors.json"):
            if r["subcategory"] == sub:
                return {"category": category, "subcategory": sub, "unit": "CAD", "kg_co2e_per_unit": r["kg_co2e_per_cad"],
                        "source": r["source"], "source_url": r["source_url"], "year": r["year"]}
    else:
        rows = [r for r in _load("factors.json") if r["category"] == category]
        for r in rows:
            if r["subcategory"] is None or r["subcategory"] == sub:
                return r
        if category == "refrigerant" and not sub:
            raise ValueError("refrigerant needs a subcategory (the gas, e.g. R-410A)")
    raise ValueError(f"unknown subcategory {sub!r} for {category}")


def _unit_key(unit) -> str:
    """Unit spelling for comparison: case, spaces, thousands commas and the cubed sign don't matter."""
    return re.sub(r"[\s,]", "", str(unit or "").lower().replace("³", "3"))


def to_base_unit(category: str, quantity: float, unit: str) -> tuple[float, str]:
    """(quantity, unit) in the category's stored unit, converting from the next unit up (MWh, t, kL, 1000 m3 ...)."""
    scope_of(category)
    base, key = UNITS[category], _unit_key(unit)
    if key == _unit_key(NEXT_UNIT_UP[base]):
        return float(f"{quantity * UNIT_STEP:.15g}"), base  # .15g trims float noise: 1.1 * 1000 is 1100.0000000000002
    if key != _unit_key(base):
        raise ValueError(f"unit for {category} must be {base} or {NEXT_UNIT_UP[base]}, got {unit!r}")
    return quantity, unit


def emissions_kg(activity: dict) -> float:
    category = activity.get("category")
    f = _factor(category, activity.get("subcategory"))
    if _unit_key(activity.get("unit")) != _unit_key(UNITS[category]):
        raise ValueError(f"unit for {category} must be {f['unit']}, got {activity.get('unit')!r}")
    qty = float(activity["quantity"])
    if not math.isfinite(qty) or qty < 0:
        raise ValueError("quantity must be a number >= 0")
    return qty * f["kg_co2e_per_unit"]


def parse_csv(content: bytes) -> tuple[list[dict], list[dict]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return [], [{"row": 0, "message": "file is not UTF-8 text"}]
    reader = csv.DictReader(io.StringIO(text))
    required = {"period_start", "period_end", "category", "quantity", "unit"}
    missing = required - {h.strip() for h in reader.fieldnames or []}
    if missing:
        return [], [{"row": 1, "message": f"header is missing: {', '.join(sorted(missing))}"}]
    rows, errors = [], []
    for row in reader:
        line = reader.line_num
        r = {(k or "").strip(): (v or "").strip() if isinstance(v, str) else "" for k, v in row.items()}
        if not any(r.values()):
            continue
        try:
            start, end = date.fromisoformat(r["period_start"]), date.fromisoformat(r["period_end"])
            if end < start:
                raise ValueError("period_end is before period_start")
            try:
                qty = float(r["quantity"].replace(",", ""))
            except ValueError:
                raise ValueError(f"quantity {r['quantity']!r} is not a number") from None
            qty, unit = to_base_unit(r["category"], qty, r["unit"])
            act = {"period_start": start.isoformat(), "period_end": end.isoformat(), "category": r["category"],
                   "quantity": qty, "unit": unit, "subcategory": r.get("subcategory") or None,
                   "notes": r.get("notes") or None}
            emissions_kg(act)  # validates category, unit, subcategory, quantity
            rows.append(act)
        except (ValueError, KeyError) as e:
            errors.append({"row": line, "message": str(e)})
    return rows, errors


def _month_days(start: date, end: date):
    """Yield ((year, month), days) for each calendar month the inclusive period touches."""
    y, m = start.year, start.month
    while (y, m) <= (end.year, end.month):
        lo = max(start, date(y, m, 1))
        hi = min(end, date(y, m, monthrange(y, m)[1]))
        yield (y, m), (hi - lo).days + 1
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def _day_share(category: str, day: date) -> float | None:
    """Share of a category's yearly use that normally falls on `day`, or None for categories we don't scale.

    Only metered utilities are scaled: one hydro or gas bill says a lot about the other eleven. A refrigerant
    top-up or a supplier invoice says nothing about the rest of the year, so those stay as entered.
    """
    profile = _load("seasonality.json")["profiles"].get(category)
    if profile is None:
        return None
    hdd = _load("seasonality.json")["heating_degree_days"]["monthly"]
    days_in_year = 366 if monthrange(day.year, 2)[1] == 29 else 365
    heating = profile["heating_share"]
    return (1 - heating) / days_in_year + heating * hdd[day.month - 1] / sum(hdd) / monthrange(day.year, day.month)[1]


def footprint(activities: list[dict], year: int, floor_area_m2: float | None, full_year: bool = False) -> dict:
    """Footprint of what was entered for `year`. With `full_year`, part-year electricity and gas are scaled up to
    twelve months (see seasonality.json) and `estimate` says what was scaled; `by_month` always stays as entered."""
    months = {m: 0.0 for m in range(1, 13)}
    by_cat: dict[str, float] = {}
    used: dict[tuple, dict] = {}
    covered: dict[str, set[date]] = {}  # days of `year` that have a bill, per category
    for a in activities:
        start, end = date.fromisoformat(str(a["period_start"])[:10]), date.fromisoformat(str(a["period_end"])[:10])
        total_days = (end - start).days + 1
        kg = float(a["kg_co2e"])
        in_year = 0.0
        for (y, m), days in _month_days(start, end):  # spread evenly by day so bills crossing years split
            if y == year:
                months[m] += kg * days / total_days
                in_year += kg * days / total_days
        if in_year:
            by_cat[a["category"]] = by_cat.get(a["category"], 0.0) + in_year
            lo, hi = max(start, date(year, 1, 1)), min(end, date(year, 12, 31))
            covered.setdefault(a["category"], set()).update(lo + timedelta(d) for d in range((hi - lo).days + 1))
            f = _factor(a["category"], a.get("subcategory"))
            used[(f["category"], f["subcategory"])] = {
                "category": a["category"], "subcategory": f["subcategory"], "factor": f["kg_co2e_per_unit"],
                "unit": f"kg CO2e/{f['unit']}", "source": f["source"], "year": f["year"]}
    estimate = None
    if full_year:
        entered = sum(by_cat.values())
        scaled = []
        profiles = _load("seasonality.json")["profiles"]
        for c, kg in by_cat.items():
            share = sum(_day_share(c, d) for d in covered[c]) if c in profiles else 1.0
            if share < 0.999:  # under a year of bills for a utility we know the yearly shape of
                by_cat[c] = kg / share
                scaled.append({"category": c, "days": len(covered[c]), "entered_t": round(kg / 1000, 3),
                               "t": round(kg / share / 1000, 3)})
        if scaled:
            season = _load("seasonality.json")
            estimate = {
                "entered_t": round(entered / 1000, 3),
                "scaled": sorted(scaled, key=lambda r: -r["t"]),
                "sources": [season["heating_degree_days"]["source"]] + [season["profiles"][r["category"]]["source"] for r in scaled],
            }
    total = sum(by_cat.values())
    by_scope = {"1": 0.0, "2": 0.0, "3": 0.0}
    for c, kg in by_cat.items():
        by_scope[str(scope_of(c))] += kg
    return {
        "year": year,
        "total_t": round(total / 1000, 3),
        "by_scope": {k: round(v / 1000, 3) for k, v in by_scope.items()},
        "by_category": sorted(({"category": c, "scope": scope_of(c), "t": round(kg / 1000, 3)} for c, kg in by_cat.items()),
                              key=lambda r: -r["t"]),
        "by_month": [{"month": f"{year}-{m:02d}", "t": round(kg / 1000, 3)} for m, kg in months.items()],
        "intensity_kg_m2": round(total / floor_area_m2, 2) if floor_area_m2 else None,
        "factors_used": list(used.values()),
        "estimate": estimate,
    }


def _crf(rate: float, years: int) -> float:
    """Capital recovery factor: turns an upfront cost into an equal annual cost."""
    return rate / (1 - (1 + rate) ** -years)


def _unit_factor(category: str) -> float:
    return _factor(category, "R-410A" if category == "refrigerant" else None)["kg_co2e_per_unit"]


def rank_actions(fp: dict, business: dict) -> list[dict]:
    lib = _load("actions.json")
    prices = {k: v["cad_per_unit"] for k, v in lib["prices"].items()}
    tonnes = {r["category"]: r["t"] for r in fp.get("by_category", [])}
    grid = _unit_factor("electricity")
    area = float(business.get("floor_area_m2") or 0)
    out = []
    for a in lib["actions"]:
        cut_t = savings = 0.0
        litres = 0.0
        for e in a["effects"]:
            t = tonnes.get(e["category"], 0.0)
            if t <= 0:
                continue
            qty = t * 1000 / _unit_factor(e["category"])  # annual quantity, e.g. m3 of gas
            saved = qty * e["pct"]
            cut_t += t * e["pct"]
            savings += saved * prices.get(e["category"], 0.0)
            if add := e.get("adds"):  # fuel switch: new electricity use
                kwh = saved * add["per_unit"]
                cut_t -= kwh * grid / 1000
                savings -= kwh * prices["electricity"]
            if e["category"] in ("gasoline", "diesel"):
                litres += qty
            if e["category"] in SPEND:  # shortcut: spend estimated with the 'other' factor, fine for a 2% premium
                savings -= a["cost"].get("premium_pct_of_spend", 0) * t * 1000 / _factor(e["category"], "other")["kg_co2e_per_unit"]
        if cut_t <= 0:
            continue  # not relevant to this business (or no net cut)
        c = a["cost"]
        if "per_m2" in c:
            upfront = max(c["min"], c["per_m2"] * area)
        elif "per_kw" in c:
            elec_kwh = tonnes["electricity"] * 1000 / grid
            upfront = c["per_kw"] * elec_kwh * a["effects"][0]["pct"] / c["kwh_per_kw"]
        elif "per_vehicle" in c:
            upfront = c["per_vehicle"] * max(1, round(litres / c["litres_per_vehicle"]))
        else:
            upfront = c.get("fixed", 0.0)
        annual_cost = upfront * _crf(lib["discount_rate"], a["lifetime_years"])
        out.append({
            "id": a["id"], "title": a["title"], "description": a["description"], "scope": a["scope"],
            "reduction_t_per_year": round(cut_t, 3),
            "upfront_cost_cad": round(upfront),
            "annual_savings_cad": round(savings),
            "cost_per_tonne_cad": round((annual_cost - savings) / cut_t),
            "payback_years": round(upfront / savings, 1) if savings > 0 else None,
            "incentives": a["incentives"],
            "first_step": a["first_step"],
        })
    return sorted(out, key=lambda r: r["cost_per_tonne_cad"])


def benchmark(fp: dict, business: dict) -> dict:
    btype = business.get("business_type") or "other"
    row = next((r for r in benchmarks() if r["property_type"] == btype), None) or \
        next(r for r in benchmarks() if r["property_type"] == "other")
    area = float(business.get("floor_area_m2") or 0)
    if area <= 0:
        raise ValueError("floor_area_m2 must be > 0 to benchmark")
    energy_t = sum(r["t"] for r in fp.get("by_category", []) if r["category"] in BUILDING_ENERGY)
    # Annualize part-year data from the months that have any emissions (shortcut: ignores seasonality).
    # A full-year footprint (footprint(..., full_year=True)) has already been scaled, seasonally, so leave it alone.
    n = sum(1 for m in fp.get("by_month", []) if m["t"] > 0)
    if 0 < n < 12 and not fp.get("estimate"):
        energy_t *= 12 / n
    mine = energy_t * 1000 / area
    pts = row["percentiles_5"]  # p0, p5 ... p100
    if mine <= pts[0]:
        pct = 0.0
    elif mine >= pts[-1]:
        pct = 100.0
    else:
        i = next(i for i in range(1, len(pts)) if mine <= pts[i])
        span = pts[i] - pts[i - 1]
        pct = 5 * (i - 1) + (5 * (mine - pts[i - 1]) / span if span else 0)
    return {
        "property_type": btype,
        "intensity_kg_m2": round(mine, 2),
        "peer_median_kg_m2": row["median"],
        "percentile": round(pct, 1),
        "peer_count": row["n"],
        "source": f"Ontario EWRB {row['year']} ({', '.join(row['ewrb_types'])}); building energy only",
    }


def projection(fp: dict, actions: list[dict]) -> dict:
    base = float(fp["total_t"])
    cut = min(base, sum(a["reduction_t_per_year"] for a in actions
                        if a.get("payback_years") is not None and a["payback_years"] <= 10))
    target = []
    for y in YEARS:
        if y <= 2030:
            target.append(base * (1 - 0.4 * (y - 2025) / 5))
        else:
            target.append(base * 0.6 * (2050 - y) / 20)
    return {
        "years": YEARS,
        "baseline_t": [round(base, 3)] * len(YEARS),
        "with_actions_t": [round(base if y == 2025 else base - cut, 3) for y in YEARS],
        "target_t": [round(t, 3) for t in target],
        "target_label": "Canada-aligned path: -40% by 2030 and net zero by 2050, measured from your 2025 footprint "
                        "(Canada's own target is -40-45% vs 2005)",
    }
