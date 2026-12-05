import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";
import { FileSource, PMTiles, TileType } from "pmtiles";

export const BASEMAP = "https://tiles.openfreemap.org/styles/dark";
export const BUILDING_ZOOM = 14;
export const PITCH = 55;
export const BUILDINGS = "oakville-buildings";
export const GRID = "oakville-grid";
export const EXTRUSIONS = "oakville-extrusions";
export const FOOTPRINTS = "oakville-footprints";

export const BUILDING_SCALE = [0, 10, 30, 100, 300];
export const GRID_SCALE = [0, 100, 300, 1_000, 3_000];
// Low carbon fades into the black basemap, high carbon glows white.
export const COLORS = ["#2b2b2b", "#4a4a4a", "#7a7a7a", "#b3b3b3", "#f2f2f2"];
const SELECTED = "#ffffff";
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
  basemap: StyleSpecification,
  { archive, header, overture }: Awaited<ReturnType<typeof loadArchive>>,
): StyleSpecification {
  const layers = basemap.layers.filter(
    (layer) => layer.type !== "fill-extrusion" &&
      (!("source-layer" in layer) || layer["source-layer"] !== "building"),
  );
  const labels = layers.findIndex((layer) => layer.type === "symbol");
  const carbon: LayerSpecification[] = [
    {
      id: GRID, type: "fill", source: GRID, "source-layer": "grid",
      minzoom: 9, maxzoom: BUILDING_ZOOM,
      paint: { "fill-color": colorScale(ANNUAL, GRID_SCALE), "fill-opacity": 0.76 },
    },
    {
      id: EXTRUSIONS, type: "fill-extrusion", source: BUILDINGS, "source-layer": "buildings",
      minzoom: BUILDING_ZOOM,
      paint: {
        "fill-extrusion-color": buildingColor,
        "fill-extrusion-height": ["number", ["get", "h"], 0],
        "fill-extrusion-vertical-gradient": false,
      },
    },
    {
      id: FOOTPRINTS, type: "fill", source: BUILDINGS, "source-layer": "buildings",
      minzoom: BUILDING_ZOOM, layout: { visibility: "none" },
      paint: { "fill-color": buildingColor, "fill-outline-color": "#000000" },
    },
  ];
  layers.splice(labels === -1 ? layers.length : labels, 0, ...carbon);

  const credits = [buildingAttribution, basemapAttribution];
  if (overture) credits.push('<a href="https://overturemaps.org/">© Overture Maps Foundation</a>');
  const bounds: [number, number, number, number] = [header.minLon, header.minLat, header.maxLon, header.maxLat];
  const tiles = [`pmtiles://${archive.source.getKey()}/{z}/{x}/{y}`];
  const sources = { ...basemap.sources };
  if (sources.openmaptiles?.type === "vector") {
    sources.openmaptiles = { ...sources.openmaptiles, attribution: basemapAttribution };
  }

  return {
    ...basemap,
    terrain: undefined,
    sky: undefined,
    sources: {
      ...sources,
      [GRID]: { type: "vector", tiles, bounds, minzoom: 9, maxzoom: 13, attribution: credits.join(" | ") },
      [BUILDINGS]: { type: "vector", tiles, bounds, minzoom: 13, maxzoom: 16, promoteId: "id", attribution: credits.join(" | ") },
    },
    layers,
  };
}
