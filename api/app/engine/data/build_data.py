"""Rebuild factors.json, spend_factors.json and benchmarks.json.

Run from api/:  uv run --with openpyxl python app/engine/data/build_data.py <ewrb_2024.xlsx>
The EWRB file is "odc_final_dataset_2024.xlsx" from
https://data.ontario.ca/dataset/energy-and-water-usage-of-large-buildings-in-ontario
Without the xlsx argument only factors.json and spend_factors.json are rebuilt.
"""

import json
import statistics
import sys
from pathlib import Path

OUT = Path(__file__).parent

# GWPs: IPCC AR5 100-year, as in Schedule 3 of the Greenhouse Gas Pollution Pricing Act (SOR/2022-210).
CH4, N2O = 28, 265
GGPPA_URL = "https://laws-lois.justice.gc.ca/eng/acts/G-11.55/page-28.html"
ECCC = "ECCC Emission Factors and Reference Values v4.0 (2026)"
ECCC_URL = (
    "https://publications.gc.ca/collections/collection_2026/eccc/En84-294-2026-eng.pdf"
)
DEFRA = "UK DESNZ GHG conversion factors 2025 (no Canadian equivalent published)"
DEFRA_URL = "https://www.gov.uk/government/publications/greenhouse-gas-reporting-conversion-factors-2025"


def fuel(category, unit, co2, ch4, n2o, table):
    """ECCC g/unit of CO2, CH4, N2O -> kg CO2e/unit with AR5 GWPs."""
    kg = round((co2 + ch4 * CH4 + n2o * N2O) / 1000, 6)
    return row(category, None, unit, kg, 1, f"{ECCC}, {table}", ECCC_URL, 2024)


def row(category, sub, unit, kg, scope, source, url, year):
    return {
        "category": category,
        "subcategory": sub,
        "unit": unit,
        "kg_co2e_per_unit": kg,
        "scope": scope,
        "source": source,
        "source_url": url,
        "year": year,
    }


def factors():
    rows = [
        row(
            "electricity",
            None,
            "kWh",
            0.073,
            2,
            f"{ECCC}, Table 5.4 Ontario consumption intensity 73 g CO2e/kWh (NIR 1990-2024, 2024 data)",
            ECCC_URL,
            2024,
        ),
        fuel(
            "natural_gas",
            "m3",
            1921,
            0.037,
            0.035,
            "Tables 1.4 + 2.4 (Ontario marketable; commercial/institutional CH4, N2O)",
        ),
        fuel("gasoline", "L", 2307, 0.100, 0.02, "Table 4.4 Motor Gasoline"),
        fuel("diesel", "L", 2681, 0.078, 0.022, "Table 4.4 Diesel"),
        fuel("propane", "L", 1515, 0.024, 0.108, "Table 3.4 Propane - All Other Uses"),
    ]
    # Blends by mass fraction of AR5 GWPs (HFC-32 677, HFC-125 3170, HFC-134a 1300, HFC-143a 4800).
    gwp = {
        "R-410A": 0.5 * 677 + 0.5 * 3170,
        "R-404A": 0.44 * 3170 + 0.52 * 4800 + 0.04 * 1300,
        "R-407C": 0.23 * 677 + 0.25 * 3170 + 0.52 * 1300,
        "R-507A": 0.5 * 3170 + 0.5 * 4800,
        "R-134a": 1300,
        "R-32": 677,
        "R-22": 1760,
        "R-744": 1,
    }
    for gas, v in gwp.items():
        src = (
            "IPCC AR5 GWP-100 (HCFC-22 is not in GGPPA Schedule 3)"
            if gas == "R-22"
            else "GGPPA Schedule 3 GWPs (IPCC AR5 100-year); blends by mass fraction"
        )
        rows.append(row("refrigerant", gas, "kg", round(v, 2), 1, src, GGPPA_URL, 2023))
    d = DEFRA_URL
    rows += [
        row(
            "waste",
            "landfill",
            "kg",
            0.520533,
            3,
            f"{DEFRA}: commercial and industrial waste, landfill",
            d,
            2025,
        ),
        row(
            "waste",
            "recycling",
            "kg",
            0.004686,
            3,
            f"{DEFRA}: recycling (open/closed loop)",
            d,
            2025,
        ),
        row(
            "waste",
            "compost",
            "kg",
            0.008983,
            3,
            f"{DEFRA}: food and drink waste, composting",
            d,
            2025,
        ),
        row(
            "freight",
            None,
            "tkm",
            0.10163,
            3,
            f"{DEFRA}: HGV (all diesel), average laden",
            d,
            2025,
        ),
        row(
            "business_travel",
            "car",
            "km",
            0.16725,
            3,
            f"{DEFRA}: average car, unknown fuel",
            d,
            2025,
        ),
        row(
            "business_travel",
            "air_short",
            "km",
            0.12786,
            3,
            f"{DEFRA}: short-haul flight, average passenger, with RF",
            d,
            2025,
        ),
        row(
            "business_travel",
            "air_long",
            "km",
            0.15282,
            3,
            f"{DEFRA}: long-haul flight, average passenger, with RF",
            d,
            2025,
        ),
        row(
            "business_travel",
            "rail",
            "km",
            0.03546,
            3,
            f"{DEFRA}: national rail (UK mix, VIA is diesel so likely low)",
            d,
            2025,
        ),
        row(
            "commuting",
            None,
            "km",
            0.16725,
            3,
            f"{DEFRA}: average car, unknown fuel (assumes car commuting)",
            d,
            2025,
        ),
    ]
    return rows


