"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Map as LibreMap, NavigationControl, setWorkerUrl } from "maplibre-gl";
import type { MapOptions } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import styles from "./map.module.css";

type ViewOptions = Omit<MapOptions, "container">;

type MapViewportProps = {
  label: string;
  options?: ViewOptions;
  error?: string;
  onMount?: (map: LibreMap) => void | (() => void);
  className?: string;
  children?: ReactNode;
};

export default function MapViewport({ label, options, error, onMount, className, children }: MapViewportProps) {
  const container = useRef<HTMLDivElement>(null);
  const [styleState, setStyleState] = useState<{ options: ViewOptions; loaded: boolean }>();
  const mount = useEffectEvent((map: LibreMap) => onMount?.(map));

  useEffect(() => {
    if (!options || !container.current) return;
    let active = true;
    let map: LibreMap | undefined;
    let unmount: void | (() => void);

    try {
      // Next's bundler needs a URL for the MapLibre worker asset.
      setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
      map = new LibreMap({
        pitch: 45,
        renderWorldCopies: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        canvasContextAttributes: { antialias: false },
        fadeDuration: 0,
        ...options,
        container: container.current,
      });
      map.addControl(new NavigationControl({ showCompass: false }), "top-left");
      map.once("style.load", () => setStyleState({ options, loaded: true }));
      map.on("error", () => {
        if (!map?.getStyle()) setStyleState({ options, loaded: false });
      });
      unmount = mount(map);
    } catch {
      map?.remove();
      map = undefined;
      queueMicrotask(() => {
        if (active) setStyleState({ options, loaded: false });
      });
    }

    return () => {
      active = false;
      unmount?.();
      map?.remove();
    };
  }, [options]);

  const loading = !styleState || styleState.options !== options;
  const status = error ?? (loading ? "Loading map…" : styleState.loaded ? "" : "The map could not load.");

  return (
    <section className={className ? `${styles.viewport} ${className}` : styles.viewport} aria-label={label}>
      <div ref={container} className={styles.canvas} />
      {status && <p className={styles.status} role="status">{status}</p>}
      {children}
    </section>
  );
}
