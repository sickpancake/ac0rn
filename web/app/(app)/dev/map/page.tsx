"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { CarbonMapProps, SelectedBuilding } from "@/lib/contracts";

const CarbonMap = dynamic(() => import("@/components/map/CarbonMap"), { ssr: false });

export default function MapDemo() {
  const [selected, setSelected] = useState<SelectedBuilding | null>(null);
  const [overrides, setOverrides] = useState<CarbonMapProps["overrides"]>();
  const [flyTo, setFlyTo] = useState<CarbonMapProps["flyTo"]>();
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ACORN_MAP_DEMO !== "1") {
    return null;
  }
  return (
    <main className="h-dvh">
      <CarbonMap selectedId={selected?.id} onSelect={setSelected} overrides={overrides} flyTo={flyTo} />
      {selected && (
        <aside className="absolute left-3 top-24 space-y-2 rounded bg-white px-3 py-2 text-sm text-slate-800">
          <p>Building {selected.id}</p>
          <button type="button" className="block underline" onClick={() => {
            setOverrides(overrides?.[selected.id] ? undefined : { [selected.id]: { co2_t: 100 } });
          }}>
            {overrides?.[selected.id] ? "Clear reported value" : "Report 100 t CO₂e/yr"}
          </button>
          <button type="button" className="block underline" onClick={() => setFlyTo({ lng: selected.lng, lat: selected.lat, zoom: 17 })}>
            Zoom to building
          </button>
        </aside>
      )}
    </main>
  );
}
