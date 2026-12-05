"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { addProtocol, LngLatBounds, Map as LibreMap, NavigationControl, Popup, setWorkerUrl } from "maplibre-gl";
import type { MapGeoJSONFeature, MapMouseEvent, StyleSpecification } from "maplibre-gl";
import { Protocol } from "pmtiles";
import "maplibre-gl/dist/maplibre-gl.css";
import type { CarbonMapProps, SelectedBuilding } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import {
  BASEMAP, BUILDING_SCALE, BUILDING_ZOOM, BUILDINGS, carbonStyle, COLORS,
  EXTRUSIONS, FOOTPRINTS, GRID, GRID_SCALE, loadArchive, PITCH,
} from "./map-style";
import { monitorFrameRate, softwareRenderer } from "./performance";

const CENTER: [number, number] = [-79.687, 43.4675];
const MAX_PITCH = 60;
const BASE_FALLBACK: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#f1efe8" } }],
};
let protocol: Protocol | undefined;

const format = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 1 });

function buildingDetails(map: LibreMap, feature: MapGeoJSONFeature, event: MapMouseEvent): SelectedBuilding | undefined {
  if (typeof feature.id !== "string") return;
  const { geometry, properties } = feature;
  const bounds = new LngLatBounds();
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] :
    geometry.type === "MultiPolygon" ? geometry.coordinates : [];
  for (const polygon of polygons) {
    for (const [lng, lat] of polygon[0]) bounds.extend([lng, lat]);
  }
  const { lng, lat } = bounds.isEmpty() ? event.lngLat : bounds.getCenter();
  const state = map.getFeatureState({ source: BUILDINGS, sourceLayer: "buildings", id: feature.id });
  return {
    id: feature.id,
    area_m2: properties.area_m2,
    floors: properties.floors,
    use: properties.use,
    co2_t: state?.co2_t ?? properties.co2_t,
    lng,
    lat,
  };
}

