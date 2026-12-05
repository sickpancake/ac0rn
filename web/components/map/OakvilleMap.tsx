"use client";

import { useEffect, useRef, useState } from "react";
import { addProtocol, LngLatBounds, Popup } from "maplibre-gl";
import type { Map as LibreMap, MapGeoJSONFeature, MapMouseEvent, MapOptions } from "maplibre-gl";
import { Protocol } from "pmtiles";
import type { CarbonMapProps, SelectedBuilding } from "@/lib/contracts";
import MapViewport from "./MapViewport";
import styles from "./map.module.css";
import {
  ANGLED_FOOTPRINT_OPACITY, BUILDING_SCALE, BUILDING_ZOOM, BUILDINGS, COLORS, EXTRUSIONS, EXTRUSION_MIN_ZOOM,
  FLAT_FOOTPRINT_OPACITY, FOOTPRINTS, footprintVisible, loadArchive, OAKVILLE_BOUNDS, OAKVILLE_PROTOCOL, oakvilleStyle,
  OUTSIDE_OAKVILLE, PITCH, WIDE_BUILDINGS, WIDE_FOOTPRINTS,
} from "./oakville-style";
import { monitorFrameRate, softwareRenderer } from "./performance";

const CENTER: [number, number] = [-79.687, 43.4675];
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
  const state = map.getFeatureState({ source: feature.source || BUILDINGS, sourceLayer: "buildings", id: feature.id });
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

