import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { FileSource, PMTiles, TileType } from "pmtiles";

export const BUILDING_ZOOM = 13.5;
const BUILDING_FADE_START = 13;
const BUILDING_FADE_END = 14;
export const PITCH = 45;
export const BUILDINGS = "oakville-buildings";
export const GRID = "oakville-grid";
export const EXTRUSIONS = "oakville-extrusions";
export const FOOTPRINTS = "oakville-footprints";

export const BUILDING_SCALE = [0, 10, 30, 100, 300];
export const GRID_SCALE = [0, 100, 300, 1_000, 3_000];
export const COLORS = ["#655f62", "#976c5d", "#bf7956", "#e39467", "#ffc89b"];
const SELECTED = "#fff4dc";
const ANNUAL: ExpressionSpecification = ["number", ["get", "co2_t"], 0];

function colorScale(value: ExpressionSpecification, stops: number[]): ExpressionSpecification {
  return [
    "step", value, COLORS[0], stops[1], COLORS[1], stops[2], COLORS[2],
    stops[3], COLORS[3], stops[4], COLORS[4],
  ];
}

const buildingColor: ExpressionSpecification = [
  "case", ["boolean", ["feature-state", "selected"], false], SELECTED,
  colorScale(["coalesce", ["feature-state", "co2_t"], ANNUAL], BUILDING_SCALE),
];

