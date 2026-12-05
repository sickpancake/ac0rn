<div align="center">
  <a href="https://ac0rn.vercel.app">
    <img src="web/app/icon.svg" alt="Ac0rn logo" width="64" height="64" />
  </a>

  <h1>Ac0rn</h1>

  <p><strong>Carbon accounting for Oakville businesses.</strong></p>

  <p>
    Turn utility bills, fuel, and supplier spend into Scope 1, 2, and 3 emissions using Government of Canada factors,
    map your building across all 71,624 Oakville footprints in 2.5D, benchmark against Ontario peers,
    and rank the reductions that pay back first.
  </p>

  <p>
    <a href="https://ac0rn.vercel.app"><strong>Live App</strong></a> ·
    <a href="https://ac0rn.vercel.app/methodology">Methodology</a> ·
    <a href="docs/CONTRACTS.md">API Contracts</a> ·
    <a href="web/docs/reusing-map.md">Embed the Map</a> ·
    <a href="https://github.com/sickpancake/ac0rn/issues">Report a Bug</a>
  </p>

  <p>
    <a href="https://github.com/sickpancake/ac0rn/actions/workflows/ci.yml">
      <img src="https://github.com/sickpancake/ac0rn/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-black" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-black" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/FastAPI-Python%203.13-black" alt="FastAPI Python 3.13" />
  </p>
</div>

---

## Why Ac0rn

Ontario already requires buildings 50,000 ft² and larger to report energy and water use every July 1 under O. Reg. 506/18 (EWRB). Most Oakville businesses are smaller than that threshold, with no consultant budget and no clear picture of where their emissions come from.

Ac0rn is built for both. Every calculation uses deterministic rules and published government emission factors—no black-box estimates—with a cited source for every number.

## Features

- **Scope 1, 2 & 3 Accounting** — Track electricity, natural gas, gasoline, diesel, propane, refrigerants, waste, freight, business travel, commuting, and spend-based purchased goods and services. Enter bills individually or bulk-import via CSV ([template](web/public/ac0rn-template.csv)).
- **2.5D Oakville Building Map** — Interactive MapLibre GL + PMTiles map covering all 71,624 Town of Oakville building footprints (~572 kt CO₂e/yr estimated town-wide), with angled/flat views, prefilled floor areas, and a reusable [`MapViewport`](web/docs/reusing-map.md) component.
- **Adaptive Two-Mode Dashboard** — Automatically detects building scale and tailors the dashboard:
  - **Small Business (< 50,000 ft²):** Leads with total tonnes CO₂e, estimated dollar savings, and the three cheapest actions.
  - **Large Property (≥ 50,000 ft² or `property_owner`):** Leads with emissions intensity per m², peer percentiles, and an Ontario EWRB (O. Reg. 506/18) reporting checklist.
- **Ranked Action Plan & 2030/2050 Trajectory** — Ranks abatement measures by marginal cost per tonne of CO₂e (`$/t`), showing upfront cost, annual savings, payback period, Ontario/federal incentive links, and alignment with Canada's 2030 and 2050 targets.
- **Ontario Peer Benchmarking** — Compares Scope 1 + 2 building intensity (kg CO₂e/m²) against similar Ontario properties using EWRB data.
- **Zero-Key Local Demo Mode** — Runs locally out of the box with SQLite and three seeded demo businesses—no API keys or sign-in required.

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Web** | Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts |
| **Map & Tiles** | MapLibre GL JS 6, PMTiles, OpenFreeMap, Tippecanoe |
| **API & Engine** | Python 3.13, FastAPI, SQLAlchemy, uv |
| **Auth & Database** | Clerk (JWT), Supabase (PostgreSQL), SQLite (demo mode) |
| **Hosting** | Vercel (`ac0rn-web` and `ac0rn-api`) |

## Project Structure

```text
ac0rn/
├── web/          # Next.js 16 app: landing page, Clerk auth, dashboard, 2.5D map
├── api/          # FastAPI backend & deterministic calculation engine (Scopes 1–3, actions, benchmarks, projections)
├── data/         # Geospatial pipeline that builds Oakville PMTiles from open data
├── supabase/     # PostgreSQL schema and RLS migrations
└── docs/         # Shared API/data contracts, research sources, and team docs
```

Read [`docs/CONTRACTS.md`](docs/CONTRACTS.md) before making changes that cross folder boundaries.

## Getting Started

### Prerequisites