export default function OakvilleMap({ selectedId, onSelect, overrides, flyTo, className }: CarbonMapProps) {
  const debugText = useRef<HTMLPreElement>(null);
  const instance = useRef<LibreMap | null>(null);
  const is3D = useRef(true);
  const manualMode = useRef(false);
  const [mode, setMode] = useState<"3D" | "2D">("3D");
  const [ready, setReady] = useState(0);
  const [data, setData] = useState<{
    options: Omit<MapOptions, "container">;
    sample: boolean;
    debug: boolean;
  }>();
  const [error, setError] = useState<string>();
  const previousState = useRef<{ ready: number; selectedId: CarbonMapProps["selectedId"]; overrides: CarbonMapProps["overrides"] }>({
    ready: 0, selectedId: null, overrides: undefined,
  });
  const selectionHandler = useRef(onSelect);
  useEffect(() => { selectionHandler.current = onSelect; }, [onSelect]);

  const updateMode = (map: LibreMap, enabled: boolean) => {
    is3D.current = enabled;
    setMode(enabled ? "3D" : "2D");
    if (map.getLayer(EXTRUSIONS)) {
      map.setLayoutProperty(EXTRUSIONS, "visibility", enabled ? "visible" : "none");
      map.setPaintProperty(FOOTPRINTS, "fill-opacity", enabled ? ANGLED_FOOTPRINT_OPACITY : FLAT_FOOTPRINT_OPACITY);
    }
    map.setMaxPitch(enabled ? PITCH : 0);
    if (enabled && map.getPitch() === 0) map.jumpTo({ pitch: PITCH });
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void loadArchive(signal).then((archive) => {
      if (signal.aborted) return;
      if (!protocol) {
        const standalone = new Protocol();
        // Keep this map's archive cache separate from the application's existing map.
        addProtocol(OAKVILLE_PROTOCOL, (request, controller) => standalone.tile({
          ...request,
          url: `pmtiles${request.url.slice(OAKVILLE_PROTOCOL.length)}`,
        }, controller));
        protocol = standalone;
      }
      protocol.add(archive.archive);
      if (archive.wide) protocol.add(archive.wide);
      setData({
        sample: archive.sample,
        debug: new URLSearchParams(window.location.search).get("debug") === "1",
        options: {
          style: oakvilleStyle(archive),
          center: CENTER,
          zoom: 15,
          pitch: PITCH,
          maxPitch: PITCH,
          minZoom: archive.minZoom,
          maxBounds: OAKVILLE_BOUNDS,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: { compact: true },
        },
      });
    }).catch(() => {
      if (!signal.aborted) setError("Oakville’s map could not load.");
    });
    return () => controller.abort();
  }, []);

  function mount(map: LibreMap) {
    instance.current = map;
    let hoverFrame = 0;
    const software = softwareRenderer(map.getCanvas());
    if (software && !manualMode.current) updateMode(map, false);

    const buildingLayer = () => {
      const zoom = map.getZoom();
      if (zoom < EXTRUSION_MIN_ZOOM && map.getLayer(WIDE_FOOTPRINTS)) return WIDE_FOOTPRINTS;
      return is3D.current && zoom >= BUILDING_ZOOM ? EXTRUSIONS : FOOTPRINTS;
    };
    const hovered = (event: MapMouseEvent) => {
      const layer = buildingLayer();
      if (!map.getLayer(layer)) return;
      const zoom = map.getZoom();
      for (const feature of map.queryRenderedFeatures(event.point, { layers: [OUTSIDE_OAKVILLE, layer] })) {
        if (feature.layer.id === OUTSIDE_OAKVILLE) return;
        if (layer !== WIDE_FOOTPRINTS || footprintVisible(zoom, Number(feature.properties.area_m2 ?? 0))) return feature;
      }
    };
    const popup = new Popup({ closeButton: false, closeOnClick: false, className: styles.tooltip, offset: 12 });
    let hoverText = "";
    const clearHover = () => {
      cancelAnimationFrame(hoverFrame);
      hoverFrame = 0;
      popup.remove();
      map.getCanvas().style.cursor = "";
    };
    map.on("style.load", () => {
      updateMode(map, is3D.current);
      setReady((revision) => revision + 1);
    });
    map.on("click", (event) => {
      const feature = hovered(event);
      const building = feature && buildingDetails(map, feature, event);
      if (building) selectionHandler.current?.(building);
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
        const { co2_t: actual } = map.getFeatureState({ source: feature.source || BUILDINGS, sourceLayer: "buildings", id: feature.id }) ?? {};
        const value = actual ?? feature.properties.co2_t;
        const estimate = data?.sample ? "Sample" : "Estimated";
        const text = `${format.format(value)} t CO₂e/yr · ${actual == null ? estimate : "Reported"}`;
        if (hoverText !== text) {
          popup.setText(text);
          hoverText = text;
        }
        popup.setLngLat(event.lngLat);
        if (!popup.isOpen()) popup.addTo(map);
        map.getCanvas().style.cursor = "pointer";
      });
    });
    map.on("mouseout", clearHover);
    map.on("movestart", clearHover);
    const stopMonitoring = monitorFrameRate(map, {
      debug: data?.debug ?? false,
      shouldTest: () => is3D.current && !manualMode.current,
      onSlow: () => updateMode(map, false),
      onUpdate(fps, fallback) {
        if (!debugText.current) return;
        const layer = buildingLayer();
        const count = map.getLayer(layer) ? map.queryRenderedFeatures({ layers: [layer] }).length : 0;
        const reason = manualMode.current ? "" : software ? "\nAuto 2D · software WebGL" :
          fallback == null ? "" : `\nAuto 2D · ${fallback.toFixed(1)} FPS in 3D`;
        debugText.current.textContent =
          `${fps == null ? "—" : fps.toFixed(1)} FPS · zoom ${map.getZoom().toFixed(2)}\n${count} rendered features${reason}`;
      },
    });
    return () => {
      clearHover();
      stopMonitoring();
      instance.current = null;
    };
  }

  useEffect(() => {
    const map = instance.current;
    if (!ready || !map) return;
    const previous = previousState.current.ready === ready ? previousState.current : null;

    const sources = map.getSource(WIDE_BUILDINGS) ? [BUILDINGS, WIDE_BUILDINGS] : [BUILDINGS];
    for (const source of sources) {
      const target = (id: string) => ({ source, sourceLayer: "buildings", id });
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

  return (
    <MapViewport label="Oakville carbon map" className={className} options={data?.options} error={error} onMount={mount}>
      <div className={styles.mode} role="group" aria-label="Map display mode">
        {(["3D", "2D"] as const).map((display) => (
          <button key={display} type="button" disabled={!ready} aria-pressed={mode === display}
            onClick={() => {
              manualMode.current = true;
              if (instance.current) updateMode(instance.current, display === "3D");
            }}>
            {display === "3D" ? "Angled" : "Flat"}
          </button>
        ))}
      </div>
      {ready > 0 && <aside aria-label="Emissions legend" className={styles.legend}>
        <p>Per building · t CO<sub>2</sub>e/yr</p>
        <div className={styles.scale}>
          {BUILDING_SCALE.map((value, i) => (
            <span key={value}>
              <i aria-hidden style={{ backgroundColor: COLORS[i] }} />
              {format.format(value)}{i === BUILDING_SCALE.length - 1 && "+"}
            </span>
          ))}
        </div>
        {data?.sample && <p className={styles.sample}>Sample data</p>}
      </aside>}
      {data?.debug && <pre ref={debugText} className="pointer-events-none absolute right-3 top-16 rounded bg-black/90 p-2 text-xs text-white" />}
    </MapViewport>
  );
}
