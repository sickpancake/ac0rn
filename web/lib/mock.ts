// In-browser stand-in for the Python API, used in demos without an API or sign-in.
// shortcut: simplified maths and illustrative factors, not the engine; set NEXT_PUBLIC_API_URL for real numbers.
import type {
  Action,
  Activity,
  ActivityInput,
  Benchmark,
  Business,
  BusinessCreate,
  BusinessType,
  Category,
  EmissionFactor,
  Footprint,
  ImportResult,
  Mode,
  Projection,
  SpendFactor,
} from "./contracts";
import { CATEGORIES, EWRB_M2, NEXT_UNIT_UP, toBaseQuantity } from "./categories";
import { HDD_SOURCE, SEASONAL, coveredShare } from "./insights";
import type { Api } from "./api";

const ECCC = "ECCC Emission Factors and Reference Values v4.0";
const ECCC_URL =
  "https://www.canada.ca/en/environment-climate-change/services/climate-change/pricing-pollution-how-it-will-work/output-based-pricing-system/federal-greenhouse-gas-offset-system/emission-factors-reference-values.html";
const DEMO = "Demo estimate (mock API)";

const f = (category: Category, subcategory: string | null, kg: number, source = DEMO, url: string | null = null): EmissionFactor => ({
  category,
  subcategory,
  unit: CATEGORIES[category].unit,
  kg_co2e_per_unit: kg,
  scope: CATEGORIES[category].scope,
  source,
  source_url: url,
  year: 2026,
});
const FACTORS: EmissionFactor[] = [
  f("electricity", null, 0.038, ECCC + " (Ontario 2025)", ECCC_URL),
  f("natural_gas", null, 1.93, ECCC, ECCC_URL),
  f("gasoline", null, 2.32, ECCC, ECCC_URL),
  f("diesel", null, 2.69, ECCC, ECCC_URL),
  f("propane", null, 1.54),
  f("refrigerant", "R-410A", 2088),
  f("refrigerant", "R-134a", 1430),
  f("refrigerant", "R-404A", 3922),
  f("refrigerant", "R-22", 1810),
  f("refrigerant", "R-32", 675),
  f("waste", "landfill", 0.58),
  f("waste", "recycling", 0.02),
  f("waste", "compost", 0.05),
  f("freight", null, 0.11),
  f("business_travel", "car", 0.17),
  f("business_travel", "air_short", 0.15),
  f("business_travel", "air_long", 0.11),
  f("business_travel", "rail", 0.04),
  f("commuting", null, 0.15),
];
const SPEND: SpendFactor[] = [
  ["food_and_beverage", "Food and beverage", 0.45],
  ["office_supplies", "Office supplies", 0.3],
  ["it_equipment", "IT equipment", 0.25],
  ["furniture", "Furniture", 0.35],
  ["construction_materials", "Construction materials", 0.5],
  ["packaging", "Packaging", 0.45],
  ["restaurant_supplies", "Restaurant supplies", 0.35],
  ["professional_services", "Professional services", 0.12],
  ["cleaning_services", "Cleaning services", 0.18],
  ["other", "Other", 0.3],
].map(([subcategory, label, kg]) => ({
  subcategory: subcategory as string,
  label: label as string,
  kg_co2e_per_cad: kg as number,
  source: DEMO,
  source_url: null,
  year: 2026,
}));

