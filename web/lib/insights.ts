// The dashboard's sums: top cuts, what-if switches, plain comparisons and the mock's full-year scaling.
// Kept free of React and of value imports so `node --test lib/insights.test.mjs` can run them.
import type { Action, Projection } from "./contracts";

// ---------- top cuts and what-if ----------
/** The engine's rule for its "with actions" line: an action counts when it pays for itself within ten years. */
export const PAYBACK_LIMIT_YEARS = 10;
export const paysBack = (a: Pick<Action, "payback_years">) => a.payback_years != null && a.payback_years <= PAYBACK_LIMIT_YEARS;

/** The cuts worth leading with: the biggest ones that pay back within ten years, then the cheapest per tonne of the rest. */
export function topCuts(actions: Action[], n = 3): Action[] {
  const paying = actions.filter(paysBack).sort((a, z) => z.reduction_t_per_year - a.reduction_t_per_year);
  const rest = actions.filter((a) => !paysBack(a)).sort((a, z) => a.cost_per_tonne_cad - z.cost_per_tonne_cad);
  return [...paying, ...rest].slice(0, n);
}

/** What the API's own projection line assumes is switched on. */
export const defaultSelection = (actions: Action[]): string[] => actions.filter(paysBack).map((a) => a.id);

export type WhatIf = {
  with_actions_t: number[];
  /** Tonnes cut a year once everything picked is in place (never more than the footprint itself). */
  cut_t: number;
  /** Share of today's footprint that cut removes, 0 to 100. */
  cut_pct: number;
  savings_cad: number;
  upfront_cad: number;
  /** Emissions in 2030 with the picked actions, and the target for that year; null when the projection has no 2030. */
  t_2030: number | null;
  target_2030: number | null;
};

/**
 * Redraw the projection's "with actions" line for a hand-picked set of actions.
 * The API decides how a cut arrives over time (the engine applies it from the second year on, the demo mock phases it
 * in over five), so we keep its shape and only change the size: with the default selection this returns the API's line.
 */
export function whatIf(p: Projection, actions: Action[], selected: Iterable<string>): WhatIf {
  const on = new Set(selected);
  const picked = actions.filter((a) => on.has(a.id));
  const base = p.baseline_t[0] ?? 0;
  const cut = Math.min(base, picked.reduce((s, a) => s + a.reduction_t_per_year, 0));
  const apiCut = Math.max(0, ...p.baseline_t.map((b, i) => b - p.with_actions_t[i]));
  const shape = p.baseline_t.map((b, i) => (apiCut > 1e-9 ? Math.max(0, b - p.with_actions_t[i]) / apiCut : i === 0 ? 0 : 1));
  const line = p.baseline_t.map((b, i) => Math.max(0, b - cut * shape[i]));
  const i2030 = p.years.indexOf(2030);
  return {
    with_actions_t: line,
    cut_t: cut,
    cut_pct: base > 0 ? (cut / base) * 100 : 0,
    savings_cad: picked.reduce((s, a) => s + a.annual_savings_cad, 0),
    upfront_cad: picked.reduce((s, a) => s + a.upfront_cost_cad, 0),
    t_2030: i2030 < 0 ? null : line[i2030],
    target_2030: i2030 < 0 ? null : p.target_t[i2030],
  };
}

// ---------- which year to open on, and readable chart axes ----------
/**
 * The year a dashboard should open on: the one with the most bills, newest first on a tie. Opening on the newest year
 * hid a full year of data behind a single bill dated this year.
 */
export function bestYear(periodStarts: string[], fallback: number): number {
  const count = new Map<number, number>();
  for (const d of periodStarts) {
    const y = Number(d.slice(0, 4));
    if (Number.isFinite(y)) count.set(y, (count.get(y) ?? 0) + 1);
  }
  return [...count].sort((a, z) => z[1] - a[1] || z[0] - a[0])[0]?.[0] ?? fallback;
}

/** Axis labels with enough decimals to tell the ticks apart: 0.01, 0.02 for small values, 500, 1,000 for big ones. */
export function axisDigits(max: number): number {
  if (!(max > 0)) return 0;
  return max >= 20 ? 0 : max >= 2 ? 1 : max >= 0.2 ? 2 : 3;
}

