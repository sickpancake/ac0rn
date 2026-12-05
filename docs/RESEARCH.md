# Research notes (5 Dec 2026)

Collected by research agents before the build. Items marked **unverified** need a check before they go on a slide.

## Ontario emissions data

| Source | URL | Format / key | Use in ac0rn |
|---|---|---|---|
| IESO hourly generation by fuel | https://reports-public.ieso.ca/public/GenOutputbyFuelHourly/PUB_GenOutputbyFuelHourly.xml | XML, no key | "Grid right now" mix. No CO2 in the file; IESO publishes no carbon-intensity feed. |
| Ontario GHG reporting by facility (O. Reg. 390/18) | https://data.ontario.ca/dataset/greenhouse-gas-emissions-reporting-by-facility, CKAN API `datastore_search?resource_id=0996bfd9-ed27-4f78-8ed1-9e024185f10a` | CSV + JSON API, no key, 2010-2024 | Large emitters only. Context layer / pitch numbers. |
| Ontario EWRB large buildings (O. Reg. 506/18) | https://data.ontario.ca/dataset/energy-and-water-usage-of-large-buildings-in-ontario | XLSX per year, 2018-2024 | **Peer benchmarks** (GHG intensity by property type). Self-reported; GHG column units **unverified**. |
| ECCC GHGRP facility data | https://open.canada.ca/data/en/dataset/a8ba14b7-7f23-462a-bdbb-83b0ef629823 | CSV/XLSX (direct links not found) | Duplicates the Ontario set for Ontario. Skip. |
| Electricity Maps, zone `CA-ON` | https://api.electricitymap.org/v3/ | JSON, key needed, free tier non-commercial | Optional live grid intensity. Terms **unverified**. |

## Emission factors

ECCC *Emission Factors and Reference Values* v4.0 (page dated 2026-09-09): https://www.canada.ca/en/environment-climate-change/services/climate-change/pricing-pollution-how-it-will-work/output-based-pricing-system/federal-greenhouse-gas-offset-system/emission-factors-reference-values.html, PDF https://publications.gc.ca/collections/collection_2026/eccc/En84-294-2026-eng.pdf

| Fuel | ECCC values | ≈ kg CO2e (AR5 GWPs: CH4 28, N2O 265) |
|---|---|---|
| Natural gas, Ontario, marketable | CO2 1,921 g/m³; CH4 0.037; N2O 0.035 | 1.93 / m³ |
| Gasoline | CO2 2,307 g/L; CH4 0.100; N2O 0.02 | 2.32 / L |
| Diesel | CO2 2,681 g/L; CH4 0.078; N2O 0.022 | 2.69 / L |

**Ontario grid electricity: sources disagree. Pick one and label it.**

- ECCC v4.0 table: 30 g/kWh (2023-24), 38 (2025), 59 (2026), 73 (2027). Whether 2025+ is projected is **unverified**.
- The Atmospheric Fund, GTHA inventory: 73.8 g/kWh for 2024 (https://carbon.taf.ca/2024/electricity-grid).
- Canada Energy Regulator, citing NIR: 35 g/kWh for 2022.

The official NIR 2026 Annex 13 spreadsheet (canada.ca) is the authoritative check.

Spend-based Scope 3: no licensed Canadian factor set was found ready to use. OpenIO-Canada (CIRAIG, CC BY-SA) is spend-based; US EPA USEEIO supply-chain factors are the common fallback (convert CAD to USD).

## Targets for the pitch

- Oakville: climate emergency declared 24 Jun 2019 (https://www.oakville.ca/environment/air.html). Town operations net zero by 2050 (adopted 2022). Community Energy Strategy: -50% by 2041, -80% by 2050 (**unverified**, PDF too large).
- Halton Region corporate net zero by 2045 (Nov 2023).
- Ontario: -30% below 2005 by 2030. Canada: -40-45% below 2005 by 2030, net zero 2050 (in law).
- Toronto: net zero 2040.

## Buildings and map

- Town of Oakville "Buildings 3D": https://services5.arcgis.com/QJebCdoMf4PF8fJP/arcgis/rest/services/Buildings3D/FeatureServer/0. 71,624 footprints, GeoJSON paged at 2,000. Height field `Element_He` is filled for only 28 rows; do not use it.
- Heights: Overture Maps buildings (`height`, `num_floors`; release 2026-11-18.0, `pip install overturemaps`) and OSM `height` / `building:levels`. Oakville coverage **unverified**.
- Do **not** extract building data from Google Maps: its terms forbid it. Use it as a visual reference only.
- Renderer: MapLibre GL JS 6.21 (BSD-3, no key) + OpenFreeMap Liberty style (`https://tiles.openfreemap.org/styles/liberty`, no key).

## ENERGY STAR Portfolio Manager

Ontario EWRB reporting goes through Portfolio Manager (REST web services, account registration needed). Possible future import for large-property mode; out of scope for the hackathon.
