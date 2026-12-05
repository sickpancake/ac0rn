// Reads one building's town estimate straight from the map tiles, so the dashboard can compare it with real bills.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { loadArchive } from "@/components/map/map-style";

/** How the town-wide number was made (data/README.md): floor area times an average intensity for the building's use. */
export const TOWN_SOURCE =
  "Town estimate: Town of Oakville building footprint × floors × the average fuel and electricity intensity for that use (NRCan Comprehensive Energy Use Database, Ontario, 2022)";

const tileOf = (lng: number, lat: number, z: number): [x: number, y: number] => {
  const n = 2 ** z;
  const rad = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n)];
};

/**
 * The town's estimated tonnes CO2e a year for a building, or null when it can't be read: the tiles are missing
 * (only the built-in sample is there), the building isn't in them, or the browser is offline.
 */
export async function townEstimate(buildingId: string, lng: number, lat: number, signal: AbortSignal): Promise<number | null> {
  try {
    const { archive, header, sample } = await loadArchive(signal);
    if (sample) return null;
    const z = header.maxZoom;
    const [x, y] = tileOf(lng, lat, z);
    // The business's point is inside its building, so the tile under it normally has it; the neighbours cover an edge case.
    const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dy] of around) {
      const tile = await archive.getZxy(z, x + dx, y + dy, signal);
      if (!tile) continue;
      const layer = new VectorTile(new PbfReader(new Uint8Array(tile.data))).layers.buildings;
      for (let i = 0; i < (layer?.length ?? 0); i++) {
        const props = layer.feature(i).properties;
        if (String(props.id) !== buildingId) continue;
        const t = Number(props.co2_t);
        return Number.isFinite(t) && t > 0 ? t : null;
      }
    }
  } catch {
    // shortcut: the comparison is a nice-to-have, so any failure just hides it.
  }
  return null;
}
