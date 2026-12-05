"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { CarbonMapProps, SelectedBuilding } from "@/lib/contracts";

const OakvilleMap = dynamic(() => import("@/components/map/OakvilleMap"), { ssr: false });

export default function MapDemo() {
  const [selected, setSelected] = useState<SelectedBuilding | null>(null);
  const [overrides, setOverrides] = useState<CarbonMapProps["overrides"]>();
  const [flyTo, setFlyTo] = useState<CarbonMapProps["flyTo"]>();
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ACORN_MAP_DEMO !== "1") {
    return null;
  }
  return (
    <main className="flex-1 bg-[#0a0a0a] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        <h1 className="mb-4 font-sans text-3xl tracking-tight sm:text-4xl">Oakville carbon map</h1>
        <div className="h-[clamp(26rem,72dvh,50rem)] overflow-hidden rounded-2xl border border-white/20">
          <OakvilleMap selectedId={selected?.id} onSelect={setSelected} overrides={overrides} flyTo={flyTo} />
        </div>
        {selected && (
          <aside className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <p role="status" className="text-white/75">Building {selected.id}</p>
            <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => {
              setOverrides(overrides?.[selected.id] ? undefined : { [selected.id]: { co2_t: 100 } });
            }}>
              {overrides?.[selected.id] ? "Clear reported value" : "Report 100 t CO₂e/yr"}
            </button>
            <button type="button" className="min-h-11 underline underline-offset-4"
              onClick={() => setFlyTo({ lng: selected.lng, lat: selected.lat, zoom: 17 })}>
              Zoom to building
            </button>
          </aside>
        )}
      </div>
    </main>
  );
}
