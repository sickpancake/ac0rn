# Contracts

Every workstream builds against this file. If you need to change a contract, change this file in your PR and say so in the PR description.

## Folder owners

| Folder | Owner (branch) | Notes |
|---|---|---|
| `data/` + `web/public/data/` | `feat/data` | Building pipeline and generated map tiles |
| `api/app/engine/` + `api/tests/test_engine*.py` | `feat/engine` | Pure maths. No I/O except reading its own `data/*.json` |
| `api/app/` (everything except `engine/`), `api/tests/test_api*.py`, `supabase/` | `feat/api` | FastAPI, auth, database |
| `web/` (everything except `web/components/map/`) | `feat/web-app` | Screens, Clerk, charts |
| `web/components/map/` | `feat/web-map` | The 2.5D map component |

`web/lib/contracts.ts` mirrors the API types below. `feat/api` and `feat/web-app` may both edit it, but only to match this file.

## Glossary

- **Scope 1**: fuel burned on site or in company vehicles (natural gas, gasoline, diesel, propane, refrigerant leaks).
- **Scope 2**: purchased electricity.
- **Scope 3**: supply chain and everything else (purchased goods and services by spend, waste, freight, business travel, commuting).
- **Mode**: `small_business` or `large_property`. It is detected, never asked.

## Mode detection (engine: `detect_mode`)

```
large_property  if floor_area_m2 >= 4645.15   # 50,000 sq ft, Ontario EWRB threshold (O. Reg. 506/18)
                or business_type == "property_owner"
small_business  otherwise
```

## Business types

`office`, `retail`, `restaurant`, `grocery`, `warehouse`, `manufacturing`, `multifamily_residential`, `hotel`, `property_owner`, `other`

## Activity categories

| category | scope | unit | notes |
|---|---|---|---|
| `electricity` | 2 | `kWh` | Ontario grid factor |
| `natural_gas` | 1 | `m3` | |
| `gasoline` | 1 | `L` | |
| `diesel` | 1 | `L` | |
| `propane` | 1 | `L` | |
| `refrigerant` | 1 | `kg` | `subcategory` = gas, e.g. `R-410A` (uses GWP) |
| `waste` | 3 | `kg` | `subcategory` = `landfill` / `recycling` / `compost` |
| `freight` | 3 | `tkm` | tonne-kilometres |
| `business_travel` | 3 | `km` | `subcategory` = `car` / `air_short` / `air_long` / `rail` |
| `commuting` | 3 | `km` | total staff-km for the period |
| `purchased_goods` | 3 | `CAD` | spend-based; `subcategory` = spend category from `engine/data/spend_factors.json` |
| `purchased_services` | 3 | `CAD` | spend-based, same as above |

## CSV upload format

UTF-8, header row required, one row per bill or line item:

```csv
period_start,period_end,category,quantity,unit,subcategory,notes
2025-01-01,2025-01-31,electricity,4200,kWh,,Jan hydro bill
2025-01-01,2025-01-31,natural_gas,610,m3,,Enbridge
2025-01-01,2025-03-31,purchased_goods,18000,CAD,food_and_beverage,Sysco Q1
```

The `unit` column takes the category's unit from the table above, or the next unit up for big bills, which is always 1,000 of it: `MWh`, `1000 m3`, `kL`, `t`, `1000 tkm`, `1000 km`, `1000 CAD`. The parser converts those rows to the base unit (`12,MWh` is stored as `12000 kWh`), and the web forms do the same before they post, so the JSON API and stored activities only ever use the units in the table. Case, spaces and thousands commas in the unit are ignored.

The parser returns `{imported: int, errors: [{row: int, message: str}]}`. Bad rows never block good rows.

## HTTP API (FastAPI, base `NEXT_PUBLIC_API_URL`)

Auth: `Authorization: Bearer <Clerk session JWT>`. In **demo mode** (no `CLERK_JWKS_URL` set), the token is optional and the user is `demo-user`.

