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

## Deploy on Vercel

Import `sickpancake/ac0rn` from GitHub into Vercel twice. Use `main` as the production branch for both projects.

| Project | Root Directory | Framework Preset |
|---|---|---|
| `ac0rn-api` | `api` | FastAPI |
| `ac0rn-web` | `web` | Next.js |

Each project's `vercel.json` sets the function region to Portland (`pdx1`), near the database in Oregon. Add production values under **Vercel → Project → Settings → Environment Variables**. Paste passwords and secret keys only into that dashboard. Use URLs without a trailing slash.

1. On `ac0rn-api`, enable access to System Environment Variables and add `DATABASE_URL`, `CLERK_JWKS_URL`, and `CLERK_ISSUER`. Get `DATABASE_URL` from **Supabase → Connect → Connection String → Transaction pooler** (port 6543) and replace `[YOUR-PASSWORD]` with the database password. Deploy the API and copy its URL.
2. On `ac0rn-web`, set `NEXT_PUBLIC_API_URL` to the API URL. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, and `CLERK_SECRET_KEY`. Deploy the web app and copy its URL.
3. On `ac0rn-api`, set `CORS_ORIGINS` to the web URL and redeploy the API. Open `<api URL>/health` and check that it shows `{"ok":true,"demo":false}`.

See [Team tasks](docs/TEAM_TASKS.md#task-1-put-the-app-online-on-vercel) for the full setup steps.

## Data sources and credits

Emission factors: Environment and Climate Change Canada. Buildings: Town of Oakville Open Data. Benchmarks: Ontario Energy and Water Reporting and Benchmarking (Open Government Licence – Ontario). Basemap: OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors. Full list with links in `docs/RESEARCH.md`.

## Licence

MIT
