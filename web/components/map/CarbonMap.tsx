"use client";

// Placeholder owned by feat/web-map. Keep the props in sync with docs/CONTRACTS.md.
import type { CarbonMapProps } from "@/lib/contracts";

export default function CarbonMap({ className }: CarbonMapProps) {
  return <div className={className} aria-label="Oakville carbon map (coming soon)" />;
}
