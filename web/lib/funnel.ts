// The onboarding funnel's rules, kept free of React and of value imports so `node --test lib/funnel.test.mjs` can run them.
import type { Activity, Business, SelectedBuilding } from "./contracts";

/** The four steps, in order. The URL carries the step (?step=) so Back, refresh and a pasted link all land in the right place. */
export const STEPS = [
  { id: "building", label: "Find your building" },
  { id: "business", label: "About your business" },
  { id: "bill", label: "First bill" },
  { id: "done", label: "Your number" },
] as const;
export type StepId = (typeof STEPS)[number]["id"];

const needsBusiness = (step: StepId) => step === "bill" || step === "done";

/** Which step a URL may show. The last two act on a building that already exists, so without its id we start over. */
export function resolveStep(step: string | null | undefined, businessId: string | null | undefined): StepId {
  const known = STEPS.find((s) => s.id === step)?.id ?? "building";
  return needsBusiness(known) && !businessId ? "building" : known;
}

export function stepHref(step: StepId, businessId?: string | null): string {
  if (step === "building") return "/onboarding";
  const q = new URLSearchParams({ step });
  if (needsBusiness(step) && businessId) q.set("b", businessId);
  return `/onboarding?${q}`;
}

// shortcut: the API gives every new account businesses named "… (demo)" (api/app/seed.py) and the in-browser mock one
// named "… (sample)". The contract has no flag for them, so match the label; add `is_demo` to Business if the names change.
export const isSample = (b: Pick<Business, "name">) => /\((demo|sample)\)\s*$/i.test(b.name);

export type NextStep =
  | { kind: "add_building"; href: string }
  | { kind: "add_bill"; business: Business; href: string }
  | { kind: "ready" };

/** Where a signed-in account still is in the funnel: no building of its own, a building with no bills, or done. */
export function nextStep(rows: { b: Business; acts: Activity[] }[]): NextStep {
  const own = rows.filter((r) => !isSample(r.b));
  if (!own.length) return { kind: "add_building", href: stepHref("building") };
  const unfinished = own.filter((r) => !r.acts.length).sort((x, y) => y.b.created_at.localeCompare(x.b.created_at))[0];
  if (unfinished) return { kind: "add_bill", business: unfinished.b, href: stepHref("bill", unfinished.b.id) };
  return { kind: "ready" };
}

/** A typed floor area as a number, or null when it isn't a positive number. */
export function parseArea(text: string): number | null {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

/** Whole floor area of a picked building: footprint × floors, with town data that says 0 floors read as one. */
export const buildingArea = (b: Pick<SelectedBuilding, "area_m2" | "floors">) => Math.round(b.area_m2 * Math.max(1, b.floors));

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** First and last day of the month before `today`: the bill most people have to hand. */
export function lastMonth(today = new Date()): [start: string, end: string] {
  return [iso(new Date(today.getFullYear(), today.getMonth() - 1, 1)), iso(new Date(today.getFullYear(), today.getMonth(), 0))];
}

// ---------- draft: what was picked and typed before the building exists, so a refresh or Back doesn't lose it ----------
export type Draft = { building: SelectedBuilding | null; name: string; area: string; type: string };
export const EMPTY_DRAFT: Draft = { building: null, name: "", area: "", type: "office" };
const DRAFT_KEY = "ac0rn-onboarding-v1";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function asBuilding(v: unknown): SelectedBuilding | null {
  if (!v || typeof v !== "object") return null;
  const b = v as Record<string, unknown>;
  const nums = ["area_m2", "floors", "co2_t", "lng", "lat"].every((k) => typeof b[k] === "number" && Number.isFinite(b[k]));
  return nums && typeof b.id === "string" && typeof b.use === "string" ? (v as SelectedBuilding) : null;
}

/** The saved draft, or an empty one when nothing (or something unreadable) is stored. */
export function loadDraft(store: Store): Draft {
  try {
    const d = JSON.parse(store.getItem(DRAFT_KEY) ?? "null") as Partial<Draft> | null;
    if (!d || typeof d !== "object") return EMPTY_DRAFT;
    return {
      building: asBuilding(d.building),
      name: typeof d.name === "string" ? d.name : "",
      area: typeof d.area === "string" ? d.area : "",
      type: typeof d.type === "string" ? d.type : EMPTY_DRAFT.type,
    };
  } catch {
    return EMPTY_DRAFT;
  }
}

export function saveDraft(store: Store, draft: Draft) {
  try {
    store.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {} // private browsing or a full quota: the funnel still works, it just won't survive a refresh
}

export function clearDraft(store: Store) {
  try {
    store.removeItem(DRAFT_KEY);
  } catch {}
}
