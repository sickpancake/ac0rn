"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin, X } from "lucide-react";
import { ErrorState } from "@/components/app/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { fmt, fmtT } from "@/lib/categories";
import type { SelectedBuilding } from "@/lib/contracts";
import { bestYear } from "@/lib/insights";
import { cn } from "@/lib/utils";
import { PortfolioMap, useBuildings, usePortfolio } from "../portfolio";

export default function MapPage() {
  const base = useBuildings();
  if (base.error) return <div className="p-6"><ErrorState error={base.error} onRetry={base.reload} title="Couldn't load your buildings" /></div>;
  if (!base.data) return <Skeleton className="m-6 h-[70vh]" />;
  return <Loaded rows={base.data.rows} year={bestYear(base.data.rows.flatMap((r) => r.acts.map((a) => a.period_start)), new Date().getFullYear() - 1)} />;
}

function Loaded({ rows, year }: { rows: NonNullable<ReturnType<typeof useBuildings>["data"]>["rows"]; year: number }) {
  const p = usePortfolio(rows, year);
  const entries = p.data ?? rows.map((r) => ({ ...r, fp: null, actions: [], bench: null }));
  const [focus, setFocus] = useState<string | null>(null);
  const [picked, setPicked] = useState<SelectedBuilding | null>(null);
  const target = entries.find((e) => e.b.id === focus)?.b;
  const mine = picked && entries.find((e) => e.b.building_id === picked.id);

  return (
    <main className="flex h-full min-h-[calc(100dvh-7rem)] flex-col lg:flex-row">
      <div className="relative min-h-[60vh] flex-1">
        <PortfolioMap
          entries={entries}
          className="absolute inset-0 size-full"
          selectedId={picked?.id ?? target?.building_id}
          onSelect={setPicked}
          flyTo={target?.lng != null && target.lat != null ? { lng: target.lng, lat: target.lat, zoom: 16 } : undefined}
        />
        <h1 className="sr-only">Oakville carbon map</h1>
        {picked && (
          <div className="glass absolute right-3 bottom-10 left-3 z-10 rounded-xl p-4 text-sm shadow-lg sm:left-auto sm:w-72">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">{mine ? mine.b.name : "Selected building"}</p>
              <button
                type="button"
                aria-label="Close building details"
                onClick={() => setPicked(null)}
                className="-m-1 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
            <p className="mt-1 tabular text-2xl font-semibold">{fmtT(picked.co2_t)} <span className="text-sm font-normal text-muted-foreground">t CO₂e / yr</span></p>
            <p className="mt-1 text-xs text-muted-foreground">
              {fmt(picked.area_m2)} m² footprint, {picked.floors} floor{picked.floors === 1 ? "" : "s"}, {picked.use.replaceAll("_", " ")}.
              {mine ? ` Your ${year} number.` : " Town estimate."}
            </p>
            {mine && (
              <Link href={`/b/${mine.b.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2">
                Open building <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        )}
      </div>
      <aside aria-label="Your buildings" className="border-t bg-sidebar lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <div className="p-4">
          <h2 className="font-sans text-sm font-medium tracking-normal">Your buildings</h2>
          <p className="text-xs text-muted-foreground">Pick one to fly there. Click any building on the map for its estimate.</p>
        </div>
        <ul className="flex flex-col gap-1 px-2 pb-4">
          {entries.map((e) => (
            <li key={e.b.id}>
              <button
                type="button"
                disabled={e.b.lng == null}
                onClick={() => { setFocus(e.b.id); setPicked(null); }}
                className={cn("flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", focus === e.b.id && "bg-muted")}
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-ember" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.b.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {e.fp ? `${fmtT(e.fp.total_t)} t in ${year}` : p.data ? "no data yet" : "…"}
                    {e.b.lng == null && ", not on the map"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </main>
  );
}
