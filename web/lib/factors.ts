import { createClient } from "@supabase/supabase-js";
import { api } from "./api";
import type { FactorRow } from "./contracts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Emission factors: straight from Supabase (anon, read-only table) when configured, else from the API. */
export async function loadFactors(): Promise<{ rows: FactorRow[]; from: "Supabase" | "API" }> {
  if (url && anon) {
    const { data, error } = await createClient(url, anon).from("emission_factors").select("*").order("scope").order("category");
    if (error) throw new Error(`Supabase: ${error.message}`);
    return { rows: data as FactorRow[], from: "Supabase" };
  }
  return { rows: await api.factors(), from: "API" };
}
