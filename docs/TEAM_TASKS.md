# Team tasks

Pick ONE task, put your name next to it in the team chat, and do it start to finish. Each task says exactly what to click or what to paste into your AI agent (Claude Code, Codex, Cursor, etc.).

## Rules for everyone (read once)

1. **Never push to `main`.** Your AI agent makes a branch and opens a pull request (PR). Someone else merges it.
2. **Never paste passwords or secret keys** into chat, code, GitHub or your AI agent. Paste them only into **Vercel → Project → Settings → Environment Variables**.
3. Before starting a code task, get the latest code:
   ```bash
   git clone https://github.com/sickpancake/ac0rn.git   # first time only
   cd ac0rn && git checkout main && git pull
   ```
4. Stuck for more than 15 minutes? Post a screenshot in the team chat. Don't silently keep trying.

Status right now: everything is merged into `main`: API, maths, database (Supabase tables made and loaded), map data, web screens and the 3D map. Deploying (Task 1) can start now.

---

## Task 1: Put the app online on Vercel

**Time:** about 45 minutes. **No coding.**

1. In Vercel, choose **Add New → Project** and import the GitHub repo `sickpancake/ac0rn`. Name the project `ac0rn-api`. This repo will have two Vercel projects, both on the production branch `main`. Their `vercel.json` files already set the function region to Portland (`pdx1`), near our database in Oregon.
2. Set **Root Directory** to `api` and **Framework Preset** to **FastAPI**.
3. In **Environment Variables**, add the values below for **Production**. On the API project, keep **Enable access to System Environment Variables** checked in **Settings → Environment Variables**.

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | In Supabase, go to **Connect → Connection String → Transaction pooler** (port 6543). Ask the Supabase owner to copy the URI, replace `[YOUR-PASSWORD]` with the database password, and paste it directly into Vercel. |
   | `CLERK_JWKS_URL` | from Task 2 |
   | `CLERK_ISSUER` | from Task 2 |

   Click **Deploy** and save the API URL, for example `https://ac0rn-api.vercel.app`. Use URLs without a trailing slash.
4. In Vercel, choose **Add New → Project** and import `sickpancake/ac0rn` again. Name this project `ac0rn-web`. Set **Root Directory** to `web` and **Framework Preset** to **Next.js**.
5. Add these values to **Environment Variables** for **Production**.

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | the API URL from step 3 |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://watbrwwqxnfxmmhfzkdj.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API Keys → **Publishable key** (`sb_publishable_...`) |
   | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | from Task 2 |
   | `CLERK_SECRET_KEY` | from Task 2 (secret — the Clerk owner pastes it here) |

   Click **Deploy** and save the web URL, for example `https://ac0rn-web.vercel.app`.
6. On `ac0rn-api`, go to **Settings → Environment Variables**, set `CORS_ORIGINS` to the web URL, and redeploy the API from **Deployments**. Open `<api URL>/health` and check that it shows `{"ok":true,"demo":false}`.
7. Open the web URL, sign in, and check that the dashboard shows numbers. Post both URLs in the team chat.

If a deploy fails, open the failed deployment and look at **Build Logs**. Share the error in the team chat with any passwords or keys removed.

---

## Task 2: Clerk login keys — DONE except one copy-paste

The Clerk app `ac0rn` exists. Add these three public values to the matching Vercel projects.

| Vercel project | Variable | Value |
|---|---|---|
| `ac0rn-web` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `pk_test_ZGVlcC1jaXZldC0xNjE4LmNsZXJrLmFjY291bnRzLmRldiQ` |
| `ac0rn-api` | `CLERK_JWKS_URL` | `https://deep-civet-1618.clerk.accounts.dev/.well-known/jwks.json` |
| `ac0rn-api` | `CLERK_ISSUER` | `https://deep-civet-1618.clerk.accounts.dev` |

The Clerk owner opens dashboard.clerk.com → ac0rn → **Configure → API Keys**, copies the **Secret key** (`sk_test_...`), and pastes it directly into **Vercel → ac0rn-web → Settings → Environment Variables** as `CLERK_SECRET_KEY`.

**Done when:** Task 1's step 7 works with a fresh sign-up.

---

## Task 3: Pitch deck + 3-minute demo script — the best talker

**Time:** about 2 hours. **No coding.** This is worth points across the whole rubric.

Paste this into your AI (Claude, ChatGPT):