function factorFor(a: ActivityInput): { kg: number; source: string; year: number; unit: string } {
  const meta = CATEGORIES[a.category];
  if (!meta) throw new Error(`unknown category "${a.category}"`);
  if (a.unit !== meta.unit) throw new Error(`${a.category} must be in ${meta.unit} or ${NEXT_UNIT_UP[meta.unit].replace(",", "")}, got "${a.unit}"`);
  if (a.category === "purchased_goods" || a.category === "purchased_services") {
    const s = SPEND.find((x) => x.subcategory === a.subcategory) ?? SPEND.find((x) => x.subcategory.startsWith("other_"))!;
    return { kg: s.kg_co2e_per_cad, source: s.source, year: 2026, unit: "CAD" };
  }
  const rows = FACTORS.filter((x) => x.category === a.category);
  const row = rows.find((x) => x.subcategory === (a.subcategory ?? null)) ?? rows[0];
  if (meta.sub && a.subcategory && row.subcategory !== a.subcategory) throw new Error(`unknown ${meta.sub.label.toLowerCase()} "${a.subcategory}"`);
  return { kg: row.kg_co2e_per_unit, source: row.source, year: row.year ?? 2026, unit: row.unit };
}

// ---------- storage ----------
type Store = { businesses: Business[]; activities: Record<string, Activity[]> };
const KEY = "ac0rn-mock-v1";

function seed(): Store {
  const demo: Business = {
    id: "demo",
    name: "Kerr Street Bakery (sample)",
    business_type: "restaurant",
    building_id: null,
    floor_area_m2: 420,
    lng: -79.6877,
    lat: 43.4476,
    mode: "small_business",
    created_at: "2025-01-01T00:00:00Z",
  };
  const rows: ActivityInput[] = [];
  for (let m = 1; m <= 12; m++) {
    const mm = String(m).padStart(2, "0");
    const end = new Date(Date.UTC(2025, m, 0)).toISOString().slice(0, 10);
    const winter = [1, 2, 3, 11, 12].includes(m) ? 1.6 : [4, 10].includes(m) ? 1.1 : 0.7;
    const p = (category: Category, quantity: number, subcategory: string | null = null) =>
      rows.push({ period_start: `2025-${mm}-01`, period_end: end, category, quantity: Math.round(quantity), unit: CATEGORIES[category].unit, subcategory });
    p("electricity", 5200 + (m >= 6 && m <= 8 ? 1400 : 0));
    p("natural_gas", 900 * winter + 350);
    p("gasoline", 260);
    p("waste", 600, "landfill");
    p("purchased_goods", 9000, "food_and_beverage");
    p("commuting", 3800);
  }
  rows.push({ period_start: "2025-06-01", period_end: "2025-06-30", category: "refrigerant", quantity: 3, unit: "kg", subcategory: "R-404A" });
  return { businesses: [demo], activities: { demo: rows.map((r, i) => toActivity(r, "form", i)) } };
}

function readSavedStore(): Store | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    const store = raw ? JSON.parse(raw) : null;
    if (Array.isArray(store?.businesses) && store.activities && typeof store.activities === "object") {
      return store;
    }
  } catch {}
}

export function browserBuildings() {
  const store = readSavedStore();
  return store?.businesses.flatMap((business) => {
    if (!business || typeof business.id !== "string" || !/^[0-9a-f]{8}$/.test(business.id) || typeof business.name !== "string") return [];
    const activities = Object.hasOwn(store.activities, business.id) ? store.activities[business.id] : [];
    return Array.isArray(activities) ? [{ id: business.id, business, activities }] : [];
  }) ?? [];
}

function load(): Store {
  return readSavedStore() ?? seed();
}
function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

function toActivity(a: ActivityInput, source: "form" | "csv", n: number): Activity {
  const { kg } = factorFor(a);
  return { ...a, id: `${Date.now().toString(36)}-${n}`, scope: CATEGORIES[a.category].scope, kg_co2e: a.quantity * kg, source };
}

function detect(floor: number, type: BusinessType): Mode {
  return floor >= EWRB_M2 || type === "property_owner" ? "large_property" : "small_business";
}

function getBusiness(s: Store, id: string): Business {
  const b = s.businesses.find((x) => x.id === id);
  if (!b) throw new Error("Business not found.");
  return b;
}