| Method + path | Body / query | Returns |
|---|---|---|
| `GET /health` | | `{"ok": true, "demo": bool}` |
| `GET /api/detect` | `?floor_area_m2=&business_type=` | `{"mode": Mode}` |
| `GET /api/factors` | public, no auth | rows of `factors.json` + `spend_factors.json` (fallback when Supabase is not set) |
| `GET /api/benchmarks` | public, no auth | rows of `benchmarks.json` |
| `GET /api/businesses` | | `Business[]` (only the caller's). An account with no businesses first gets 3 labelled demo businesses (also on its first POST). |
| `POST /api/businesses` | `BusinessCreate` | `Business` |
| `PUT /api/businesses/import/{browser_id}` | `{ business: BusinessCreate, activities: (ActivityInput & { source: "form" \| "csv" })[] }` | `Business`. Copies one building and its activities in a single transaction. Preserves legacy names over 200 characters and the browser's R-410A default. Retries return the existing copy. |
| `GET /api/businesses/{id}` | | `Business` |
| `DELETE /api/businesses/{id}` | | `{"deleted": true}`. Removes the business and all its activities; there is no undo. Deleting the last one leaves the account empty, so the next list call seeds the demo businesses again. |
| `POST /api/businesses/{id}/activities` | `ActivityInput[]` | `{"imported": int, "errors": []}` |
| `POST /api/businesses/{id}/activities/csv` | multipart `file` | `{"imported": int, "errors": [...]}` |
| `GET /api/businesses/{id}/activities` | | `Activity[]` |
| `GET /api/businesses/{id}/footprint` | `?year=2025&full_year=false` | `Footprint` |
| `GET /api/businesses/{id}/actions` | `?year=&full_year=false` | `Action[]`, sorted by `cost_per_tonne_cad` ascending |
| `GET /api/businesses/{id}/benchmark` | `?year=&full_year=false` | `Benchmark` |
| `GET /api/businesses/{id}/projection` | `?year=&full_year=false` | `Projection` |

`full_year=true` scales part-year electricity and natural gas up to twelve months before anything else is worked out, so one bill gives a usable action plan. Electricity is spread evenly over the year; 70% of gas follows Toronto Pearson heating degree days and 30% is steady (`seasonality.json`). Other categories stay as entered, and so does `by_month`. The response says what was scaled in `Footprint.estimate`. The default (`false`) is the old behaviour: only what was entered.

### Shapes (JSON)

```ts
type Mode = "small_business" | "large_property";

type BusinessCreate = {
  name: string;
  business_type: BusinessType;
  building_id: string | null;   // Town of Oakville building id from the map tiles
  floor_area_m2: number;        // from the map (area_m2 * floors), user can edit
  lng: number | null; lat: number | null;
};
type Business = BusinessCreate & { id: string; mode: Mode; created_at: string };

type ActivityInput = {
  period_start: string; period_end: string;   // ISO dates
  category: Category; quantity: number; unit: string;
  subcategory?: string | null; notes?: string | null;
};
type Activity = ActivityInput & { id: string; scope: 1 | 2 | 3; kg_co2e: number; source: "form" | "csv" };

type Footprint = {
  year: number;
  total_t: number;                                  // tonnes CO2e
  by_scope: { "1": number; "2": number; "3": number };   // tonnes
  by_category: { category: Category; scope: 1|2|3; t: number }[];
  by_month: { month: string; t: number }[];          // "2025-01"
  intensity_kg_m2: number | null;
  factors_used: { category: Category; factor: number; unit: string; source: string; year: number }[];
  // null unless full_year=true scaled something. entered_t is the total before scaling; days = days of the year with a bill.
  estimate?: { entered_t: number; scaled: { category: Category; days: number; entered_t: number; t: number }[]; sources: string[] } | null;
};

type Action = {
  id: string; title: string; description: string;
  scope: 1 | 2 | 3;
  reduction_t_per_year: number;
  upfront_cost_cad: number;
  annual_savings_cad: number;
  cost_per_tonne_cad: number;      // negative = saves money (MACC convention)
  payback_years: number | null;
  incentives: { name: string; url: string }[];
  first_step?: string | null;      // one concrete thing to do this week
};

type Benchmark = {
  property_type: string;
  intensity_kg_m2: number;          // this business
  peer_median_kg_m2: number;
  percentile: number;               // 0-100, share of peers this business emits MORE than
  peer_count: number;
  source: string;                   // e.g. "Ontario EWRB 2024"
};

type Projection = {
  years: number[];                  // 2025..2050
  baseline_t: number[];             // no action
  with_actions_t: number[];         // all actions with payback <= 10 years applied
  target_t: number[];               // Canada: -40% vs base year by 2030, net zero 2050 (linear between)
  target_label: string;
};
```

## Map tiles (`feat/data` makes, `feat/web-map` reads)

- File: `web/public/data/oakville.pmtiles` (vector, made with tippecanoe, under 25 MB).
- Layer `buildings` (zoom 13–16, overzoomed above): detailed footprints.
  - `id` (string, Town of Oakville id), `area_m2` (footprint), `floors` (int), `h` (metres, for extrusion), `h_src` (`"osm"`, `"overture"` or `"default"`), `use` (business type guess or `"unknown"`), `co2_t` (estimated tonnes CO2e per year), `kg_m2` (estimated intensity).
- Layer `grid` (zoom 9-13): about 250 m cells with `co2_t` (sum) and `n` (building count). Used by the existing application map at wide zooms.
- Standalone archive: `web/public/data/oakville-wide.pmtiles`, with simplified `buildings` footprints of at least 200 m² at zooms 11–12. Only the standalone preview uses this archive.
- Attribution to show on the map: "Buildings © Town of Oakville (Open Government Licence)", "© OpenStreetMap contributors", "© OpenMapTiles", plus Overture if used.

## Map component (`feat/web-map` makes, `feat/web-app` uses)

```tsx
// web/components/map/CarbonMap.tsx  ('use client', default export, load with next/dynamic ssr:false)
type SelectedBuilding = { id: string; area_m2: number; floors: number; use: string; co2_t: number; lng: number; lat: number };
type CarbonMapProps = {
  selectedId?: string | null;
  onSelect?: (b: SelectedBuilding) => void;
  overrides?: Record<string, { co2_t: number }>;  // real numbers for the user's own buildings
  flyTo?: { lng: number; lat: number; zoom?: number } | null;
  className?: string;
};
```

## Supabase tables (`feat/api` owns `supabase/migrations/`)

| table | who reads | notes |
|---|---|---|
| `businesses` | Python only | `owner_id text` = Clerk user id |
| `activities` | Python only | FK `business_id` |
| `emission_factors` | browser (anon, select) + Python | seeded from `api/app/engine/data/factors.json` |
| `benchmarks` | browser (anon, select) + Python | seeded from `api/app/engine/data/benchmarks.json` |

RLS is on for every table. Only `emission_factors` and `benchmarks` get `grant select ... to anon` plus a select policy. Python connects to Postgres with `DATABASE_URL`. On Vercel, use the Supabase Transaction pooler (port 6543). Signed-in accounts require Postgres and never fall back to browser storage. With no `DATABASE_URL`, the local API demo uses SQLite at `api/ac0rn.db`.

## Engine functions (`feat/engine` makes, `feat/api` calls)

All in `api/app/engine/`, importable as `from app.engine import ...`. Inputs and outputs are plain dicts and lists shaped like the JSON above, so the API can return them as they are.

```python
def detect_mode(floor_area_m2: float, business_type: str) -> str: ...            # "small_business" | "large_property"
def scope_of(category: str) -> int: ...                                         # 1 | 2 | 3, raises ValueError if unknown
def emissions_kg(activity: dict) -> float: ...                                  # ActivityInput -> kg CO2e; raises ValueError on bad unit/category
def parse_csv(content: bytes) -> tuple[list[dict], list[dict]]: ...             # (ActivityInput rows in base units, [{row, message}])
def footprint(activities: list[dict], year: int, floor_area_m2: float | None, full_year: bool = False) -> dict: ...   # -> Footprint
def rank_actions(fp: dict, business: dict) -> list[dict]: ...                   # -> Action[] sorted by cost_per_tonne_cad
def benchmark(fp: dict, business: dict) -> dict: ...                            # -> Benchmark
def projection(fp: dict, actions: list[dict]) -> dict: ...                      # -> Projection
def factors() -> list[dict]: ...                                                # factors.json + spend_factors.json rows
def benchmarks() -> list[dict]: ...                                             # benchmarks.json rows
```

`activities` passed to `footprint` are `Activity` dicts (with `scope` and `kg_co2e` already set by the API using `scope_of` and `emissions_kg`).

## Engine data files (`feat/engine` makes)

- `api/app/engine/data/factors.json`: `[{category, subcategory|null, unit, kg_co2e_per_unit, scope, source, source_url, year}]`
- `api/app/engine/data/spend_factors.json`: `[{subcategory, label, kg_co2e_per_cad, source, source_url, year}]`
- `api/app/engine/data/benchmarks.json`: `[{property_type, n, p10, p25, median, p75, p90, unit: "kg_m2", source, year}]`
- `api/app/engine/data/actions.json`: the action library that the ranking uses.
- `api/app/engine/data/seasonality.json`: monthly heating degree days and the share of each utility that follows them, used by `full_year`.

Every number carries its source. If two sources disagree (e.g. the Ontario grid factor), pick one, cite it, and note the other in `docs/RESEARCH.md`.

## Environment variables

| var | where | demo default |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | web | `http://localhost:8000` for the local API. If both this URL and the Clerk publishable key are unset, use the browser demo. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | web | unset = demo mode, no login |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web | unset = read public data from the API instead |
| `CLERK_JWKS_URL`, `CLERK_ISSUER` | api | unset = demo mode |
| `DATABASE_URL` | api | unset = SQLite in local demo mode |
| `CORS_ORIGINS` | api | `http://localhost:3000` |