> I'm pitching a hackathon project. Theme: city sustainability. Judging: Completeness 20, Innovation 15, Theme 15, Impact 10, Practical viability 10, Pitch 10, Complexity 10, Workshops 10. Build me a 7-slide deck outline and a word-for-word 3-minute script with a live demo in the middle.
>
> Project: **ac0rn**, an open-source tool for Oakville, Ontario businesses and property owners. You enter utility bills, fuel and purchases (or upload a CSV). It calculates Scope 1, 2 and 3 emissions using Canadian government emission factors, shows your building on a 2.5D map of all ~71,000 Oakville buildings coloured by estimated CO2, compares you with similar Ontario buildings, and ranks actions by dollars per tonne of CO2 saved. It detects whether you're a small business or a large property (50,000+ sq ft, which Ontario already makes report energy use every July 1).
>
> Facts we can cite:
> - Oakville declared a climate emergency on 24 June 2019. Canada's target: 40–45% below 2005 by 2030, net zero by 2050.
> - Our map estimates Oakville's buildings at about 0.57 million tonnes CO2e a year. Oakville's own energy plan put buildings at about 0.69 Mt (2016). We're 17% lower, mostly because factory process emissions aren't modelled. Say this honestly if asked.
> - Ontario's grid got dirtier: 73 g CO2e/kWh in 2024 (Environment and Climate Change Canada), up about 25% from 2023, as gas plants run more.
> - Peer comparison uses 6,346 real Ontario buildings from the province's 2024 energy-reporting data.
> - Example: a Kerr Street café (180 m²) emits about 46 tonnes a year, two-thirds from its supply chain. Its 3 cheapest actions save about $1,100 a year, and LED lighting pays for itself.
> - Emission factors come from the Government of Canada (ECCC v4.0), with UK government factors where Canada publishes none. Every number on screen shows its source.
>
> Structure: problem (Oakville's buildings) → why small businesses can't act (no data, no time) → live demo (pick building on map → enter or upload bills → dashboard → ranked actions) → how it works (one slide, simple diagram) → impact if 10% of Oakville businesses use it → it's open-source, MIT licence, runs on free data → ask. Give me 3 likely judge questions with short answers.

Then:
1. Make the slides in Google Slides or Canva. Use screenshots from the live site (Task 1) or PR #4 on GitHub.
2. Practise the script out loud **with a timer** three times. Cut until it is under 3 minutes.
3. **Done when:** the deck is shared in the team chat and you've done one timed run in front of a teammate.

---

## Task 4: Tester — anyone

**Time:** 1 hour, after Task 1 is done. **No coding.**

Open the live web URL on your laptop **and** your phone, and try each line. For every problem, open a GitHub issue: github.com/sickpancake/ac0rn/issues → **New issue**. Title it in the form "Onboarding: Next button does nothing". Include a screenshot, what you clicked, what you expected and what happened.

- [ ] Landing page loads in under 5 seconds and the map shows.
- [ ] Sign up with a new email. You land somewhere sensible.
- [ ] Onboarding: search or zoom to your own street in Oakville, click a building, and the floor area fills in.
- [ ] Choose "Restaurant" → the mode says small business. Try a floor area of 6,000 m² → it says large property.
- [ ] Data page: add one electricity bill (e.g. 3,000 kWh). The dashboard total goes up.
- [ ] Download the CSV template, add 3 rows in Google Sheets, export as CSV and upload it. Rows are imported.
- [ ] Upload a CSV with a typo in a number. It shows which row is wrong, and the other rows still import.
- [ ] Dashboard: every chart has numbers, and nothing says NaN, undefined or error.
- [ ] Map: zoom in until the buildings are 3D, then click a building. Try the 3D/2D button.
- [ ] Methodology page lists factors with sources.
- [ ] Sign out, then sign in again: your business is still there.

**Done when:** every box is ticked or has an issue link next to it. Post the list in the team chat.

---

## Task 5: Workshops (10 points) — whoever attends them

**Time:** 30 minutes per workshop.

1. After each workshop, add a row to `docs/WORKSHOPS.md`: workshop name, who went, the one idea you'll use.
2. Paste this into your AI coding agent, inside the `ac0rn` folder:

   > Read README.md, docs/CONTRACTS.md and docs/WORKSHOPS.md. We attended the workshop "<NAME>", where we learned "<ONE SENTENCE>". Suggest the smallest change to this project that clearly uses that idea and that a judge could see in a 3-minute demo. Wait for me to pick one. Then make a new branch `workshop/<short-name>`, implement it following docs/CONTRACTS.md, run the checks (`cd api && uv run pytest` and/or `cd web && npm run lint && npm run build`), update the WORKSHOPS.md row with where it shows up, and open a pull request. Never push to main.

3. **Done when:** the PR is open and the WORKSHOPS.md row says where a judge can see it.

---

## Task 6: Put the demo businesses on the map — someone with an AI coding agent

**Time:** 45 minutes. Small code change.

Paste into your AI coding agent, inside the `ac0rn` folder:

> Read docs/CONTRACTS.md and api/app/seed.py. The 3 demo businesses created in demo mode (Kerr Street Café, Lakeshore Road Office, Speers Road Residences) have `building_id` = null, so the map can't highlight them. Find a real building for each in `web/public/data/oakville.pmtiles` (layer `buildings`, property `id`). Use `data/` tooling or `uv run --with pmtiles --with mapbox-vector-tile` in a scratch script, near: Kerr St & Rebecca St (café, small), Lakeshore Rd E & Navy St (office), Speers Rd & Kerr St (large multi-unit residential, footprint big enough for about 9,000 m² total). Set `building_id`, `lng` and `lat` in the seed and make `floor_area_m2` consistent with that building's area_m2 × floors. Keep the seed's other numbers. Add a test that all 3 seeded businesses have a building_id. Run `cd api && uv run ruff check . && uv run pytest`. Make branch `demo/building-ids` and open a PR. Never push to main.

**Done when:** the PR is open with green checks.