function validate(a: ActivityInput): string | null {
  if (!CATEGORIES[a.category]) return `unknown category "${a.category}"`;
  const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (!isDate(a.period_start) || !isDate(a.period_end)) return "dates must be real YYYY-MM-DD dates";
  if (a.period_end < a.period_start) return "period_end is before period_start";
  if (!Number.isFinite(a.quantity) || a.quantity < 0) return "quantity must be a number ≥ 0";
  try {
    factorFor(a);
  } catch (e) {
    return (e as Error).message;
  }
  return null;
}

function addRows(id: string, rows: ActivityInput[], source: "form" | "csv", errors: ImportResult["errors"] = []): ImportResult {
  const s = load();
  getBusiness(s, id);
  const list = (s.activities[id] ??= []);
  let imported = 0;
  rows.forEach((r, i) => {
    const err = validate(r);
    if (err) errors.push({ row: i + 2, message: err });
    else list.push(toActivity(r, source, list.length + imported++));
  });
  save(s);
  return { imported, errors };
}

function parseCsv(text: string): { rows: ActivityInput[]; errors: ImportResult["errors"] } {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const head = lines[0].split(",").map((h) => h.trim());
  const need = ["period_start", "period_end", "category", "quantity", "unit"];
  const missing = need.filter((h) => !head.includes(h));
  if (missing.length) return { rows: [], errors: [{ row: 1, message: `header is missing ${missing.join(", ")}` }] };
  const rows: ActivityInput[] = [];
  const errors: ImportResult["errors"] = [];
  lines.slice(1).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line.split(",");
    const get = (k: string) => (cells[head.indexOf(k)] ?? "").trim();
    const row: ActivityInput = {
      period_start: get("period_start"),
      period_end: get("period_end"),
      category: get("category") as Category,
      quantity: get("quantity") === "" ? NaN : Number(get("quantity")),
      unit: get("unit"),
      subcategory: get("subcategory") || null,
      notes: get("notes") || null,
    };
    // Like the engine: the unit column also takes the next unit up (MWh, t, kL ...); rows are kept in the base unit.
    const base = CATEGORIES[row.category] ? toBaseQuantity(row.category, row.quantity, row.unit) : null;
    if (base !== null) Object.assign(row, { quantity: base, unit: CATEGORIES[row.category].unit });
    const err = validate(row);
    if (err) errors.push({ row: i + 2, message: err });
    else rows.push(row);
  });
  return { rows, errors };
}

function computeFootprint(b: Business, acts: Activity[], year: number, fullYear = false): Footprint {
  const inYear = acts.filter((a) => a.period_start.startsWith(String(year)));
  const by_scope = { "1": 0, "2": 0, "3": 0 };
  const cat = new Map<Category, number>();
  const month = new Map<string, number>();
  const used = new Map<Category, Footprint["factors_used"][number]>();
  for (const a of inYear) {
    const t = a.kg_co2e / 1000;
    cat.set(a.category, (cat.get(a.category) ?? 0) + t);
    month.set(a.period_start.slice(0, 7), (month.get(a.period_start.slice(0, 7)) ?? 0) + t);
    if (!used.has(a.category)) {
      const fac = factorFor(a);
      used.set(a.category, { category: a.category, factor: fac.kg, unit: `kg CO2e/${fac.unit}`, source: fac.source, year: fac.year });
    }
  }
  // Full-year estimate, the same rule as the engine: part-year hydro and gas are scaled up, everything else stays as entered.
  let estimate: Footprint["estimate"] = null;
  if (fullYear) {
    const entered_t = [...cat.values()].reduce((sum, t) => sum + t, 0);
    const scaled: NonNullable<Footprint["estimate"]>["scaled"] = [];
    for (const [category, t] of cat) {
      const cover = coveredShare(category, inYear.filter((a) => a.category === category), year);
      if (!cover || cover.share <= 0 || cover.share >= 0.999) continue;
      cat.set(category, t / cover.share);
      scaled.push({ category, days: cover.days, entered_t: t, t: t / cover.share });
    }
    if (scaled.length)
      estimate = { entered_t, scaled: scaled.sort((a, z) => z.t - a.t), sources: [HDD_SOURCE, ...scaled.map((r) => SEASONAL[r.category].source)] };
  }
  for (const [category, t] of cat) by_scope[String(CATEGORIES[category].scope) as "1"] += t;
  const total_t = by_scope["1"] + by_scope["2"] + by_scope["3"];
  return {
    year,
    total_t,
    by_scope,
    by_category: [...cat].map(([category, t]) => ({ category, scope: CATEGORIES[category].scope, t })).sort((a, z) => z.t - a.t),
    by_month: [...month].sort().map(([m, t]) => ({ month: m, t })),
    intensity_kg_m2: b.floor_area_m2 > 0 ? ((by_scope["1"] + by_scope["2"]) * 1000) / b.floor_area_m2 : null,
    factors_used: [...used.values()],
    estimate,
  };
}