// ---------- plain comparisons ----------
/** One passenger car for a year: 2,000 L of gasoline at 2.3 kg CO2 a litre. */
export const CAR_T_PER_YEAR = 4.6;
export const CAR_SOURCE = "Natural Resources Canada, AutoSmart: a vehicle that burns 2,000 L of gasoline a year releases about 4,600 kg of CO₂";
export const CAR_SOURCE_URL =
  "https://www.nrcan.gc.ca/sites/www.nrcan.gc.ca/files/oee/pdf/transportation/fuel-efficient-technologies/autosmart_factsheet_6_e.pdf";
export const carsEquivalent = (tonnes: number) => tonnes / CAR_T_PER_YEAR;

/** "as much as 10 cars", "as much as half a car", "less than a tenth of a car": finish it with "on the road for a year". */
export function carsPhrase(tonnes: number): string {
  const cars = carsEquivalent(tonnes);
  if (cars < 0.1) return "less than a tenth of a car";
  if (cars < 0.75) return cars < 0.35 ? "as much as a quarter of a car" : "as much as half a car";
  if (cars < 10) {
    const r = Math.round(cars * 2) / 2;
    return `as much as ${r} car${r === 1 ? "" : "s"}`;
  }
  return `as much as ${Math.round(cars).toLocaleString("en-CA")} cars`;
}

export type TownComparison = { ratio: number; phrase: string };
/** How a building's own fuel-and-electricity number sits against the town's estimate for it. */
export function compareToTown(actual_t: number, town_t: number): TownComparison | null {
  if (!(town_t > 0) || !(actual_t >= 0)) return null;
  const ratio = actual_t / town_t;
  const pct = Math.round(Math.abs(ratio - 1) * 100);
  const phrase =
    pct < 10 ? "about the same as" : ratio >= 2 ? `${(Math.round(ratio * 10) / 10).toLocaleString("en-CA")} times` : `${pct}% ${ratio > 1 ? "above" : "below"}`;
  return { ratio, phrase };
}

// ---------- full-year scaling, mirrored from api/app/engine/data/seasonality.json for the in-browser mock ----------
/** Degree days below 18 °C by month, Toronto Pearson, ECCC Canadian Climate Normals 1991-2020 (climate ID 6158731). */
export const HDD = [711.1, 625.0, 538.3, 328.8, 154.7, 30.3, 3.8, 7.2, 71.1, 252.4, 422.0, 606.6];
export const HDD_SOURCE =
  "ECCC Canadian Climate Normals 1991-2020, Toronto Pearson (Airport), climate ID 6158731, degree days below 18 C (3,751.3 a year)";
/** Share of each metered utility that follows heating degree days; the rest is spread evenly over the year. */
export const SEASONAL: Record<string, { heating_share: number; source: string }> = {
  electricity: { heating_share: 0, source: "ac0rn assumption: electricity use is spread evenly over the year (unverified; ignores summer cooling)" },
  natural_gas: {
    heating_share: 0.7,
    source:
      "ac0rn assumption: 70% of gas is space heating and follows heating degree days, 30% is steady (water heating, cooking); the same share the heat pump action uses (unverified)",
  },
};

const HDD_YEAR = HDD.reduce((s, v) => s + v, 0);
const DAY = 86_400_000;
const utc = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));

/**
 * Share of a category's normal year that the given bill periods cover (0 to 1), counting each day once and only days
 * inside `year`; `days` is how many days that is. Null for categories we don't scale (anything but hydro and gas).
 */
export function coveredShare(category: string, periods: { period_start: string; period_end: string }[], year: number): { share: number; days: number } | null {
  const profile = SEASONAL[category];
  if (!profile) return null;
  const first = Date.UTC(year, 0, 1);
  const last = Date.UTC(year, 11, 31);
  const daysInYear = (last - first) / DAY + 1;
  const seen = new Set<number>();
  for (const p of periods) {
    for (let t = Math.max(utc(p.period_start), first); t <= Math.min(utc(p.period_end), last); t += DAY) seen.add(t);
  }
  let share = 0;
  for (const t of seen) {
    const d = new Date(t);
    const daysInMonth = new Date(Date.UTC(year, d.getUTCMonth() + 1, 0)).getUTCDate();
    share += (1 - profile.heating_share) / daysInYear + (profile.heating_share * HDD[d.getUTCMonth()]) / HDD_YEAR / daysInMonth;
  }
  return { share, days: seen.size };
}