export default function CarbonMap({ selectedId, onSelect, overrides, flyTo, className }: CarbonMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const debugText = useRef<HTMLPreElement>(null);
  const instance = useRef<LibreMap | null>(null);
  const is3D = useRef(true);
  const manualMode = useRef(false);
  const [mode, setMode] = useState<"3D" | "2D">("3D");
  const [ready, setReady] = useState(0);
  const [sample, setSample] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [error, setError] = useState("");
  const [debug, setDebug] = useState(false);
  const previousState = useRef<{ ready: number; selectedId: CarbonMapProps["selectedId"]; overrides: CarbonMapProps["overrides"] }>({
    ready: 0, selectedId: null, overrides: undefined,
  });
  const select = useEffectEvent((building: SelectedBuilding) => onSelect?.(building));

  const updateMode = (map: LibreMap, enabled: boolean) => {
    is3D.current = enabled;
    setMode(enabled ? "3D" : "2D");
    if (map.getLayer(EXTRUSIONS)) {
      map.setLayoutProperty(EXTRUSIONS, "visibility", enabled ? "visible" : "none");
      map.setLayoutProperty(FOOTPRINTS, "visibility", enabled ? "none" : "visible");
    }
    map.setMaxPitch(enabled ? MAX_PITCH : 0);
    if (enabled && map.getPitch() === 0) map.jumpTo({ pitch: PITCH });
  };

  useEffect(() => {
    const target = container.current;
    if (!target) return;
    const controller = new AbortController();
    const { signal } = controller;
    let popup: Popup | undefined;
    let stopMonitoring: (() => void) | undefined;
    let hoverFrame = 0;

    async function initialize(element: HTMLDivElement) {
      const showDebug = new URLSearchParams(window.location.search).get("debug") === "1";
      setDebug(showDebug);
      const [data, basemap] = await Promise.all([
        loadArchive(signal),
        fetch(BASEMAP, { signal })
          .then((response) => {
            if (!response.ok) throw new Error("Basemap request failed.");
            return response.json() as Promise<StyleSpecification>;
          })
          .catch(() => BASE_FALLBACK),
      ]);
      if (signal.aborted) return;
      setSample(data.sample);
      if (!protocol) {
        // Turbopack rewrites import.meta.url inside MapLibre, so point it at the bundled worker asset.
        setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
        protocol = new Protocol();
        addProtocol("pmtiles", protocol.tile);
      }
      protocol.add(data.archive);

      const map = new LibreMap({
        container: element,
        style: carbonStyle(basemap, data),
        center: CENTER,
        zoom: 15,
        pitch: PITCH,
        maxPitch: MAX_PITCH,
        minZoom: 9,
        renderWorldCopies: false,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
        canvasContextAttributes: { antialias: false },
        fadeDuration: 0,
      });
      instance.current = map;
      map.addControl(new NavigationControl({ showCompass: false }), "top-left");
      const software = softwareRenderer(map.getCanvas());
      if (software && !manualMode.current) updateMode(map, false);

      const buildingLayer = () => is3D.current ? EXTRUSIONS : FOOTPRINTS;
      const activeLayer = () => map.getZoom() < BUILDING_ZOOM ? GRID : buildingLayer();
      const hovered = (event: MapMouseEvent) => {
        const layer = buildingLayer();
        if (map.getZoom() < BUILDING_ZOOM || !map.getLayer(layer)) return;
        return map.queryRenderedFeatures(event.point, { layers: [layer] })[0];
      };
      popup = new Popup({ closeButton: false, closeOnClick: false, className: "pointer-events-none", offset: 12 });
      let hoverText = "";
      const clearHover = () => {
        cancelAnimationFrame(hoverFrame);
        hoverFrame = 0;
        popup?.remove();
        map.getCanvas().style.cursor = "";
      };
      map.on("style.load", () => {
        updateMode(map, is3D.current);
        setReady((revision) => revision + 1);
      });
      map.on("zoom", () => setShowGrid(map.getZoom() < BUILDING_ZOOM));
      map.on("click", (event) => {
        const feature = hovered(event);
        const building = feature && buildingDetails(map, feature, event);
        if (building) select(building);
      });
      map.on("mousemove", (event) => {
        if (hoverFrame || map.isMoving()) return;
        hoverFrame = requestAnimationFrame(() => {
          hoverFrame = 0;
          const feature = hovered(event);
          if (!feature || typeof feature.id !== "string") {
            clearHover();
            return;
          }
          const { co2_t: actual } = map.getFeatureState({ source: BUILDINGS, sourceLayer: "buildings", id: feature.id }) ?? {};
          const value = actual ?? feature.properties.co2_t;
          const estimate = data.sample ? "Sample" : "Estimated";
          const text = `${format.format(value)} t CO₂e/yr · ${actual == null ? estimate : "Reported"}`;
          if (popup && hoverText !== text) {
            popup.setText(text);
            hoverText = text;
          }
          popup?.setLngLat(event.lngLat);
          if (popup && !popup.isOpen()) popup.addTo(map);
          map.getCanvas().style.cursor = "pointer";
        });
      });
      map.on("mouseout", clearHover);
      map.on("movestart", clearHover);
      stopMonitoring = monitorFrameRate(map, {
        debug: showDebug,
        shouldTest: () => is3D.current && !manualMode.current,
        onSlow: () => updateMode(map, false),
        onUpdate(fps, fallback) {
          if (!debugText.current) return;
          const layer = activeLayer();
          const count = map.getLayer(layer) ? map.queryRenderedFeatures({ layers: [layer] }).length : 0;
          const reason = manualMode.current ? "" : software ? "\nAuto 2D · software WebGL" :
            fallback == null ? "" : `\nAuto 2D · ${fallback.toFixed(1)} FPS in 3D`;
          debugText.current.textContent =
            `${fps == null ? "—" : fps.toFixed(1)} FPS · zoom ${map.getZoom().toFixed(2)}\n${count} rendered features${reason}`;
        },
      });
    }

    void initialize(target).catch(() => {
      if (!signal.aborted) setError("Oakville’s map could not load.");
    });
    return () => {
      controller.abort();
      cancelAnimationFrame(hoverFrame);
      stopMonitoring?.();
      popup?.remove();
      instance.current?.remove();
      instance.current = null;
    };
  }, []);

  useEffect(() => {
    const map = instance.current;
    if (!ready || !map) return;
    const target = (id: string) => ({ source: BUILDINGS, sourceLayer: "buildings", id });
    const previous = previousState.current.ready === ready ? previousState.current : null;

    if (previous?.selectedId && previous.selectedId !== selectedId) {
      map.removeFeatureState(target(previous.selectedId), "selected");
    }
    if (selectedId && previous?.selectedId !== selectedId) {
      map.setFeatureState(target(selectedId), { selected: true });
    }
    for (const [id] of Object.entries(previous?.overrides ?? {})) {
      if (!Number.isFinite(overrides?.[id]?.co2_t)) map.removeFeatureState(target(id), "co2_t");
    }
    for (const [id, { co2_t }] of Object.entries(overrides ?? {})) {
      if (Number.isFinite(co2_t) && previous?.overrides?.[id]?.co2_t !== co2_t) {
        map.setFeatureState(target(id), { co2_t });
      }
    }
    previousState.current = { ready, selectedId, overrides };
  }, [ready, selectedId, overrides]);

  const { lng, lat, zoom } = flyTo ?? {};
  useEffect(() => {
    if (!ready || !instance.current || lng == null || lat == null) return;
    const camera = { center: [lng, lat] as [number, number], zoom };
    const map = instance.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.jumpTo(camera);
    else map.flyTo(camera);
  }, [ready, lng, lat, zoom]);

  const scale = showGrid ? GRID_SCALE : BUILDING_SCALE;
  return (
    <section className={cn("relative isolate h-full min-h-64 w-full overflow-hidden bg-[#f1efe8]", className)} aria-label="Oakville carbon map">
      <div className="absolute inset-0"><div ref={container} className="size-full" /></div>
      <div className="absolute right-3 top-3 flex rounded-lg bg-white p-1 text-sm font-semibold text-slate-800 shadow-sm" role="group" aria-label="Map display mode">
        {(["3D", "2D"] as const).map((display) => (
          <button key={display} type="button" disabled={!ready} aria-pressed={mode === display}
            className="min-h-8 rounded-md px-3 aria-pressed:bg-slate-800 aria-pressed:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            onClick={() => {
              manualMode.current = true;
              if (instance.current) updateMode(instance.current, display === "3D");
            }}>
            {display}
          </button>
        ))}
      </div>
      {error && <p role="status" className="absolute left-1/2 top-1/2 -translate-x-1/2 rounded bg-white p-3 text-sm text-slate-800">{error}</p>}
      <aside aria-label="Emissions legend" className="absolute bottom-9 left-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-800 shadow-sm">
        <p className="font-semibold">{showGrid ? "Per grid cell" : "Per building"} · t CO₂e/yr</p>
        <div className="mt-1 grid min-w-44 grid-cols-5 tabular-nums">
          {scale.map((value, i) => (
            <span key={value} className="text-center">
              <span className="mb-1 block h-2.5" style={{ backgroundColor: COLORS[i] }} />
              {format.format(value)}{i === scale.length - 1 && "+"}
            </span>
          ))}
        </div>
        {sample && <p className="mt-1.5 text-slate-600">Oakville sample · synthetic values</p>}
      </aside>
      {debug && <pre ref={debugText} className="pointer-events-none absolute right-3 top-16 rounded bg-slate-900/90 p-2 text-xs text-white" />}
    </section>
  );
}