const basemapAttribution = [
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  '<a href="https://openmaptiles.org/">© OpenMapTiles</a>',
  '<a href="https://openfreemap.org/">OpenFreeMap</a>',
].join(" | ");
const BASE = "openmaptiles";
const baseAreas: LayerSpecification[] = [
  { id: "land", type: "background", paint: { "background-color": "#101012" } },
  { id: "parks", type: "fill", source: BASE, "source-layer": "park", paint: { "fill-color": "#1c2821" } },
  { id: "water", type: "fill", source: BASE, "source-layer": "water", paint: { "fill-color": "#21303e" } },
];
const roads: LayerSpecification = {
  id: "roads", type: "line", source: BASE, "source-layer": "transportation",
  filter: ["all", ["==", ["geometry-type"], "LineString"], ["!=", ["get", "brunnel"], "tunnel"],
    ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"], true, false]],
  layout: { "line-cap": "round", "line-join": "round" },
  paint: {
    "line-color": ["match", ["get", "class"], ["motorway", "trunk", "primary"], "#666166", "#464347"],
    "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 9, 0.5, 15, 2, 19, 10],
    "line-opacity": ["interpolate", ["linear"], ["zoom"], 10,
      ["match", ["get", "class"], ["minor", "service"], 0.15, 1], 14, 1],
  },
};
const name: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name"]];
const oakville: ExpressionSpecification = ["==", name, "Oakville"];
const labels: LayerSpecification[] = [
  {
    id: "lake-names", type: "symbol", source: BASE, "source-layer": "water_name", minzoom: 9,
    filter: ["==", ["geometry-type"], "Point"],
    layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 13, "text-letter-spacing": 0.09 },
    paint: { "text-color": "#9eb9ce", "text-halo-color": "#21303e", "text-halo-width": 1.5 },
  },
  {
    id: "street-names", type: "symbol", source: BASE, "source-layer": "transportation_name", minzoom: 14,
    filter: ["match", ["get", "class"], ["primary", "secondary", "tertiary", "minor"], true, false],
    layout: { "symbol-placement": "line", "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11 },
    paint: { "text-color": "#cec7c5", "text-halo-color": "#101012", "text-halo-width": 1.5 },
  },
  {
    id: "place-names", type: "symbol", source: BASE, "source-layer": "place",
    filter: ["match", ["get", "class"], ["city", "town", "suburb", "neighbourhood"], true, false],
    layout: {
      "text-field": name, "text-font": ["Noto Sans Bold"],
      "text-size": ["case", oakville, 17, 13],
      "symbol-sort-key": ["case", oakville, 0, 1],
    },
    paint: { "text-color": ["case", oakville, "#ffd3b5", "#f4f0ec"], "text-halo-color": "#101012", "text-halo-width": 1.5 },
  },
];
const buildingAttribution = '<a href="https://www.oakville.ca/town-hall/open-data/">Buildings © Town of Oakville (Open Government Licence)</a>';

export async function loadArchive(signal: AbortSignal) {
  const real = new PMTiles(new URL("/data/oakville.pmtiles", window.location.origin).href);
  try {
    const header = await real.getHeader();
    if (header.tileType === TileType.Mvt) {
      const metadata = await real.getMetadata().catch(() => null);
      return { archive: real, header, sample: false, overture: /overture/i.test(JSON.stringify(metadata)) };
    }
  } catch {
    // The production archive may be absent before the data pipeline runs.
  }

  signal.throwIfAborted();
  const url = new URL("./oakville-sample.pmtiles", import.meta.url);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not load the Oakville sample.");
  const file = new File([await response.blob()], new URL(url, window.location.href).href);
  const archive = new PMTiles(new FileSource(file));
  return { archive, header: await archive.getHeader(), sample: true, overture: false };
}

export function carbonStyle(
  { archive, header, overture }: Awaited<ReturnType<typeof loadArchive>>,
): StyleSpecification {
  const overview: LayerSpecification = {
    id: GRID, type: "symbol", source: GRID, "source-layer": "grid",
    minzoom: 9, maxzoom: BUILDING_FADE_END,
    filter: [">", ANNUAL, 0],
    layout: {
      // Point placement anchors the dot inside its grid polygon.
      "symbol-placement": "point",
      "text-field": "•",
      "text-font": ["Noto Sans Bold"],
      "text-size": ["interpolate", ["linear"], ["zoom"], 9, 7, 11, 11, 13, 24],
      "text-allow-overlap": true,
      "text-ignore-placement": true,
      "text-pitch-alignment": "map",
    },
    paint: {
      "text-color": colorScale(ANNUAL, GRID_SCALE),
      "text-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.25, BUILDING_FADE_START, 0.74, BUILDING_FADE_END, 0],
      "text-halo-color": "#101012",
      "text-halo-width": 0.8,
    },
  };
  const buildingOpacity: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"],
    BUILDING_FADE_START, 0, BUILDING_FADE_END, 1];
  const buildings: LayerSpecification[] = [
    {
      id: EXTRUSIONS, type: "fill-extrusion", source: BUILDINGS, "source-layer": "buildings",
      minzoom: BUILDING_FADE_START,
      paint: {
        "fill-extrusion-color": buildingColor,
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"],
          BUILDING_FADE_START, 0, BUILDING_FADE_END, ["number", ["get", "h"], 0]],
        "fill-extrusion-opacity": buildingOpacity,
      },
    },
    {
      id: FOOTPRINTS, type: "fill", source: BUILDINGS, "source-layer": "buildings",
      minzoom: BUILDING_FADE_START, layout: { visibility: "none" },
      paint: { "fill-color": buildingColor, "fill-outline-color": "#101012", "fill-opacity": buildingOpacity },
    },
  ];

  const credits = [buildingAttribution];
  if (overture) credits.push('<a href="https://overturemaps.org/">© Overture Maps Foundation</a>');
  const bounds: [number, number, number, number] = [header.minLon, header.minLat, header.maxLon, header.maxLat];
  const tiles = [`pmtiles://${archive.source.getKey()}/{z}/{x}/{y}`];
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      [BASE]: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: basemapAttribution },
      [GRID]: { type: "vector", tiles, bounds, minzoom: 9, maxzoom: 13, attribution: credits.join(" | ") },
      [BUILDINGS]: { type: "vector", tiles, bounds, minzoom: 13, maxzoom: 16, promoteId: "id", attribution: credits.join(" | ") },
    },
    layers: [...baseAreas, overview, roads, ...buildings, ...labels],
  };
}
