# data/ — Oakville building tiles

Builds `web/public/data/oakville.pmtiles` (about 7.4 MB): every Town of Oakville building footprint with a height, a use guess and an estimated CO2 figure, plus a 250 m grid for the application’s wider views. The standalone map uses a separate `oakville-wide.pmtiles` archive for simplified footprints. The layer and property names follow "Map tiles" in `docs/CONTRACTS.md`.

## Re-run

Needs uv and tippecanoe 2.79+ (`brew install uv tippecanoe`).

```bash
cd data
uv sync
uv run python intensity.py   # optional: rebuilds intensity_by_use.json from NRCan (needs internet)
uv run python build.py       # downloads into raw/ (cached), joins, writes the .pmtiles (~10 s after the first download)
uv run python check.py       # checks the output against the contract
```

To pull fresh source data, delete the matching file or folder in `data/raw/`.

## What the pipeline does

1. **Footprints**: all 71,624 rows of the Town of Oakville `Buildings3D` layer, 2,000 per request. 38 rows have no geometry and are skipped, leaving 71,586. Its height field (`Element_He`) is almost empty, so it is not used.
2. **Heights** (`h_src`): each footprint is matched to the OSM or Overture building it overlaps most (at least 30% of the smaller shape). Order of preference:
   1. `osm`: OSM `height`, or `building:levels` × 3.5 m (0.7% of buildings).
   2. `overture`: Overture `height` or `num_floors` (55.6%). Most of these heights come from Microsoft's machine-learning building heights inside Overture, not from surveys.
   3. `default`: 2 floors, 7 m (43.6%).

   `floors` comes from the levels tag when there is one, otherwise `max(1, floor(h / 3.5 m))`. The 3.5 m storey height (floor plus a roof allowance) is our own assumption, not a sourced number.
3. **Use** (`use`): guessed from OSM `building`, `amenity`, `shop` and `tourism` tags, then the Overture class and subtype, mapped to the contract business types. Houses, and anything without tags (about 90% of buildings), are `unknown`.
4. **CO2**: `co2_t = area_m2 × floors × kg_m2 / 1000`, where `kg_m2` comes from `intensity_by_use.json`.
5. **Grid**: 250 m cells in UTM 17N (EPSG:32617). Each cell has `co2_t` (sum) and `n` (building count), assigned by each building's centroid.
6. **Tiles**: tippecanoe writes `buildings` at z13–16 (detail 10 below z16 and 12 at z16; no feature or tile-size dropping) and `grid` at z9–13. Tile-join merges those layers into the application archive. A separate pass writes simplified footprints of buildings ≥200 m² at z11–12 to the standalone archive.

## Intensity table (`intensity_by_use.json`)

Every number comes from the **NRCan Comprehensive Energy Use Database (CEUD), Ontario, 2022**, and each row lists its table URL and input numbers. Intensity = (GHG excluding electricity + electricity PJ × Ontario grid factor) / floor space.
The grid factor is 0.030 kg CO2e/kWh, from ECCC *Emission Factors and Reference Values* v4.0, Ontario 2023–2024 (https://publications.gc.ca/collections/collection_2026/eccc/En84-294-2026-eng.pdf).

| use | kg CO2e/m²/yr | CEUD table |
|---|---|---|
| unknown, multifamily_residential | 21.1 | Residential, Ontario (Table 1) |
| office | 39.8 | Offices (Table 12) |
| retail, grocery | 45.5 | Retail trade (Table 6) |
| restaurant, hotel | 69.8 | Accommodation and food services (Table 20) |
| warehouse, manufacturing | 43.6 | Transportation and warehousing (Table 8) |
| other | 49.7 | Commercial/institutional total (Table 1) |
| unheated outbuildings | 0 | **Assumption, no source**: garage, shed, carport, roof, parking, barn, etc. |

What is uncertain:
- Grocery, restaurant and manufacturing use a related CEUD category as a proxy, because CEUD has no category of their own. Grocery stores (refrigeration) and factories (process energy) are probably well above these values.
- Floor area is footprint × estimated floors. For 44% of buildings the floor count is the 2-floor default.
- About 12,000 Town footprints are under 2 m². They look like small structures or artefacts. They are kept, but they add almost nothing to the CO2 total. 428 slivers under 0.1 m² are too small to survive tiling at z16, so the tiles hold 71,158 buildings (99.35%).

## Sanity check against Oakville's own inventory

Total estimated building CO2: **0.572 Mt CO2e/yr** (residential-type 360 kt, other uses 212 kt).

The Town's Community Energy Plan analytical report (https://www.oakville.ca/getmedia/def67b94-629b-4f0c-a228-094095ddbf70/community-energy-planning-analytical-report.pdf, pp. 8 and 58) puts **2016** community emissions at **1.33 Mt**: transportation 48%, residential 27% (≈ 359 kt), industrial 12%, commercial 8% and institutional 5% (together ≈ 333 kt). Buildings in total come to ≈ 692 kt.

- Residential: 360 kt against 359 kt. The match is close, but partly luck: some untagged commercial buildings are counted at the residential rate, and the 2016 grid was dirtier.
- Everything else: 212 kt against 333 kt (36% lower). Expected, because industrial process emissions are not modelled and most commercial buildings have no use tag.
- Overall: 0.572 Mt against 0.692 Mt, **17% below** the Town's 2016 building figure.

## Sources, licences and attribution

| Data | Licence | Attribution |
|---|---|---|
| Town of Oakville Buildings3D footprints (https://services5.arcgis.com/QJebCdoMf4PF8fJP/arcgis/rest/services/Buildings3D/FeatureServer/0) | Open Government Licence – Town of Oakville | "Buildings © Town of Oakville (Open Government Licence)" |
| [Town of Oakville municipal boundary](https://www.arcgis.com/home/item.html?id=16e82f5341f64588b79b1d06cbe8a90e) | Open Government Licence – Town of Oakville | “Boundary © Town of Oakville” |
| OpenStreetMap via Overpass API (heights, building tags) | ODbL 1.0 | "© OpenStreetMap contributors" |
| Overture Maps buildings, release 2026-11-18.0 (includes OSM and Microsoft ML Buildings) | ODbL 1.0 | "© Overture Maps Foundation" |
| NRCan Comprehensive Energy Use Database | Open Government Licence – Canada | "Contains information licensed under the Open Government Licence – Canada" |
| ECCC Emission Factors and Reference Values v4.0 | Open Government Licence – Canada | as above |

The map mask uses the `Town_Boundary` GeoJSON in EPSG:4326, simplified by the service with `maxAllowableOffset=0.00003` and rounded to five decimal places. The boundary is stored in `web/components/map/oakville-boundary.json`.

The heights and use guesses come from ODbL data, so the tiles are a derived database under ODbL. Keep the attribution lines above on the map (they are also in the PMTiles `attribution` metadata). No Google Maps data is used.
