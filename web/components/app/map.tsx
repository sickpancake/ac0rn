"use client";
import dynamic from "next/dynamic";
import styles from "@/components/map/map.module.css";

// The 2.5D map reads window on import, so it never renders on the server.
export const Map = dynamic(() => import("@/components/map/CarbonMap"), {
  ssr: false,
  loading: () => <div className={styles.viewport}><p className={styles.status} role="status">Loading map…</p></div>,
});
