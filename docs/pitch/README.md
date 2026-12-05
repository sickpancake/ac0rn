# ac0rn: Oakville hackathon pitch

Seven slides, a live product demo, and a 3:00 presentation slot. The script targets **2:50**, including clicks, leaving 10 seconds for delays. [Editable deck](ac0rn-pitch.pptx) · [Issue #9](https://github.com/sickpancake/ac0rn/issues/9)

## Slide 1 · A carbon plan for Oakville businesses (0:00–0:17)

**On screen:** ac0rn. Find your building, measure its footprint, and decide what to change first.

**Say:** “Imagine you run a café on Kerr Street. You have an electricity bill and a stack of supplier invoices. Which change would cut the most carbon for what you can afford? We built ac0rn to help Oakville businesses answer that.”

## Slide 2 · Small businesses already have the raw data (0:17–0:40)

**On screen:** About 0.57 Mt CO₂e/year from ac0rn’s building model. Bills and invoices are the starting point for a business’s own estimate.

**Say:** “Oakville declared a climate emergency in 2019. Our model estimates that the town’s buildings produce about half a million tonnes of carbon dioxide equivalent a year. An owner can’t act on a town-wide number, and most small teams don’t have time to turn bills into a carbon inventory. Those bills are where ac0rn starts.”

## Slide 3 · Live demo: from an Oakville building to an action (0:40–1:28)

**On screen:** Four stops: building map, bill or CSV, emissions dashboard, ranked actions. Use the screenshots in the deck if the live app stalls.

**Say:** “I’ll start on the Oakville map and pick a building. ac0rn suggests a floor area, which I can edit. On the data page, I can enter a utility bill or upload a CSV. I’ve loaded sample data for a Kerr Street café so we can jump straight to the result. The dashboard estimates forty-six tonnes for the year and shows what comes from on-site fuel, purchased electricity and the supply chain. Here’s the next decision: the action list ranks options by cost per tonne avoided. This LED upgrade is estimated to save money over time, even though it has an upfront cost.”

**Click cues (silent):** At 0:40, switch to preloaded Onboarding and click a footprint. At about 0:52, switch to the demo café’s Data page and point out **Upload CSV**. At about 1:04, switch to its dashboard, show the annual scope split, then jump to the LED row in **Ranked actions**. Do not imply the selected map footprint and the preloaded café are the same record.

## Slide 4 · Where the numbers come from (1:28–1:52)

**On screen:** Bills and purchases → published emission factors → scope totals → peer benchmark and cost per tonne.

**Say:** “The math is traceable. We multiply each activity, like kilowatt-hours, by a published emission factor. We use Canadian government factors where available and label other sources. The map gives an estimate based on building data. Your dashboard uses the entries you provide. We also compare emissions intensity against relevant Ontario reporting data.”

## Slide 5 · What 10% adoption could look like (1:52–2:13)

**On screen:** For every 1,000 eligible businesses, 10% adoption × 1 tonne reduced per participant per year = 100 tonnes CO₂e per year. Illustrative only.

**Say:** “Here’s what a pilot could test. For every thousand eligible businesses, if a hundred use ac0rn and each cuts one tonne a year, that’s a hundred tonnes avoided annually. That’s a scenario, not a forecast. We’d check the result against follow-up bills and record which actions actually happened.”

## Slide 6 · A free starting point for two kinds of users (2:13–2:32)

**On screen:** Small businesses: see tonnes and annual savings. Large properties: compare intensity and see Ontario reporting guidance. MIT licence and public datasets.

**Say:** “We built two views. A small business sees tonnes and savings first. A large property sees emissions per square metre and Ontario reporting guidance. The code is MIT-licensed, and the core datasets are public, so another community could adapt it with local building data and factors.”

## Slide 7 · Help us run a pilot on Kerr Street (2:32–2:50)

**On screen:** Introduce us to three Oakville businesses. We’ll help each pick one action and check the change in their bills.

**Say:** “Our ask is an introduction to three Oakville businesses willing to try it. We’ll help each owner establish a baseline, pick one change, and check what happens on their bills. If that saves them time and gives them a decision they trust, we’ll know what to build next. Thank you.”

## Judge Q&A

1. **Why is your town estimate lower than Oakville’s?** ac0rn estimates about 0.57 Mt CO₂e/year. The Town’s 2016 building figure is about 0.69 Mt, so our estimate is roughly 17% lower. The model does not capture all industrial activity, including factory process emissions, and periods and methods differ. We don’t treat this as a measured reduction or an official inventory.
2. **How reliable are the benchmarks and recommendations?** The benchmark starts from 6,346 records in Ontario’s 2024 large-building reporting dataset. Those records are mainly useful for larger properties, not a representative sample of cafés. Map values and spend-based supply-chain figures are estimates, and savings and payback depend on the actual building, rates and installation costs. The café data is synthetic.
3. **Could another city use this, and does it file Ontario reports?** The MIT-licensed code can be reused with local building data, emission factors and suitable peer data. ac0rn gives eligible Ontario properties reporting guidance. It does not file reports or determine legal eligibility. The provincial EWRB guidance covers qualifying buildings of 50,000 sq ft or more and gives a July 1 deadline.

## Rehearsal and fallback

- Preload Onboarding, the café’s Data page, and the café dashboard in that order. Use the deployed team link if available. Confirm the map loads, select a footprint successfully, and find the LED action before presenting. Use the same café year shown in the deck (2025).
- Bring downloaded slides and the [PR #4 screenshots](https://github.com/sickpancake/ac0rn/pull/4). If the app stalls, stay on slide 3 and narrate across the three screenshots from left to right. Say “This is a screenshot from our demo data.” Skip reloading or signing in on stage.
- Time three runs out loud, including tab switches. Aim to start the live demo by 0:40, leave the app by 1:28, and finish by 2:50. Do one practice run with a teammate, then share the deck in the team chat.
- Workshop points: check [the workshop log](../WORKSHOPS.md). Mention and show a workshop contribution only if the team has recorded what it used and where it appears.

## Evidence and notes

- [Town climate declaration](https://www.oakville.ca/home-environment/environment/climate-action-plans-reports/) and [ac0rn’s map methods and 2016 comparison](../../data/README.md). The map is a model covering about 71,000 building footprints.
- [Canadian emissions factors](https://www.canada.ca/en/environment-climate-change/services/climate-change/pricing-pollution-how-it-will-work/output-based-pricing-system/federal-greenhouse-gas-offset-system/emission-factors-reference-values.html) and [the factor registry](../../api/app/engine/data/factors.json). The app uses non-Canadian fallback sources for some categories, including UK government and US EPA factors. The pitch leaves out the year-over-year grid claim because the team’s research notes and factor registry label the factors differently.
- [Ontario large-building dataset](https://data.ontario.ca/dataset/energy-and-water-usage-of-large-buildings-in-ontario) and [ac0rn’s benchmark groups](../../api/app/engine/data/benchmarks.json).
- [Ontario reporting threshold and timing](https://www.ontario.ca/document/guide-energy-and-water-reporting) and [Canada’s 2030 and 2050 targets](https://www.canada.ca/en/services/environment/weather/climatechange/climate-plan/net-zero-emissions-2050.html).
- [Demo café inputs](../../api/app/seed.py), [demo screenshots](../../web/docs/screenshots/), and [MIT licence](../../LICENSE). The impact scenario uses an example base of 1,000, not an estimate of the number of eligible Oakville businesses.
