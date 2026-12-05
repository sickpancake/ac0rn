// Run with: node --test lib/insights.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { axisDigits, bestYear, carsPhrase, compareToTown, coveredShare, defaultSelection, topCuts, whatIf } from "./insights.ts";

const action = (id, reduction_t_per_year, payback_years, cost_per_tonne_cad, annual_savings_cad = 100, upfront_cost_cad = 1000) => ({
  id, reduction_t_per_year, payback_years, cost_per_tonne_cad, annual_savings_cad, upfront_cost_cad,
});
const near = (actual, expected, eps = 1e-9) => assert.ok(Math.abs(actual - expected) < eps, `${actual} is not ${expected}`);

const ACTIONS = [
  action("led", 0.4, 3, -900, 700, 2000),
  action("thermostat", 2, 1.5, -150, 500, 800),
  action("heat_pump", 12, 25, 180, 900, 60000),
  action("sealing", 3, 9, -20, 600, 5000),
  action("purchasing", 1, null, 40, 0, 1000),
];

test("top cuts lead with the biggest ones that pay back, then the cheapest of the rest", () => {
  assert.deepEqual(topCuts(ACTIONS).map((a) => a.id), ["sealing", "thermostat", "led"]);
  assert.deepEqual(topCuts(ACTIONS, 5).map((a) => a.id), ["sealing", "thermostat", "led", "purchasing", "heat_pump"]);
  assert.deepEqual(topCuts([]), []);
});

test("the default switches are the actions the API's own line counts", () => {
  assert.deepEqual(defaultSelection(ACTIONS), ["led", "thermostat", "sealing"]);
});

// The engine's shape: nothing in the first year, the whole cut from then on.
const engine = (base, cut) => ({
  years: [2025, 2026, 2030, 2050],
  baseline_t: [base, base, base, base],
  with_actions_t: [base, base - cut, base - cut, base - cut],
  target_t: [base, base * 0.92, base * 0.6, 0],
  target_label: "target",
});

test("what-if with the default switches redraws exactly the API's line", () => {
  const p = engine(20, 5.4);
  const w = whatIf(p, ACTIONS, defaultSelection(ACTIONS));
  w.with_actions_t.forEach((t, i) => near(t, p.with_actions_t[i]));
  near(w.cut_t, 5.4);
  near(w.cut_pct, 27);
  assert.equal(w.savings_cad, 1800);
  assert.equal(w.upfront_cad, 7800);
  near(w.t_2030, 14.6);
  near(w.target_2030, 12);
});

test("switching an action on or off moves the line, the savings and the cost", () => {
  const p = engine(20, 5.4);
  const more = whatIf(p, ACTIONS, ["led", "thermostat", "sealing", "heat_pump"]);
  near(more.with_actions_t[0], 20);
  near(more.t_2030, 2.6);
  assert.equal(more.savings_cad, 2700);
  assert.equal(more.upfront_cad, 67800);

  const none = whatIf(p, ACTIONS, []);
  assert.deepEqual(none.with_actions_t, p.baseline_t);
  assert.equal(none.cut_t, 0);
  assert.equal(none.savings_cad, 0);
});

test("a cut can never be bigger than the footprint", () => {
  const w = whatIf(engine(10, 5.4), ACTIONS, ACTIONS.map((a) => a.id));
  assert.equal(w.cut_t, 10);
  assert.equal(w.cut_pct, 100);
  assert.deepEqual(w.with_actions_t, [10, 0, 0, 0]);
});

test("what-if keeps a phased-in shape, and still works when the API's own line is flat", () => {
  const phased = { years: [2025, 2027, 2030, 2050], baseline_t: [20, 20, 20, 20], with_actions_t: [20, 18, 15, 15], target_t: [20, 17, 12, 0], target_label: "" };
  near(whatIf(phased, ACTIONS, ["thermostat"]).with_actions_t[1], 20 - 2 * 0.4);
  near(whatIf(phased, ACTIONS, ["thermostat"]).t_2030, 18);

  const flat = engine(20, 0);
  assert.deepEqual(whatIf(flat, ACTIONS, ["sealing"]).with_actions_t, [20, 17, 17, 17]);
  const no2030 = { ...flat, years: [2025, 2026, 2040, 2050] };
  assert.equal(whatIf(no2030, ACTIONS, ["sealing"]).t_2030, null);
});