# USEEIO v1.3 supply-chain factors with margins, kg CO2e per 2022 USD (purchaser price).
USEEIO_URL = "https://pasteur.epa.gov/uploads/10.23719/1531143/SupplyChainGHGEmissionFactors_v1.3.0_NAICS_CO2e_USD2022.csv"
USD_CAD_2022 = (
    1.3013  # Bank of Canada FXUSDCAD 2022 annual average (248 daily obs mean 1.30127)
)
SPEND = [
    (
        "food_and_beverage",
        "Food and beverage",
        "311991 Perishable prepared food",
        0.401,
    ),
    (
        "office_supplies",
        "Office supplies",
        "339940 Office supplies (except paper)",
        0.265,
    ),
    ("it_equipment", "IT equipment", "334111 Electronic computers", 0.058),
    ("cleaning_services", "Cleaning services", "561720 Janitorial services", 0.214),
    (
        "professional_services",
        "Professional services",
        "541611 Management consulting",
        0.078,
    ),
    (
        "construction_materials",
        "Construction materials",
        "327390 Other concrete products",
        0.317,
    ),
    ("furniture", "Furniture", "337214 Office furniture (except wood)", 0.240),
    ("packaging", "Packaging", "322220 Paper bags and coated paper", 0.364),
    (
        "restaurant_supplies",
        "Restaurant supplies",
        "326199 Other plastics products (disposables)",
        0.371,
    ),
    ("other", "Other", "median of all 1,016 USEEIO NAICS factors", 0.173),
]


def spend_factors():
    return [
        {
            "subcategory": k,
            "label": label,
            "kg_co2e_per_cad": round(usd / USD_CAD_2022, 4),
            "source": f"US EPA USEEIO v1.3 supply-chain factors, NAICS {naics}, {usd} kg/2022 USD "
            f"/ {USD_CAD_2022} CAD per USD (Bank of Canada 2022 average); not inflation-adjusted",
            "source_url": USEEIO_URL,
            "year": 2022,
        }
        for k, label, naics, usd in SPEND
    ]


# EWRB PrimPropTypCalc values pooled per ac0rn business type.
EWRB_TYPES = {
    "office": ["Office", "Medical Office", "Financial Office"],
    "retail": [
        "Retail Store",
        "Strip Mall",
        "Enclosed Mall",
        "Other - Mall",
        "Wholesale Club/Supercenter",
    ],
    # Only 3 EWRB restaurants: pooled with strip malls, where most Oakville restaurants sit.
    "restaurant": ["Restaurant", "Strip Mall"],
    "grocery": ["Supermarket/Grocery Store"],
    "warehouse": [
        "Non-Refrigerated Warehouse",
        "Distribution Center",
        "Self-Storage Facility",
        "Refrigerated Warehouse",
    ],
    "manufacturing": ["Manufacturing/Industrial Plant"],
    "multifamily_residential": ["Multifamily Housing"],
    "hotel": ["Hotel", "Other - Lodging/Residential"],
    "property_owner": None,  # all buildings
    "other": None,
}


def benchmarks(xlsx):
    import openpyxl

    ws = openpyxl.load_workbook(xlsx, read_only=True).worksheets[0]
    it = ws.iter_rows(values_only=True)
    head = next(it)
    t, g = (
        head.index("PrimPropTypCalc"),
        head.index("GHG_Emiss_Int1"),
    )  # GHG_Emiss_Int1 is kg CO2e/m2
    data = [(r[t], r[g]) for r in it if isinstance(r[g], (int, float)) and r[g] > 0]
    out = []
    for btype, types in EWRB_TYPES.items():
        vals = sorted(v for pt, v in data if types is None or pt in types)
        q = statistics.quantiles(vals, n=20, method="inclusive")  # 5%, 10%, ... 95%
        pct = [vals[0], *q, vals[-1]]  # p0, p5 ... p100
        out.append(
            {
                "property_type": btype,
                "n": len(vals),
                "p10": round(q[1], 2),
                "p25": round(statistics.quantiles(vals, n=4, method="inclusive")[0], 2),
                "median": round(q[9], 2),
                "p75": round(statistics.quantiles(vals, n=4, method="inclusive")[2], 2),
                "p90": round(q[17], 2),
                "unit": "kg_m2",
                "source": "Ontario EWRB 2024 (GHG_Emiss_Int1, building energy only), Open Government Licence - Ontario",
                "year": 2024,
                "ewrb_types": types or ["all"],
                "percentiles_5": [round(v, 2) for v in pct],
            }
        )
    return out


def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, indent=2) + "\n")


if __name__ == "__main__":
    dump("factors.json", factors())
    dump("spend_factors.json", spend_factors())
    if len(sys.argv) > 1:
        dump("benchmarks.json", benchmarks(sys.argv[1]))
