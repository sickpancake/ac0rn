import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { test } from "node:test";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { FileSource, PMTiles } from "pmtiles";
import { BUILDINGS, carbonStyle, EXTRUSIONS, FOOTPRINTS, OAKVILLE_BOUNDS, OUTSIDE_OAKVILLE, PITCH, TOWN_ZOOM } from "./map-style.ts";

test("Oakville retains building footprints at town zoom and masks the surrounding map", async () => {
  const bytes = await openAsBlob(new URL("../../public/data/oakville.pmtiles", import.meta.url));
  const archive = new PMTiles(new FileSource(new File([bytes], "oakville.pmtiles")));
  const metadata = await archive.getMetadata();
  assert.equal(metadata.vector_layers.find(({ id }) => id === "buildings").minzoom, TOWN_ZOOM);

  const style = carbonStyle({ archive, header: await archive.getHeader(), minZoom: TOWN_ZOOM, overture: true });
  assert.deepEqual(validateStyleMin(style), []);
  assert.equal(PITCH, 45);
  assert.equal(style.sources[BUILDINGS].minzoom, TOWN_ZOOM);
  assert.deepEqual(style.sources.openmaptiles.bounds, OAKVILLE_BOUNDS);

  const layer = (id) => style.layers.find((entry) => entry.id === id);
  const footprints = layer(FOOTPRINTS);
  const extrusion = layer(EXTRUSIONS);
  const mask = layer(OUTSIDE_OAKVILLE);
  assert.equal(footprints.type, "fill");
  assert.equal(footprints.minzoom, TOWN_ZOOM);
  assert(extrusion.minzoom > footprints.minzoom);
  assert.equal(style.layers.some((entry) => entry["source-layer"] === "grid"), false);
  assert(style.layers.indexOf(mask) > style.layers.indexOf(extrusion));

  const [town, outside] = style.sources[mask.source].data.features;
  assert.equal(town.geometry.type, "Polygon");
  assert.deepEqual(outside.geometry.coordinates[1], town.geometry.coordinates[0].slice().reverse());
  const ring = town.geometry.coordinates[0];
  assert.deepEqual(ring[0], ring.at(-1));
  const east = Math.max(...ring.map(([lng]) => lng));
  const west = Math.min(...ring.map(([lng]) => lng));
  const south = Math.min(...ring.map(([, lat]) => lat));
  const north = Math.max(...ring.map(([, lat]) => lat));
  assert.deepEqual(OAKVILLE_BOUNDS, [west, south, east, north]);
});
