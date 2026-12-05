// Pulls real building footprints around Kerr Street out of web/public/data/oakville.pmtiles
// into promo/data/buildings.js, in metres east/north of the centre, for the film's canvas map.
import { createRequire } from "node:module";
import { open } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "../../web/package.json"));
const { PMTiles } = require("pmtiles");
const { VectorTile } = require("@mapbox/vector-tile");
const { PbfReader: Pbf } = require("pbf");

const CENTRE = { lng: -79.6868, lat: 43.4497 }; // Kerr Street Café (demo), api/app/seed.py
const HALF = { x: 2300, y: 2300 }; // metres kept either side of the centre
const Z = 15;

const fh = await open(path.join(here, "../../web/public/data/oakville.pmtiles"));
const source = {
  getKey: () => "oakville",
  getBytes: async (offset, length) => {
    const buf = Buffer.alloc(length);
    await fh.read(buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + length) };
  },
};
const pm = new PMTiles(source);

const mPerLat = 111_320;
const mPerLng = 111_320 * Math.cos((CENTRE.lat * Math.PI) / 180);
const toTile = (lng, lat) => {
  const n = 2 ** Z;
  const x = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  return [Math.floor(x), Math.floor(y)];
};
const [x0, y1] = toTile(CENTRE.lng - HALF.x / mPerLng, CENTRE.lat - HALF.y / mPerLat);
const [x1, y0] = toTile(CENTRE.lng + HALF.x / mPerLng, CENTRE.lat + HALF.y / mPerLat);

const seen = new Map();
for (let x = x0; x <= x1; x++) {
  for (let y = y0; y <= y1; y++) {
    const t = await pm.getZxy(Z, x, y);
    if (!t) continue;
    const layer = new VectorTile(new Pbf(new Uint8Array(t.data))).layers.buildings;
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      const p = f.properties;
      const g = f.toGeoJSON(x, y, Z).geometry;
      const rings = g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((poly) => poly[0]);
      for (const ring of rings) {
        const pts = ring.map(([lng, lat]) => [
          Math.round((lng - CENTRE.lng) * mPerLng * 10) / 10,
          Math.round((lat - CENTRE.lat) * mPerLat * 10) / 10,
        ]);
        const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
        const cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
        if (Math.abs(cx) > HALF.x || Math.abs(cy) > HALF.y || pts.length < 4) continue;
        // A building split across tiles shows up once per tile; keep every piece but key on id + centre.
        const key = `${p.id}:${Math.round(cx)}:${Math.round(cy)}`;
        if (seen.has(key)) continue;
        seen.set(key, { p: pts.slice(0, -1).flat(), h: Math.round((p.h ?? 7) * 10) / 10, c: Math.round((p.co2_t ?? 0) * 10) / 10 });
      }
    }
  }
}
const out = [...seen.values()];
writeFileSync(path.join(here, "../data/buildings.js"), `window.BUILDINGS=${JSON.stringify(out)};\n`);
console.log(out.length, "footprints", "tiles", (x1 - x0 + 1) * (y1 - y0 + 1));
await fh.close();
