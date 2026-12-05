import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { FileSource, PMTiles } from "pmtiles";
import { BUILDING_ZOOM, carbonStyle, EXTRUSIONS, FOOTPRINTS, GRID, PITCH } from "./map-style.ts";

test("Oakville’s MapLibre style switches at the same zoom in angled and flat views", async () => {
  const bytes = await readFile(new URL("./oakville-sample.pmtiles", import.meta.url));
  const archive = new PMTiles(new FileSource(new File([bytes], "oakville.pmtiles")));
  const style = carbonStyle({ archive, header: await archive.getHeader(), overture: false });
  assert.deepEqual(validateStyleMin(style), []);
  assert.equal(PITCH, 45);

  const layer = (id) => style.layers.find((entry) => entry.id === id);
  assert.equal(layer(GRID).maxzoom, BUILDING_ZOOM);
  assert.equal(layer(FOOTPRINTS).minzoom, BUILDING_ZOOM);
  assert.equal(layer(EXTRUSIONS).minzoom, BUILDING_ZOOM);
  assert.deepEqual(layer(EXTRUSIONS).paint["fill-extrusion-height"], ["number", ["get", "h"], 0]);
  assert.match(style.sources.openmaptiles.attribution, /OpenStreetMap contributors/);
});
