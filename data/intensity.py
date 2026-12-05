"""Build data/intensity_by_use.json from NRCan CEUD Ontario tables (kg CO2e per m2 of floor space per year).

intensity = (GHG excluding electricity + electricity use x Ontario grid factor) / floor space, for the latest CEUD year.
Run: uv run python intensity.py
"""

import html
import json
import re
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
CEUD = "https://oee.nrcan.gc.ca/corporate/statistics/neud/dpa/showTable.cfm?type=CP&sector={sector}&juris=on&year=2022&rn={rn}&page=0"
# ECCC Emission Factors and Reference Values v4.0, Ontario electricity consumption intensity 2023-2024 (see docs/RESEARCH.md)
GRID_KG_PER_KWH = 0.030
GRID_SRC = "https://publications.gc.ca/collections/collection_2026/eccc/En84-294-2026-eng.pdf"

# use -> (sector, CEUD table number, what the table covers, note)
TABLES = {
    "unknown": ("res", 1, "Residential sector, Ontario", "Most Oakville buildings are houses, so unknown uses the residential average."),
    "multifamily_residential": ("res", 1, "Residential sector, Ontario", "CEUD does not split GHG by dwelling type; residential average."),
    "office": ("com", 12, "Offices, Ontario", None),
    "retail": ("com", 6, "Retail trade, Ontario", None),
    "grocery": ("com", 6, "Retail trade, Ontario", "Proxy: CEUD has no grocery split. Real grocery stores (refrigeration) are likely higher."),
    "restaurant": ("com", 20, "Accommodation and food services, Ontario", "Proxy: CEUD lumps restaurants with hotels."),
    "hotel": ("com", 20, "Accommodation and food services, Ontario", None),
    "warehouse": ("com", 8, "Transportation and warehousing, Ontario", None),
    "manufacturing": ("com", 8, "Transportation and warehousing, Ontario", "Proxy for the building only. Industrial process emissions are not included and can be much higher."),
    "other": ("com", 1, "Commercial/institutional sector total, Ontario", "Schools, churches, civic and other non-residential buildings."),
}


def text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (ac0rn data pipeline)"})
    t = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", t)))


def last_number(t: str, label: str) -> float:
    """Value in the last (most recent year) column of the row that starts with `label`."""
    m = re.search(re.escape(label) + r"[^0-9–]*?\)?\s*((?:[\d,]+\.\d+\s+|–\s+)+)", t)
    if not m:
        raise ValueError(f"row not found: {label}")
    return float(m.group(1).split()[-1].replace(",", ""))


def table(sector: str, rn: int) -> dict:
    url = CEUD.format(sector=sector, rn=rn)
    t = text(url)
    years = re.findall(r"\b(20\d\d)\b", t[t.find("Table") : t.find("Total Energy Use")])
    body = t[t.find("Energy Use by Energy Source") :]
    elec_pj = last_number(body, "Electricity")
    floor = last_number(t, "Floor Space (million m 2 )")
    ghg = last_number(t, "Excluding Electricity ( Mt of CO2e )")
    kwh = elec_pj * 1e15 / 3.6e6
    kg_m2 = (ghg * 1e9 + kwh * GRID_KG_PER_KWH) / (floor * 1e6)
    return {"year": int(years[-1]), "url": url, "elec_pj": elec_pj, "floor_mm2": floor, "ghg_excl_elec_mt": ghg, "kg_m2": round(kg_m2, 1)}


def main() -> None:
    out = {}
    cache = {}
    for use, (sector, rn, covers, note) in TABLES.items():
        r = cache.setdefault((sector, rn), table(sector, rn))
        assert 3 < r["kg_m2"] < 200, (use, r)  # sanity: building intensities are tens of kg/m2
        out[use] = {
            "kg_co2e_per_m2": r["kg_m2"],
            "covers": covers,
            "source": f"NRCan Comprehensive Energy Use Database, {covers}, {r['year']}",
            "source_url": r["url"],
            "year": r["year"],
            "inputs": {k: r[k] for k in ("ghg_excl_elec_mt", "elec_pj", "floor_mm2")},
            "electricity_factor_kg_per_kwh": GRID_KG_PER_KWH,
            "electricity_factor_source": GRID_SRC,
            "note": note,
        }
    # Unheated outbuildings (garage, shed, carport, roof, parking): assumed 0, not from a source.
    out["_unheated"] = {"kg_co2e_per_m2": 0, "source": "Assumption: unheated structures, no source", "note": "Applied to OSM/Overture building=garage|shed|carport|roof|parking|..."}
    (HERE / "intensity_by_use.json").write_text(json.dumps(out, indent=2) + "\n")
    for k, v in out.items():
        print(f"{k:24} {v['kg_co2e_per_m2']:6} kg/m2")


if __name__ == "__main__":
    main()
