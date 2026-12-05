"use client";
import dynamic from "next/dynamic";

// The 2.5D map reads window on import, so it never renders on the server.
export const Map = dynamic(() => import("@/components/map/OakvilleMap"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" aria-label="Loading map" />,
});
