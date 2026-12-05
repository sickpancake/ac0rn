import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import type { FeatureCollection, Polygon } from "geojson";
import { FileSource, PMTiles, TileType } from "pmtiles";
import boundary from "./oakville-boundary.json" with { type: "json" };

export const BUILDING_ZOOM = 13.5;
const EXTRUSION_MIN_ZOOM = 13;
const FULL_EXTRUSION_ZOOM = 14;
export const PITCH = 45;
export const BUILDINGS = "oakville-buildings";
export const EXTRUSIONS = "oakville-extrusions";
export const FOOTPRINTS = "oakville-footprints";

export const BUILDING_SCALE = [0, 10, 30, 100, 300];
export const COLORS = ["#655f62", "#976c5d", "#bf7956", "#e39467", "#ffc89b"];
export const OUTSIDE_OAKVILLE = "outside-oakville";
export const TOWN_ZOOM = 11;
const [west, south, east, north] = boundary.bounds;
export const OAKVILLE_BOUNDS: [number, number, number, number] = [west, south, east, north];
const area: ExpressionSpecification = ["number", ["get", "area_m2"], 0];

function footprintOpacity(fullZoomOpacity: number): ExpressionSpecification {
  return ["interpolate", ["linear"], ["zoom"],
    TOWN_ZOOM, ["interpolate", ["linear"], area, 700, 0, 1800, 1],
    12.5, ["interpolate", ["linear"], area, 220, 0, 750, 1],
    EXTRUSION_MIN_ZOOM, 1,
    FULL_EXTRUSION_ZOOM, fullZoomOpacity];
}

export const ANGLED_FOOTPRINT_OPACITY = footprintOpacity(0);
export const FLAT_FOOTPRINT_OPACITY = footprintOpacity(1);
const SELECTED = "#fff4dc";
const ANNUAL: ExpressionSpecification = ["number", ["get", "co2_t"], 0];

const buildingColor: ExpressionSpecification = [
  "case", ["boolean", ["feature-state", "selected"], false], SELECTED,
  ["step", ["coalesce", ["feature-state", "co2_t"], ANNUAL],
    COLORS[0], BUILDING_SCALE[1], COLORS[1], BUILDING_SCALE[2], COLORS[2],
    BUILDING_SCALE[3], COLORS[3], BUILDING_SCALE[4], COLORS[4]],
];

const town: Polygon = { type: "Polygon", coordinates: [boundary.ring] };
const townAndMask: FeatureCollection<Polygon> = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", geometry: town, properties: { area: "town" } },
    {
      type: "Feature", properties: { area: "outside" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]],
          boundary.ring.slice().reverse(),
        ],
      },
    },
  ],
};
const BOUNDARY = "oakville-boundary";
const boundaryLayers: LayerSpecification[] = [
  {
    id: OUTSIDE_OAKVILLE, type: "fill", source: BOUNDARY,
    filter: ["==", ["get", "area"], "outside"],
    paint: { "fill-color": "#09090a" },
  },
  {
    id: "town-outline", type: "line", source: BOUNDARY,
    filter: ["==", ["get", "area"], "town"],
    paint: { "line-color": "#756558", "line-width": 1.25 },
  },
];

