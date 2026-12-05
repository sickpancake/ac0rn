// Mirrors docs/CONTRACTS.md. Change both together.
export type Mode = "small_business" | "large_property";
export type BusinessType =
  | "office" | "retail" | "restaurant" | "grocery" | "warehouse" | "manufacturing"
  | "multifamily_residential" | "hotel" | "property_owner" | "other";
export type Category =
  | "electricity" | "natural_gas" | "gasoline" | "diesel" | "propane" | "refrigerant"
  | "waste" | "freight" | "business_travel" | "commuting" | "purchased_goods" | "purchased_services";
export type Scope = 1 | 2 | 3;

export type BusinessCreate = {
  name: string;
  business_type: BusinessType;
  building_id: string | null;
  floor_area_m2: number;
  lng: number | null;
  lat: number | null;
};
export type Business = BusinessCreate & { id: string; mode: Mode; created_at: string };

export type ActivityInput = {
  period_start: string;
  period_end: string;
  category: Category;
  quantity: number;
  unit: string;
  subcategory?: string | null;
  notes?: string | null;
};
export type Activity = ActivityInput & { id: string; scope: Scope; kg_co2e: number; source: "form" | "csv" };
export type BrowserBuilding = {
  id: string;
  business: BusinessCreate;
  activities: (ActivityInput & { source: Activity["source"] })[];
};
export type ImportResult = { imported: number; errors: { row: number; message: string }[] };

export type Footprint = {
  year: number;
  total_t: number;
  by_scope: { "1": number; "2": number; "3": number };
  by_category: { category: Category; scope: Scope; t: number }[];
  by_month: { month: string; t: number }[];
  intensity_kg_m2: number | null;
  factors_used: { category: Category; factor: number; unit: string; source: string; year: number }[];
  /** Set only when a full-year estimate scaled something. `entered_t` is the total before scaling; `days` = days of the year with a bill. */
  estimate?: { entered_t: number; scaled: { category: Category; days: number; entered_t: number; t: number }[]; sources: string[] } | null;
};

export type Action = {
  id: string;
  title: string;
  description: string;
  scope: Scope;
  reduction_t_per_year: number;
  upfront_cost_cad: number;
  annual_savings_cad: number;
  cost_per_tonne_cad: number;
  payback_years: number | null;
  incentives: { name: string; url: string }[];
  /** One concrete thing to do this week. */
  first_step?: string | null;
};

export type Benchmark = {
  property_type: string;
  intensity_kg_m2: number;
  peer_median_kg_m2: number;
  percentile: number;
  peer_count: number;
  source: string;
};

export type Projection = {
  years: number[];
  baseline_t: number[];
  with_actions_t: number[];
  target_t: number[];
  target_label: string;
};

export type SelectedBuilding = {
  id: string;
  area_m2: number;
  floors: number;
  use: string;
  co2_t: number;
  lng: number;
  lat: number;
};
export type CarbonMapProps = {
  selectedId?: string | null;
  onSelect?: (b: SelectedBuilding) => void;
  overrides?: Record<string, { co2_t: number }>;
  flyTo?: { lng: number; lat: number; zoom?: number } | null;
  className?: string;
};

// GET /api/factors returns rows of both engine data files.
export type EmissionFactor = {
  category: Category;
  subcategory: string | null;
  unit: string;
  kg_co2e_per_unit: number;
  scope: Scope;
  source: string;
  source_url: string | null;
  year: number | null;
};
export type SpendFactor = {
  subcategory: string;
  label: string;
  kg_co2e_per_cad: number;
  source: string;
  source_url: string | null;
  year: number | null;
};
export type FactorRow = EmissionFactor | SpendFactor;
export type BenchmarkRow = {
  property_type: string;
  n: number;
  p10: number | null;
  p25: number | null;
  median: number;
  p75: number | null;
  p90: number | null;
  unit: "kg_m2";
  source: string;
  year: number | null;
};
