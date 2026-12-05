"""Demo businesses for demo-user. SYNTHETIC numbers: plausible for Oakville, not real bills."""

import calendar

# Monthly shape, Jan..Dec. Gas peaks in winter (heating); electricity bumps in summer (cooling).
GAS = [1.7, 1.6, 1.3, 0.9, 0.5, 0.3, 0.25, 0.25, 0.45, 0.9, 1.3, 1.6]
ELEC = [1.0, 0.95, 0.95, 0.9, 0.95, 1.1, 1.25, 1.25, 1.05, 0.9, 0.9, 1.0]
FLAT = [1.0] * 12

# (name, business_type, floor_area_m2, lng, lat, [(category, unit, subcategory, base monthly qty, shape, months)])
DEMO_BUSINESSES = [
    (
        "Kerr Street Café (demo)",
        "restaurant",
        180,
        -79.6868,
        43.4497,
        [
            ("electricity", "kWh", None, 3700, ELEC, None),
            ("natural_gas", "m3", None, 260, GAS, None),
            ("purchased_goods", "CAD", "food_and_beverage", 6500, FLAT, None),
            ("waste", "kg", "landfill", 380, FLAT, None),
            ("waste", "kg", "compost", 220, FLAT, None),
            ("commuting", "km", None, 2400, FLAT, None),
            ("refrigerant", "kg", "R-404A", 1.5, FLAT, {7}),
        ],
    ),
    (
        "Lakeshore Road Office (demo)",
        "office",
        1200,
        -79.6667,
        43.4473,
        [
            ("electricity", "kWh", None, 15000, ELEC, None),
            ("natural_gas", "m3", None, 1100, GAS, None),
            ("purchased_services", "CAD", "professional_services", 12000, FLAT, None),
            ("business_travel", "km", "air_short", 6000, FLAT, {3, 6, 9, 11}),
            ("business_travel", "km", "car", 1800, FLAT, None),
            ("commuting", "km", None, 28000, FLAT, None),
            ("waste", "kg", "landfill", 550, FLAT, None),
            ("waste", "kg", "recycling", 300, FLAT, None),
        ],
    ),
    (
        "Speers Road Residences (demo)",
        "multifamily_residential",
        9000,
        -79.6905,
        43.4362,
        [
            ("electricity", "kWh", None, 88000, ELEC, None),
            ("natural_gas", "m3", None, 9500, GAS, None),
            ("diesel", "L", None, 180, FLAT, {3, 6, 9, 12}),
            ("refrigerant", "kg", "R-410A", 6, FLAT, {8}),
            ("waste", "kg", "landfill", 5800, FLAT, None),
            ("waste", "kg", "recycling", 2400, FLAT, None),
            ("purchased_services", "CAD", "building_maintenance", 18000, FLAT, None),
            ("gasoline", "L", None, 120, FLAT, None),
        ],
    ),
]


def demo_activities(rows, year: int = 2025) -> list[dict]:
    out = []
    for category, unit, sub, base, shape, months in rows:
        for m in range(1, 13):
            if months and m not in months:
                continue
            last = calendar.monthrange(year, m)[1]
            out.append(
                {
                    "period_start": f"{year}-{m:02d}-01",
                    "period_end": f"{year}-{m:02d}-{last:02d}",
                    "category": category,
                    "quantity": round(base * shape[m - 1], 1),
                    "unit": unit,
                    "subcategory": sub,
                    "notes": "synthetic demo data",
                }
            )
    return out