const basemapAttribution = [
  '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  '<a href="https://openmaptiles.org/">© OpenMapTiles</a>',
  '<a href="https://openfreemap.org/">OpenFreeMap</a>',
].join(" | ");
const BASE = "openmaptiles";
const baseAreas: LayerSpecification[] = [
  { id: "land", type: "background", paint: { "background-color": "#101012" } },
  {
    id: "woodland", type: "fill", source: BASE, "source-layer": "landcover", minzoom: 14,
    filter: ["==", ["get", "class"], "wood"],
    paint: { "fill-color": "#1d2821", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.5, 0.85] },
  },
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
const closeDetails: LayerSpecification[] = [
  {
    id: "waterways", type: "line", source: BASE, "source-layer": "waterway", minzoom: 14,
    filter: ["all", ["!=", ["get", "brunnel"], "tunnel"],
      ["match", ["get", "class"], ["river", "stream", "canal"], true, false]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["match", ["get", "class"], "river", "#4b6b80", "#395264"],
      "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.6, 17, 2.2],
    },
  },
  {
    id: "paths", type: "line", source: BASE, "source-layer": "transportation", minzoom: 14.5,
    filter: ["all", ["==", ["geometry-type"], "LineString"], ["!=", ["get", "brunnel"], "tunnel"],
      ["match", ["get", "class"], ["path", "pedestrian"], true, false]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": "#788377",
      "line-dasharray": [1, 2],
      "line-width": ["interpolate", ["linear"], ["zoom"], 14.5, 0.8, 18, 1.8],
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 0, 15.5, 0.78],
    },
  },
];
const name: ExpressionSpecification = ["coalesce", ["get", "name_en"], ["get", "name"]];
const oakville: ExpressionSpecification = ["==", name, "Oakville"];
const parkNames: LayerSpecification = {
  id: "park-names", type: "symbol", source: BASE, "source-layer": "park", minzoom: 15,
  layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-max-width": 10 },
  paint: { "text-color": "#abbca8", "text-halo-color": "#151c18", "text-halo-width": 1.4 },
};
const labels: LayerSpecification[] = [
  {
    id: "lake-names", type: "symbol", source: BASE, "source-layer": "water_name", minzoom: 9,
    filter: ["all", ["==", ["geometry-type"], "Point"], ["within", town]],
    layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 13, "text-letter-spacing": 0.09 },
    paint: { "text-color": "#9eb9ce", "text-halo-color": "#21303e", "text-halo-width": 1.5 },
  },
  {
    id: "street-names", type: "symbol", source: BASE, "source-layer": "transportation_name", minzoom: 14,
    filter: ["all", ["within", town],
      ["match", ["get", "class"], ["primary", "secondary", "tertiary", "minor"], true, false]],
    layout: { "symbol-placement": "line", "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11 },
    paint: { "text-color": "#cec7c5", "text-halo-color": "#101012", "text-halo-width": 1.5 },
  },
  {
    id: "place-names", type: "symbol", source: BASE, "source-layer": "place",
    filter: ["all", ["within", town],
      ["match", ["get", "class"], ["city", "town", "suburb", "neighbourhood"], true, false]],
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
      const metadata = await real.getMetadata().catch(() => null) as {
        vector_layers?: { id: string; minzoom?: number }[];
      } | null;
      const minZoom = metadata?.vector_layers?.find((layer) => layer.id === "buildings")?.minzoom;
      return {
        archive: real, header, sample: false,
        minZoom: minZoom === TOWN_ZOOM ? TOWN_ZOOM : EXTRUSION_MIN_ZOOM,
        overture: /overture/i.test(JSON.stringify(metadata)),
      };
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
  return { archive, header: await archive.getHeader(), sample: true, minZoom: EXTRUSION_MIN_ZOOM, overture: false };
}

export function carbonStyle(
  { archive, header, minZoom, overture }: Awaited<ReturnType<typeof loadArchive>>,
): StyleSpecification {
  const buildings: LayerSpecification[] = [
    {
      id: FOOTPRINTS, type: "fill", source: BUILDINGS, "source-layer": "buildings",
      minzoom: minZoom,
      paint: {
        "fill-color": buildingColor,
        "fill-opacity": ANGLED_FOOTPRINT_OPACITY,
        "fill-outline-color": ["interpolate", ["linear"], ["zoom"], 14, "transparent", 16.5, "#171315"],
      },
    },
    {
      id: EXTRUSIONS, type: "fill-extrusion", source: BUILDINGS, "source-layer": "buildings",
      minzoom: EXTRUSION_MIN_ZOOM,
      paint: {
        "fill-extrusion-color": buildingColor,
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"],
          EXTRUSION_MIN_ZOOM, 0, FULL_EXTRUSION_ZOOM, ["number", ["get", "h"], 0]],
        "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], EXTRUSION_MIN_ZOOM, 0, FULL_EXTRUSION_ZOOM, 1],
      },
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
      [BASE]: { type: "vector", url: "https://tiles.openfreemap.org/planet", bounds: OAKVILLE_BOUNDS, attribution: basemapAttribution },
      [BOUNDARY]: {
        type: "geojson", data: townAndMask,
        attribution: '<a href="https://www.arcgis.com/home/item.html?id=16e82f5341f64588b79b1d06cbe8a90e">Boundary © Town of Oakville</a>',
      },
      [BUILDINGS]: { type: "vector", tiles, bounds, minzoom: minZoom, maxzoom: 16, promoteId: "id", attribution: credits.join(" | ") },
    },
    layers: [...baseAreas, ...closeDetails, roads, ...buildings, parkNames, ...boundaryLayers, ...labels],
  };
}