- **Node.js 24** (for `web/`)
- **Python 3.13** and **[uv](https://docs.astral.sh/uv/)** (`brew install uv`, for `api/` and `data/`)

### Quick Start (Demo Mode)

No external accounts or environment variables are required. Without Clerk or `DATABASE_URL`, the API runs in demo mode against a local SQLite database.

```bash
# 1. Start the API (interactive OpenAPI docs at http://localhost:8000/docs)
cd api
uv sync
uv run fastapi dev app/main.py

# 2. In a second terminal, start the web app (http://localhost:3000)
cd web
npm install
npm run dev
```

### Connecting Clerk & Supabase (Optional)

1. Copy [`api/.env.example`](api/.env.example) to `api/.env` and [`web/.env.example`](web/.env.example) to `web/.env.local`, then fill in your Clerk and Supabase values.
2. Apply the SQL migrations in [`supabase/migrations/`](supabase/migrations/) via the Supabase SQL editor or `supabase db push`.

### Running Tests & Checks

```bash
# API lint & tests
cd api
uv run ruff check .
uv run pytest -q

# Web tests, lint & production build
cd web
node --test lib/api.test.mjs
npm run lint
npm run build
```

### Rebuilding Map Tiles

Prebuilt PMTiles are checked into `web/public/data/`. To regenerate them from Town of Oakville, OSM, Overture, and NRCan sources (requires `tippecanoe 2.79+`), follow [`data/README.md`](data/README.md).

## Deployment (Vercel)

Ac0rn deploys as two separate Vercel projects imported from `sickpancake/ac0rn` (both tracking `main`). Each project's `vercel.json` pins functions to Portland (`pdx1`) near the Oregon Supabase database.

| Vercel Project | Root Directory | Framework Preset | Required Production Env Vars |
| --- | --- | --- | --- |
| `ac0rn-api` | `api` | FastAPI | `DATABASE_URL` (Supabase transaction pooler, port 6543), `CLERK_JWKS_URL`, `CLERK_ISSUER`, `CORS_ORIGINS`, `CORS_ADDITIONAL_ORIGINS` (optional comma-separated list) |
| `ac0rn-web` | `web` | Next.js | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |

1. Deploy `ac0rn-api` first with System Environment Variables enabled, then verify `<api-url>/health` returns `{"ok":true,"demo":false}`.
2. Deploy `ac0rn-web` pointing `NEXT_PUBLIC_API_URL` (no trailing slash) at the API URL. Next.js bakes `NEXT_PUBLIC_*` values in at build time.
3. Set `CORS_ORIGINS` (and `CORS_ADDITIONAL_ORIGINS` if serving multiple web domains such as `https://ac0rn.vercel.app,https://app-ac0rn.vercel.app`) on `ac0rn-api` and redeploy.
4. Any web domain offering sign-in must share the same Clerk instance and `NEXT_PUBLIC_API_URL` so accounts read from the same Supabase database. If migrating a building saved locally in browser storage, sign in on the original domain and use **Recover a building from this browser** on the dashboard.

See [`docs/TEAM_TASKS.md`](docs/TEAM_TASKS.md#task-1-put-the-app-online-on-vercel) for the step-by-step deployment walkthrough.

## Data Sources & Attribution

| Dataset | Source | Licence |
| --- | --- | --- |
| Emission factors | Environment and Climate Change Canada (ECCC v4.0) | Open Government Licence – Canada |
| Building footprints & boundary | Town of Oakville Open Data (`Buildings3D`, `Town_Boundary`) | Open Government Licence – Town of Oakville |
| Building heights & use tags | OpenStreetMap & Overture Maps Foundation | ODbL 1.0 |
| Energy intensity baselines | NRCan Comprehensive Energy Use Database (CEUD, Ontario) | Open Government Licence – Canada |
| Peer benchmarks | Ontario Energy and Water Reporting and Benchmarking (EWRB) | Open Government Licence – Ontario |
| Basemap | OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors | Open / ODbL |

Full methodology, citations, and caveats are documented in [`docs/RESEARCH.md`](docs/RESEARCH.md) and [`data/README.md`](data/README.md).

## Contributing

Contributions are welcome. Review [`docs/CONTRACTS.md`](docs/CONTRACTS.md) before changing shared types or API endpoints, keep PRs focused, and ensure the API and web checks pass before opening a pull request against `main`.

## License

Released under the [MIT License](LICENSE).