const PRICE = { electricity: 0.14, natural_gas: 0.45, gasoline: 1.55, diesel: 1.7 } as const;
const SOE = { name: "Save on Energy Retrofit Program", url: "https://saveonenergy.ca/For-Business-and-Industry" };
const ENB = { name: "Enbridge Gas business incentives", url: "https://www.enbridgegas.com/business-industrial/incentives-conservation" };
const CGB = { name: "Canada Greener Affordable Housing / CIB retrofits", url: "https://cib-bic.ca/en/sectors/green-infrastructure/" };

function computeActions(b: Business, fp: Footprint, acts: Activity[]): Action[] {
  // Quantities follow the footprint: where a part-year bill was scaled to a full year, so are its kWh and m3.
  const scale = (c: Category) => {
    const r = fp.estimate?.scaled.find((x) => x.category === c);
    return r && r.entered_t > 0 ? r.t / r.entered_t : 1;
  };
  const qty = (c: Category) =>
    acts.filter((a) => a.category === c && a.period_start.startsWith(String(fp.year))).reduce((s, a) => s + a.quantity, 0) * scale(c);
  const t = (c: Category) => fp.by_category.find((x) => x.category === c)?.t ?? 0;
  const area = b.floor_area_m2;
  const gasHeatPumpElecKwh = qty("natural_gas") * 0.6 * 10.4 * 0.9 / 3; // m3 -> kWh heat -> COP 3
  const lib = [
    { id: "led", title: "LED lighting retrofit", scope: 2 as const, red: t("electricity") * 0.15, up: 12 * area, sav: qty("electricity") * 0.15 * PRICE.electricity, life: 12, inc: [SOE],
      description: "Swap fluorescent and halogen fixtures for LEDs with occupancy sensors. Cuts lighting load by about half.",
      first: "Count your light fixtures, then ask a lighting distributor for an LED quote with the Save on Energy instant discount applied." },
    { id: "controls", title: "Smart thermostats and heating schedules", scope: 1 as const, red: t("natural_gas") * 0.1, up: 600 + 1.5 * area, sav: qty("natural_gas") * 0.1 * PRICE.natural_gas, life: 10, inc: [ENB],
      description: "Set back heating at night and on weekends. Usually pays back in a year or two.",
      first: "Write down the hours you are open, then set the thermostat to drop back two hours after closing and on closed days." },
    { id: "envelope", title: "Air sealing and insulation", scope: 1 as const, red: t("natural_gas") * 0.15, up: 25 * area, sav: qty("natural_gas") * 0.15 * PRICE.natural_gas, life: 25, inc: [ENB],
      description: "Seal doors, windows and roof penetrations; top up roof insulation.",
      first: "On a windy day, walk the doors, windows and loading bay with the back of your hand and list every draft you feel." },
    { id: "heatpump", title: "Heat pump for space heating", scope: 1 as const, red: t("natural_gas") * 0.6 - (gasHeatPumpElecKwh * 0.038) / 1000, up: 140 * area, sav: qty("natural_gas") * 0.6 * PRICE.natural_gas - gasHeatPumpElecKwh * PRICE.electricity, life: 18, inc: [ENB, CGB],
      description: "Replace most gas heating with an air-source heat pump. Ontario's low-carbon grid makes this the biggest cut.",
      first: "Find the age and size of your furnace or rooftop unit on its nameplate, then ask two HVAC contractors for a heat pump quote." },
    { id: "refrigerant", title: "Fix refrigerant leaks", scope: 1 as const, red: t("refrigerant") * 0.7, up: 1500, sav: 400, life: 5, inc: [],
      description: "Leak-check walk-ins and rooftop units twice a year; switch to a low-GWP gas at the next replacement.",
      first: "Book a leak check with your refrigeration contractor and ask for the kilograms topped up at each visit in writing." },
    { id: "ev", title: "Switch fleet vehicles to EVs", scope: 1 as const, red: t("gasoline") * 0.85, up: qty("gasoline") * 5, sav: qty("gasoline") * 0.85 * PRICE.gasoline * 0.7, life: 10, inc: [{ name: "iZEV federal rebate", url: "https://tc.canada.ca/en/road-transportation/innovative-technologies/zero-emission-vehicles" }],
      description: "Replace gas vans with electric ones at the next renewal. Charge overnight at off-peak rates.",
      first: "List each vehicle's yearly kilometres and renewal date, and price an electric model for the first one due." },
    { id: "waste", title: "Organics and recycling diversion", scope: 3 as const, red: t("waste") * 0.45, up: 800, sav: 600, life: 5, inc: [],
      description: "Add a green bin stream and cardboard baling. Oakville businesses can use private haulers for organics.",
      first: "Ask your waste hauler what an organics bin and cardboard pickup would add to, or take off, your monthly invoice." },
    { id: "commute", title: "Transit and cycling commute perks", scope: 3 as const, red: t("commuting") * 0.2, up: 2500, sav: 0, life: 5, inc: [{ name: "Smart Commute Halton", url: "https://smartcommute.ca/halton/" }],
      description: "Subsidise Oakville Transit / GO passes and add secure bike parking.",
      first: "Ask your staff how they get to work now and what would get them onto transit or a bike." },
    { id: "procure", title: "Low-carbon purchasing policy", scope: 3 as const, red: t("purchased_goods") * 0.08, up: 1000, sav: 0, life: 5, inc: [],
      description: "Ask your top 5 suppliers for lower-carbon options and local sourcing.",
      first: "Pull last year's five biggest supplier invoices and ask each one what lower-carbon option they offer." },
  ];
  return lib
    .filter((a) => a.red > 0.01)
    .map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      scope: a.scope,
      reduction_t_per_year: a.red,
      upfront_cost_cad: Math.round(a.up),
      annual_savings_cad: Math.round(a.sav),
      cost_per_tonne_cad: Math.round((a.up / a.life - a.sav) / a.red),
      payback_years: a.sav > 0 ? Math.round((a.up / a.sav) * 10) / 10 : null,
      incentives: a.inc,
      first_step: a.first,
    }))
    .sort((a, z) => a.cost_per_tonne_cad - z.cost_per_tonne_cad);
}

