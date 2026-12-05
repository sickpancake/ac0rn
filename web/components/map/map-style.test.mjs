import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { FileSource, PMTiles } from "pmtiles";
import { BUILDING_ZOOM, carbonStyle, EXTRUSIONS, FOOTPRINTS, GRID, PITCH } from "./map-style.ts";

test("Oakville’s MapLibre style fades buildings into area dots in angled and flat views", async () => {
  const bytes = await readFile(new URL("./oakville-sample.pmtiles", import.meta.url));
  const archive = new PMTiles(new FileSource(new File([bytes], "oakville.pmtiles")));
  const style = carbonStyle({ archive, header: await archive.getHeader(), overture: false });
  assert.deepEqual(validateStyleMin(style), []);
  assert.equal(PITCH, 45);

  const layer = (id) => style.layers.find((entry) => entry.id === id);
  const overview = layer(GRID);
  const angled = layer(EXTRUSIONS);
  const flat = layer(FOOTPRINTS);
  assert.equal(overview.type, "symbol");
  assert.equal(overview.layout["symbol-placement"], "point");
  assert(angled.minzoom < BUILDING_ZOOM && BUILDING_ZOOM < overview.maxzoom);
  assert.equal(flat.minzoom, angled.minzoom);
  assert.deepEqual(angled.paint["fill-extrusion-opacity"], flat.paint["fill-opacity"]);
  assert.deepEqual(angled.paint["fill-extrusion-height"], [
    "interpolate", ["linear"], ["zoom"], angled.minzoom, 0, overview.maxzoom, ["number", ["get", "h"], 0],
  ]);
  assert.match(style.sources.openmaptiles.attribution, /OpenStreetMap contributors/);
});
