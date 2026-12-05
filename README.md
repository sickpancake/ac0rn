# ac0rn

**Track, map and cut business carbon emissions in Oakville.**

ac0rn is an open-source tool for Oakville businesses and property owners. Enter your utility bills, fuel and purchases (or upload a CSV). ac0rn works out your Scope 1, 2 and 3 emissions with Canadian government emission factors, puts your building on a 2.5D map of all 71,624 buildings in Oakville, compares you with similar buildings, and ranks the actions that cut the most carbon per dollar.

It detects whether you are a **small business** or a **large property** (50,000 sq ft or more, the size where Ontario already requires energy reporting) and adjusts the dashboard to match.

## How it fits together

```
web/        Next.js 16 (React 19). Screens, Clerk login, 2.5D map (MapLibre + PMTiles)
api/        Python 3.13 FastAPI. All the maths: Scopes 1-3, action ranking, benchmarks, 2030 projection
supabase/   Postgres schema (Supabase)
data/       Pipeline that builds the Oakville building map tiles
docs/       CONTRACTS.md (the shared API/data shapes), RESEARCH.md (sources), WORKSHOPS.md
```

Read `docs/CONTRACTS.md` before changing anything that crosses folders. See [Reuse the Ac0rn map](web/docs/reusing-map.md) to embed it in another Next.js site.

## Run it locally

Everything runs in **demo mode** with no keys: no login, and a local SQLite database.

```bash
# API (needs uv: brew install uv)
cd api && uv sync && uv run fastapi dev app/main.py     # http://localhost:8000/docs

# Web (needs Node 24)
cd web && npm install && npm run dev                    # http://localhost:3000
```

To use real services, copy `api/.env.example` to `api/.env` and `web/.env.example` to `web/.env.local`, then fill in the Clerk and Supabase values. Apply the schema by pasting `supabase/migrations/0001_init.sql` into the Supabase SQL editor (or `supabase db push` with the Supabase CLI).

## Deploy (Railway)

Two services from this repo:

| Service | Root directory | Start command |
|---|---|---|
| api | `api` | `uv run fastapi run app/main.py --port $PORT` |
| web | `web` | `npm run start` (build: `npm run build`) |

Set the same environment variables as the `.env.example` files. Set `CORS_ORIGINS` on the api to the web service URL, and `NEXT_PUBLIC_API_URL` on web to the api URL.

## Data sources and credits

Emission factors: Environment and Climate Change Canada. Buildings: Town of Oakville Open Data. Benchmarks: Ontario Energy and Water Reporting and Benchmarking (Open Government Licence – Ontario). Basemap: OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors. Full list with links in `docs/RESEARCH.md`.

## Licence

MIT