const MEDIAN: Record<BusinessType, number> = {
  office: 28, retail: 35, restaurant: 140, grocery: 110, warehouse: 18, manufacturing: 60,
  multifamily_residential: 30, hotel: 45, property_owner: 30, other: 35,
};
function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return Math.sign(x) * y;
}

const latestYear = (acts: Activity[]) => Math.max(2025, ...acts.map((a) => Number(a.period_start.slice(0, 4))));
const delay = <T,>(v: () => T) => new Promise<T>((res, rej) => setTimeout(() => { try { res(v()); } catch (e) { rej(e); } }, 120));

export const mockApi: Api = {
  health: () => delay(() => ({ ok: true, demo: true })),
  detect: (floor, type) => delay(() => ({ mode: detect(floor, type) })),
  factors: () => delay(() => [...FACTORS, ...SPEND]),
  benchmarks: () =>
    delay(() =>
      Object.entries(MEDIAN).map(([property_type, median]) => ({
        property_type, n: 0, p10: median * 0.45, p25: median * 0.67, median, p75: median * 1.5, p90: median * 2.2, unit: "kg_m2" as const, source: DEMO, year: 2026,
      })),
    ),
  businesses: () => delay(() => load().businesses),
  createBusiness: (body: BusinessCreate) =>
    delay(() => {
      if (!body.name.trim()) throw new Error("Name is required.");
      if (!(body.floor_area_m2 > 0)) throw new Error("Floor area must be more than 0.");
      const s = load();
      const b: Business = { ...body, id: crypto.randomUUID().slice(0, 8), mode: detect(body.floor_area_m2, body.business_type), created_at: new Date().toISOString() };
      s.businesses.push(b);
      save(s);
      return b;
    }),
  business: (id) => delay(() => getBusiness(load(), id)),
  deleteBusiness: (id) =>
    delay(() => {
      const s = load();
      getBusiness(s, id);
      s.businesses = s.businesses.filter((x) => x.id !== id);
      delete s.activities[id];
      // Like the API: with no buildings left, the sample comes back on the next load.
      if (s.businesses.length) save(s);
      else localStorage.removeItem(KEY);
      return { deleted: true };
    }),
  addActivities: (id, rows) => delay(() => addRows(id, rows, "form")),
  uploadCsv: async (id, file) => {
    const { rows, errors } = parseCsv(await file.text());
    return delay(() => addRows(id, rows, "csv", errors));
  },
  activities: (id) =>
    delay(() => {
      const s = load();
      getBusiness(s, id);
      return s.activities[id] ?? [];
    }),
  footprint: (id, year, fullYear) =>
    delay(() => {
      const s = load();
      return computeFootprint(getBusiness(s, id), s.activities[id] ?? [], year, fullYear);
    }),
  actions: (id, year, fullYear) =>
    delay(() => {
      const s = load();
      const b = getBusiness(s, id);
      const acts = s.activities[id] ?? [];
      return computeActions(b, computeFootprint(b, acts, year ?? latestYear(acts), fullYear), acts);
    }),
  benchmark: (id, year, fullYear) =>
    delay((): Benchmark => {
      const s = load();
      const b = getBusiness(s, id);
      const acts = s.activities[id] ?? [];
      const fp = computeFootprint(b, acts, year ?? latestYear(acts), fullYear);
      const mine = fp.intensity_kg_m2 ?? 0;
      const med = MEDIAN[b.business_type];
      const z = Math.log(Math.max(mine, 0.01) / med) / 0.6;
      return { property_type: b.business_type, intensity_kg_m2: mine, peer_median_kg_m2: med, percentile: Math.round(50 * (1 + erf(z / Math.SQRT2))), peer_count: 120, source: DEMO };
    }),
  projection: (id, year, fullYear) =>
    delay((): Projection => {
      const s = load();
      const b = getBusiness(s, id);
      const acts = s.activities[id] ?? [];
      const fp = computeFootprint(b, acts, year ?? latestYear(acts), fullYear);
      const cut = computeActions(b, fp, acts)
        .filter((a) => a.payback_years !== null && a.payback_years <= 10)
        .reduce((sum, a) => sum + a.reduction_t_per_year, 0);
      const years = Array.from({ length: 26 }, (_, i) => 2025 + i);
      const base = fp.total_t;
      return {
        years,
        baseline_t: years.map(() => base),
        with_actions_t: years.map((y) => base - cut * Math.min(1, Math.max(0, (y - 2025) / 5))),
        target_t: years.map((y) => (y <= 2030 ? base * (1 - (0.4 * (y - 2025)) / 5) : base * 0.6 * (1 - (y - 2030) / 20))),
        target_label: "Canada: −40% by 2030, net zero by 2050",
      };
    }),
};