test("a dashboard opens on the year with the most bills, not just the newest", () => {
  const year2025 = Array.from({ length: 114 }, (_, i) => `2025-${String((i % 12) + 1).padStart(2, "0")}-01`);
  assert.equal(bestYear([...year2025, "2026-11-01"], 2020), 2025);
  assert.equal(bestYear(["2025-01-01", "2026-01-01"], 2020), 2026); // a tie goes to the newest
  assert.equal(bestYear(["2026-11-01"], 2020), 2026);
  assert.equal(bestYear([], 2020), 2020);
});

test("axis labels keep enough decimals to tell small ticks apart", () => {
  assert.equal(axisDigits(0.04), 3);
  assert.equal(axisDigits(0.5), 2);
  assert.equal(axisDigits(8), 1);
  assert.equal(axisDigits(150), 0);
  assert.equal(axisDigits(0), 0);
});

test("tonnes read as cars on the road for a year", () => {
  assert.equal(carsPhrase(46), "as much as 10 cars");
  assert.equal(carsPhrase(4.6), "as much as 1 car");
  assert.equal(carsPhrase(7), "as much as 1.5 cars");
  assert.equal(carsPhrase(2.3), "as much as half a car");
  assert.equal(carsPhrase(1.2), "as much as a quarter of a car");
  assert.equal(carsPhrase(0.2), "less than a tenth of a car");
  assert.equal(carsPhrase(5520), "as much as 1,200 cars");
});

test("a building is compared with the town's estimate for it", () => {
  assert.equal(compareToTown(12, 10).phrase, "20% above");
  assert.equal(compareToTown(6, 10).phrase, "40% below");
  assert.equal(compareToTown(10.4, 10).phrase, "about the same as");
  assert.equal(compareToTown(31, 10).phrase, "3.1 times");
  assert.equal(compareToTown(5, 0), null);
  assert.equal(compareToTown(5, NaN), null);
});

// The same numbers api/tests/test_engine.py checks, so the mock and the engine scale a bill the same way.
test("one January bill covers 31 days of hydro and a winter-heavy slice of gas", () => {
  const jan = [{ period_start: "2025-01-01", period_end: "2025-01-31" }];
  const hydro = coveredShare("electricity", jan, 2025);
  assert.equal(hydro.days, 31);
  near(hydro.share, 31 / 365);
  near(coveredShare("natural_gas", jan, 2025).share, (0.3 * 31) / 365 + (0.7 * 711.1) / 3751.3);
  near(coveredShare("natural_gas", [{ period_start: "2025-07-01", period_end: "2025-07-31" }], 2025).share, (0.3 * 31) / 365 + (0.7 * 3.8) / 3751.3);
});

test("a whole year is the whole share, overlapping bills count once, other years and categories are left out", () => {
  near(coveredShare("natural_gas", [{ period_start: "2025-01-01", period_end: "2025-12-31" }], 2025).share, 1);
  near(coveredShare("electricity", [{ period_start: "2024-01-01", period_end: "2024-12-31" }], 2024).share, 1); // leap year
  const overlap = coveredShare("electricity", [
    { period_start: "2025-01-01", period_end: "2025-01-31" },
    { period_start: "2025-01-16", period_end: "2025-02-15" },
    { period_start: "2024-12-17", period_end: "2025-01-15" },
  ], 2025);
  assert.equal(overlap.days, 46);
  near(overlap.share, 46 / 365);
  assert.equal(coveredShare("refrigerant", [{ period_start: "2025-06-01", period_end: "2025-06-30" }], 2025), null);
  assert.equal(coveredShare("electricity", [], 2025).days, 0);
});
