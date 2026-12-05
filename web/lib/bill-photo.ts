import type { Category } from "./contracts";

/** What could be read off a bill. Every field is a guess for the person to check, so any of them may be missing. */
export type BillReading = { category?: Category; quantity?: number; unit?: string; start?: string; end?: string };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y: number, m: number, d: number) => {
  const ok = y > 1999 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
  return ok ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
};

/** Dates in the text, in reading order: 2025-01-31, Jan 31, 2025 and 31 January 2025. */
function dates(text: string): { at: number; date: string }[] {
  const found: { at: number; date: string }[] = [];
  const add = (at: number, date: string | null) => date && found.push({ at, date });
  const name = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
  for (const m of text.matchAll(/\b(20\d\d)[-/](\d{1,2})[-/](\d{1,2})\b/g)) add(m.index, iso(+m[1], +m[2], +m[3]));
  for (const m of text.matchAll(new RegExp(`\\b${name}\\s+(\\d{1,2}),?\\s+(20\\d\\d)\\b`, "gi"))) add(m.index, iso(+m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, +m[2]));
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})\\s+${name},?\\s+(20\\d\\d)\\b`, "gi"))) add(m.index, iso(+m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, +m[1]));
  return found.sort((a, z) => a.at - z.at);
}

/** The largest amount written straight before one of the units, e.g. "4,200 kWh". Rates such as "7.4 ¢/kWh" don't match. */
function amount(text: string, units: string): number | undefined {
  const all = [...text.matchAll(new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:${units})(?![a-z0-9/])`, "gi"))]
    .filter((m) => !/[$¢/]\s*$/.test(text.slice(0, m.index)))
    .map((m) => Number(m[1].replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);
  return all.length ? Math.max(...all) : undefined;
}

/**
 * Pick the bill type, the amount used and the billing period out of text read from a photo of a hydro or gas bill.
 * Rough by design (the photo reader is in beta): the form is filled in for the person to check, never saved for them.
 */
export function readBillText(raw: string): BillReading {
  const text = raw.replace(/m\s?[³3]/gi, "m3").replace(/k\s?w\s?h/gi, "kWh");
  const out: BillReading = {};
  const kwh = amount(text, "kWh");
  const m3 = amount(text, "m3|cubic met(?:re|er)s?");
  const gasWords = (text.match(/enbridge|natural gas|\bgas\b/gi) ?? []).length;
  const hydroWords = (text.match(/hydro|electric|elexicon/gi) ?? []).length;
  if (m3 != null && (kwh == null || gasWords > hydroWords)) Object.assign(out, { category: "natural_gas", quantity: m3, unit: "m3" });
  else if (kwh != null) Object.assign(out, { category: "electricity", quantity: kwh, unit: "kWh" });
  else if (gasWords > hydroWords) out.category = "natural_gas";
  else if (hydroWords > 0) out.category = "electricity";

  // The billing period: the first two dates written as "A to B" (or with a dash), at most 12 characters apart.
  const all = dates(text);
  for (let i = 0; i + 1 < all.length; i++) {
    const between = text.slice(all[i].at, all[i + 1].at);
    if (/(\bto\b|-|–|—)\s*$/i.test(between) && between.length < 40 && all[i].date <= all[i + 1].date) {
      out.start = all[i].date;
      out.end = all[i + 1].date;
      break;
    }
  }
  return out;
}
