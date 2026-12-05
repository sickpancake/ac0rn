"use client";
import { Map } from "@/components/app/map";
import { api } from "@/lib/api";
import type { Action, Activity, Benchmark, Business, CarbonMapProps, Footprint } from "@/lib/contracts";
import { useLoad } from "@/lib/use-load";

export type Entry = { b: Business; acts: Activity[]; fp: Footprint | null; actions: Action[]; bench: Benchmark | null };

const ok = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null);
const yearOf = (a: Activity) => Number(a.period_start.slice(0, 4));

/** Every building the signed-in user owns, with activities and the year list. */
export function useBuildings() {
  return useLoad(async () => {
    const list = await api.businesses();
    const rows = await Promise.all(list.map(async (b) => ({ b, acts: await api.activities(b.id).catch(() => [] as Activity[]) })));
    const years = [...new Set(rows.flatMap((r) => r.acts.map(yearOf)))].sort((x, y) => y - x);
    return { rows, years };
  }, "buildings");
}

/** Footprint, actions and benchmark per building for one year. One failing building never hides the rest. */
export function usePortfolio(rows: { b: Business; acts: Activity[] }[] | undefined, year: number) {
  return useLoad(
    () =>
      Promise.all(
        (rows ?? []).map(async ({ b, acts }): Promise<Entry> => {
          if (!acts.some((a) => yearOf(a) === year)) return { b, acts, fp: null, actions: [], bench: null };
          // Full-year numbers, like each building's own page: one bill is scaled to twelve months so totals and actions
          // mean something. `fp.by_month` stays as entered, and `fp.estimate` says what was scaled.
          const [fp, actions, bench] = await Promise.allSettled([api.footprint(b.id, year, true), api.actions(b.id, year, true), api.benchmark(b.id, year, true)]);
          return { b, acts, fp: ok(fp), actions: ok(actions) ?? [], bench: ok(bench) };
        }),
      ),
    `${rows ? rows.map((r) => r.b.id).join() : "-"}/${year}`,
  );
}

/** The town map with every one of your buildings showing its real number. */
export function PortfolioMap({ entries, selectedId, flyTo, ...rest }: CarbonMapProps & { entries: Entry[] }) {
  const overrides = Object.fromEntries(entries.filter((e) => e.b.building_id && e.fp).map((e) => [e.b.building_id!, { co2_t: e.fp!.total_t }]));
  const first = entries.find((e) => e.b.lng != null && e.b.lat != null)?.b;
  return (
    <Map
      {...rest}
      overrides={overrides}
      selectedId={selectedId ?? first?.building_id ?? null}
      flyTo={flyTo ?? (first ? { lng: first.lng!, lat: first.lat!, zoom: 14 } : null)}
    />
  );
}
