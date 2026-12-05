import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { test } from "node:test";
import { validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { FileSource, PMTiles } from "pmtiles";
import {
  BUILDINGS, EXTRUSIONS, FOOTPRINTS, footprintVisible, OAKVILLE_BOUNDS, OAKVILLE_PROTOCOL, oakvilleStyle,
  OUTSIDE_OAKVILLE, PITCH, TOWN_ZOOM, WIDE_BUILDINGS, WIDE_FOOTPRINTS,
} from "./oakville-style.ts";

test("Oakville retains building footprints at town zoom and masks the surrounding map", async () => {
  const open = async (name) => {
    const bytes = await openAsBlob(new URL(`../../public/data/${name}`, import.meta.url));
    return new PMTiles(new FileSource(new File([bytes], name)));
  };
  const [archive, wide] = await Promise.all([open("oakville.pmtiles"), open("oakville-wide.pmtiles")]);
  const header = await archive.getHeader();
  const metadata = await archive.getMetadata();
  assert.equal(metadata.vector_layers.find(({ id }) => id === "buildings").minzoom, 13);
  assert.equal((await wide.getHeader()).minZoom, TOWN_ZOOM);

  const style = oakvilleStyle({ archive, header, wide, overture: true });
  assert.deepEqual(validateStyleMin(style), []);
  assert.equal(PITCH, 45);
  assert.equal(style.sources[BUILDINGS].minzoom, 13);
  assert.match(style.sources[BUILDINGS].tiles[0], new RegExp(`^${OAKVILLE_PROTOCOL}://`));
  assert.equal(style.sources[WIDE_BUILDINGS].minzoom, TOWN_ZOOM);
  assert.deepEqual(style.sources.openmaptiles.bounds, OAKVILLE_BOUNDS);

  const fallback = oakvilleStyle({ archive, header, wide: null, overture: true });
  assert.equal(fallback.sources[WIDE_BUILDINGS], undefined);

  const layer = (id) => style.layers.find((entry) => entry.id === id);
  const overview = layer(WIDE_FOOTPRINTS);
  const footprints = layer(FOOTPRINTS);
  const extrusion = layer(EXTRUSIONS);
  const mask = layer(OUTSIDE_OAKVILLE);
  assert.equal(footprints.type, "fill");
  assert.equal(overview.type, "fill");
  assert.equal(overview.minzoom, TOWN_ZOOM);
  assert.equal(overview.maxzoom, footprints.minzoom);
  assert(extrusion.minzoom >= footprints.minzoom);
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

test("footprintVisible matches wide footprint opacity thresholds", () => {
  assert.equal(footprintVisible(TOWN_ZOOM, 500), false);
  assert.equal(footprintVisible(TOWN_ZOOM, 900), true);
  assert.equal(footprintVisible(12, 200), false);
  assert.equal(footprintVisible(12, 300), true);
  assert.equal(footprintVisible(12.2, 200), true);
  assert.equal(footprintVisible(13, 50), true);
});
