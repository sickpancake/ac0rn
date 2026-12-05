import type { BusinessType, Category, Mode, Scope } from "./contracts";

// UI metadata for the contract's activity categories (docs/CONTRACTS.md).
export const CATEGORIES: Record<
  Category,
  { label: string; scope: Scope; unit: string; hint: string; sub?: { label: string; options: [string, string][] } }
> = {
  electricity: { label: "Electricity", scope: 2, unit: "kWh", hint: "From your hydro bill (Oakville Hydro / Elexicon)" },
  natural_gas: { label: "Natural gas", scope: 1, unit: "m3", hint: "From your Enbridge bill" },
  gasoline: { label: "Gasoline", scope: 1, unit: "L", hint: "Company vehicles and equipment" },
  diesel: { label: "Diesel", scope: 1, unit: "L", hint: "Trucks, generators" },
  propane: { label: "Propane", scope: 1, unit: "L", hint: "Forklifts, heaters, BBQ" },
  refrigerant: {
    label: "Refrigerant top-up",
    scope: 1,
    unit: "kg",
    hint: "Kilograms added during service (= leaked)",
    sub: { label: "Gas", options: [["R-410A", "R-410A"], ["R-134a", "R-134a"], ["R-404A", "R-404A"], ["R-22", "R-22"], ["R-32", "R-32"], ["R-407C", "R-407C"], ["R-507A", "R-507A"], ["R-744", "R-744 (CO₂)"]] },
  },
  waste: {
    label: "Waste",
    scope: 3,
    unit: "kg",
    hint: "Weight from your hauler invoice",
    sub: { label: "Stream", options: [["landfill", "Landfill"], ["recycling", "Recycling"], ["compost", "Compost / organics"]] },
  },
  freight: { label: "Freight", scope: 3, unit: "tkm", hint: "Tonnes shipped × kilometres" },
  business_travel: {
    label: "Business travel",
    scope: 3,
    unit: "km",
    hint: "Distance travelled",
    sub: { label: "Mode", options: [["car", "Car"], ["air_short", "Flight under 1,000 km"], ["air_long", "Flight over 1,000 km"], ["rail", "Rail"]] },
  },
  commuting: { label: "Staff commuting", scope: 3, unit: "km", hint: "Total staff-km for the period" },
  purchased_goods: {
    label: "Purchased goods",
    scope: 3,
    unit: "CAD",
    hint: "Spend before tax",
    sub: {
      label: "Spend category",
      options: [
        ["food_and_beverage", "Food and beverage"],
        ["office_supplies", "Office supplies"],
        ["it_equipment", "IT equipment"],
        ["furniture", "Furniture"],
        ["construction_materials", "Construction materials"],
        ["packaging", "Packaging"],
        ["restaurant_supplies", "Restaurant supplies"],
        ["other", "Other"],
      ],
    },
  },
  purchased_services: {
    label: "Purchased services",
    scope: 3,
    unit: "CAD",
    hint: "Spend before tax",
    sub: {
      label: "Spend category",
      options: [
        ["professional_services", "Professional services"],
        ["cleaning_services", "Cleaning services"],
        ["other", "Other"],
      ],
    },
  },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

// Bills are stored in each category's base unit. Businesses with bigger bills can type in the next unit up,
// which is always 1,000 of the base unit; the amount is converted before it is saved.
export const UNIT_STEP = 1000;
export const NEXT_UNIT_UP: Record<string, string> = {
  kWh: "MWh",
  m3: "1,000 m3",
  L: "kL",
  kg: "t",
  tkm: "1,000 tkm",
  km: "1,000 km",
  CAD: "1,000 CAD",
};
const unitKey = (unit: string) => unit.toLowerCase().replace("³", "3").replace(/[\s,]/g, "");

/** The units a category can be entered in: its base unit, then the next unit up. */
export function unitChoices(category: Category): [string, string] {
  const base = CATEGORIES[category].unit;
  return [base, NEXT_UNIT_UP[base]];
}

/** A typed amount in the category's base unit, or null when the unit is not one the category takes. */
export function toBaseQuantity(category: Category, quantity: number, unit: string): number | null {
  const [base, up] = unitChoices(category);
  if (unitKey(unit) === unitKey(base)) return quantity;
  // toPrecision trims float noise: 1.1 * 1000 is 1100.0000000000002.
  if (unitKey(unit) === unitKey(up)) return Number((quantity * UNIT_STEP).toPrecision(15));
  return null;
}

export const BUSINESS_TYPES: Record<BusinessType, string> = {
  office: "Office",
  retail: "Retail store",
  restaurant: "Restaurant or café",
  grocery: "Grocery",
  warehouse: "Warehouse",
  manufacturing: "Manufacturing",
  multifamily_residential: "Multifamily residential",
  hotel: "Hotel",
  property_owner: "Property owner / manager",
  other: "Other",
};

export const EWRB_M2 = 4645.15; // 50,000 sq ft, O. Reg. 506/18
export const M2_TO_SQFT = 10.7639;

/** The one-line reason for a mode, mirroring the contract's detect_mode rule. */
export function modeReason(mode: Mode, floorM2: number, type: BusinessType): string {
  if (mode === "small_business") return `Under 50,000 sq ft, so we lead with tonnes, dollars and quick wins.`;
  if (type === "property_owner") return "Property owners report for the whole building, so you get the large-property view.";
  return `${fmt(floorM2 * M2_TO_SQFT)} sq ft is over Ontario's 50,000 sq ft reporting threshold (O. Reg. 506/18).`;
}

export const MODE_LABEL: Record<Mode, string> = { small_business: "Small business", large_property: "Large property" };
export const SCOPE_LABEL: Record<Scope, string> = { 1: "Scope 1: fuel on site", 2: "Scope 2: electricity", 3: "Scope 3: supply chain" };
export const SCOPE_COLOR: Record<Scope, string> = { 1: "var(--chart-1)", 2: "var(--chart-2)", 3: "var(--chart-3)" };

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString("en-CA", { maximumFractionDigits: digits, minimumFractionDigits: digits });
/** An amount as typed, with up to three decimals (fmt rounds to whole numbers). */
export const fmtQty = (n: number) => n.toLocaleString("en-CA", { maximumFractionDigits: 3 });
export const fmtT = (t: number) => fmt(t, t < 10 ? 2 : t < 100 ? 1 : 0);
export const fmtCad = (n: number) =>
  n.toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
