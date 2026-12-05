"""Build web/public/data/oakville.pmtiles (layers `buildings` and `grid`, see docs/CONTRACTS.md "Map tiles").

Run: uv run python build.py      (downloads are cached in data/raw/; delete a file there to re-download it)
"""

import json
import math
import re
import subprocess
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer

HERE = Path(__file__).parent
RAW, BUILD = HERE / "raw", HERE / "build"
OUT = HERE.parent / "web" / "public" / "data" / "oakville.pmtiles"
WIDE_OUT = OUT.with_name("oakville-wide.pmtiles")
UA = {"User-Agent": "ac0rn-data-pipeline/0.1 (https://github.com/sickpancake/ac0rn)"}
BBOX = (-79.81, 43.37, -79.62, 43.53)  # Oakville town extent from the ArcGIS layer, rounded out
ARCGIS = "https://services5.arcgis.com/QJebCdoMf4PF8fJP/arcgis/rest/services/Buildings3D/FeatureServer/0/query"
OVERPASS = "https://overpass-api.de/api/interpreter"
STOREY_M = 3.5  # floor-to-floor height incl. roof allowance, used to convert height <-> floors
DEFAULT_FLOORS, DEFAULT_H = 2, 7.0
CELL_M = 250
TO_UTM = Transformer.from_crs(4326, 32617, always_xy=True)  # UTM 17N, metres
TO_WGS = Transformer.from_crs(32617, 4326, always_xy=True)

# OSM building=* / Overture class -> contract business type. Houses stay "unknown".
BUILDING_USE = {
    "office": "office", "retail": "retail", "supermarket": "grocery", "hotel": "hotel",
    "warehouse": "warehouse", "industrial": "manufacturing", "manufacture": "manufacturing", "factory": "manufacturing",
    "apartments": "multifamily_residential", "terrace": "multifamily_residential", "dormitory": "multifamily_residential",
    "commercial": "other", "school": "other", "college": "other", "university": "other", "kindergarten": "other",
    "church": "other", "mosque": "other", "temple": "other", "synagogue": "other", "religious": "other",
    "hospital": "other", "civic": "other", "public": "other", "government": "other", "fire_station": "other",
    "train_station": "other", "sports_centre": "other", "sports_hall": "other", "service": "other",
}
OVERTURE_SUBTYPE_USE = {"education": "other", "religious": "other", "civic": "other", "medical": "other",
                        "industrial": "manufacturing", "commercial": "other", "entertainment": "other", "transportation": "other"}
AMENITY_USE = {"restaurant": "restaurant", "fast_food": "restaurant", "cafe": "restaurant", "pub": "restaurant", "bar": "restaurant",
               "bank": "office", "place_of_worship": "other", "school": "other", "hospital": "other", "clinic": "other"}
GROCERY_SHOPS = {"supermarket", "convenience", "greengrocer", "butcher", "bakery"}
UNHEATED = {"garage", "garages", "shed", "carport", "roof", "parking", "outbuilding", "shelter", "barn", "greenhouse", "hut", "kiosk"}


def get(url: str, data: dict | None = None) -> bytes:
    body = urllib.parse.urlencode(data).encode() if data else None
    return urllib.request.urlopen(urllib.request.Request(url, body, UA), timeout=300).read()


def download() -> None:
    RAW.mkdir(exist_ok=True)
    oak = RAW / "oakville"
    oak.mkdir(exist_ok=True)
    total = json.loads(get(ARCGIS + "?where=1%3D1&returnCountOnly=true&f=json"))["count"]
    for off in range(0, total, 2000):
        p = oak / f"page_{off:06d}.geojson"
        if not p.exists():
            q = {"where": "1=1", "outFields": "id", "outSR": 4326, "orderByFields": "OBJECTID", "f": "geojson",
                 "resultOffset": off, "resultRecordCount": 2000}
            p.write_bytes(get(ARCGIS + "?" + urllib.parse.urlencode(q)))
            print("oakville", off, "/", total)
    if not (RAW / "osm_buildings.json").exists():
        s, w, n, e = BBOX[1], BBOX[0], BBOX[3], BBOX[2]
        q = f'[out:json][timeout:240];way["building"]({s},{w},{n},{e});out tags geom;'
        (RAW / "osm_buildings.json").write_bytes(get(OVERPASS, {"data": q}))
    if not (RAW / "overture_buildings.geojsonseq").exists():
        subprocess.run(["overturemaps", "download", "--bbox=" + ",".join(map(str, BBOX)), "-f", "geojsonseq",
                        "--type=building", "-o", str(RAW / "overture_buildings.geojsonseq")], check=True)


def to_utm(geoms):
    return shapely.transform(geoms, lambda xy: np.column_stack(TO_UTM.transform(xy[:, 0], xy[:, 1])))


def best_match(a, b) -> np.ndarray:
    """For each polygon in a, the index of the b polygon it overlaps most (>= 30% of the smaller one), or -1."""
    ia, ib = shapely.STRtree(b).query(a, predicate="intersects")
    inter = shapely.area(shapely.intersection(a[ia], b[ib], grid_size=0.01))
    ratio = inter / np.minimum(shapely.area(a[ia]), shapely.area(b[ib])).clip(1e-9)
    out = np.full(len(a), -1)
    best = np.zeros(len(a))
    for i, j, r in zip(ia[ratio >= 0.3], ib[ratio >= 0.3], ratio[ratio >= 0.3]):
        if r > best[i]:
            best[i], out[i] = r, j
    return out


def num(v) -> float | None:
    m = re.match(r"\s*(\d+(?:\.\d+)?)", str(v)) if v is not None else None
    return float(m.group(1)) if m and float(m.group(1)) > 0 else None


def load():
    feats = [f for p in sorted((RAW / "oakville").glob("page_*.geojson")) for f in json.loads(p.read_text())["features"]
             if f["geometry"]]  # 38 of 71,624 rows have no geometry
    oak_ids = [str(f["properties"]["id"]) for f in feats]
    oak = to_utm(np.array([shapely.make_valid(shapely.geometry.shape(f["geometry"])) for f in feats], dtype=object))

    osm = [e for e in json.loads((RAW / "osm_buildings.json").read_text())["elements"] if len(e.get("geometry", [])) >= 4]
    osm_g = to_utm(np.array([shapely.make_valid(shapely.Polygon([(p["lon"], p["lat"]) for p in e["geometry"]])) for e in osm], dtype=object))

    ov_props, ov_g = [], []
    for line in open(RAW / "overture_buildings.geojsonseq"):
        f = json.loads(line)
        ov_props.append(f["properties"])
        ov_g.append(shapely.make_valid(shapely.geometry.shape(f["geometry"])))
    return oak_ids, oak, [e["tags"] for e in osm], osm_g, ov_props, to_utm(np.array(ov_g, dtype=object))


def guess_use(tags: dict, ov: dict) -> tuple[str, bool]:
    """(contract use, unheated) from OSM tags, falling back to Overture class/subtype."""
    b = tags.get("building") or ov.get("class") or ""
    if tags.get("shop") in GROCERY_SHOPS:
        return "grocery", False
    if tags.get("amenity") in AMENITY_USE:
        return AMENITY_USE[tags["amenity"]], False
    if tags.get("tourism") in ("hotel", "motel"):
        return "hotel", False
    if b in BUILDING_USE:
        return BUILDING_USE[b], False
    if tags.get("shop"):
        return "retail", False
    if b in UNHEATED or ov.get("subtype") == "outbuilding":
        return "unknown", True
    return OVERTURE_SUBTYPE_USE.get(ov.get("subtype"), "unknown"), False


def main() -> None:
    download()
    intensity = {k: v["kg_co2e_per_m2"] for k, v in json.loads((HERE / "intensity_by_use.json").read_text()).items()}
    oak_ids, oak, osm_tags, osm_g, ov_props, ov_g = load()
    print(f"oakville {len(oak)}, osm {len(osm_g)}, overture {len(ov_g)}")
    m_osm, m_ov = best_match(oak, osm_g), best_match(oak, ov_g)

    BUILD.mkdir(exist_ok=True)
    cells: dict[tuple[int, int], list] = defaultdict(lambda: [0.0, 0])
    stats, uses = Counter(), Counter()
    cen = shapely.centroid(oak)
    cen_ll = np.column_stack(TO_WGS.transform(shapely.get_x(cen), shapely.get_y(cen)))
    with open(BUILD / "buildings.geojsonseq", "w") as out:
        for i, bid in enumerate(oak_ids):
            tags = osm_tags[m_osm[i]] if m_osm[i] >= 0 else {}
            ov = ov_props[m_ov[i]] if m_ov[i] >= 0 else {}
            h_osm, lv_osm = num(tags.get("height")), num(tags.get("building:levels"))
            h_ov, lv_ov = num(ov.get("height")), num(ov.get("num_floors"))
            if h_osm or lv_osm:
                h, lv, src = h_osm or lv_osm * STOREY_M, lv_osm, "osm"
            elif h_ov or lv_ov:
                h, lv, src = h_ov or lv_ov * STOREY_M, lv_ov, "overture"
            else:
                h, lv, src = DEFAULT_H, DEFAULT_FLOORS, "default"
            floors = int(lv) if lv else max(1, int(h // STOREY_M))
            use, unheated = guess_use(tags, ov)
            area = float(shapely.area(oak[i]))
            kg_m2 = intensity["_unheated" if unheated else use]
            co2 = area * floors * kg_m2 / 1000
            stats[src] += 1
            uses[use] += 1
            x, y = shapely.get_x(cen[i]), shapely.get_y(cen[i])
            c = cells[(math.floor(x / CELL_M), math.floor(y / CELL_M))]
            c[0] += co2
            c[1] += 1
            geom = shapely.geometry.mapping(shapely.transform(oak[i], lambda xy: np.column_stack(TO_WGS.transform(xy[:, 0], xy[:, 1]))))
            props = {"id": bid, "area_m2": round(area), "floors": floors, "h": round(h, 1), "h_src": src, "use": use,
                     "co2_t": round(co2, 1), "kg_m2": kg_m2}
            out.write(json.dumps({"type": "Feature", "properties": props, "geometry": geom}, separators=(",", ":")) + "\n")
            stats["co2_t"] += co2

    with open(BUILD / "grid.geojsonseq", "w") as out:
        for (cx, cy), (co2, n) in cells.items():
            xs, ys = TO_WGS.transform([cx * CELL_M, (cx + 1) * CELL_M, (cx + 1) * CELL_M, cx * CELL_M],
                                      [cy * CELL_M, cy * CELL_M, (cy + 1) * CELL_M, (cy + 1) * CELL_M])
            ring = [[round(a, 6), round(b, 6)] for a, b in zip(xs, ys)]
            geom = {"type": "Polygon", "coordinates": [ring + ring[:1]]}
            out.write(json.dumps({"type": "Feature", "properties": {"co2_t": round(co2), "n": n}, "geometry": geom}) + "\n")

    n = len(oak_ids)
    print(f"heights: osm {stats['osm']} ({stats['osm'] / n:.1%}), overture {stats['overture']} ({stats['overture'] / n:.1%}), "
          f"default {stats['default']} ({stats['default'] / n:.1%})")
    print("uses:", dict(uses.most_common()))
    print(f"total estimated building CO2: {stats['co2_t'] / 1e6:.3f} Mt CO2e/yr, grid cells {len(cells)}")
    tiles()


def tiles() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    common = ["tippecanoe", "--force", "-q", "--detect-shared-borders"]
    subprocess.run(common + ["-o", str(BUILD / "buildings.pmtiles"), "-l", "buildings", "-Z13", "-z16", "--full-detail=12",
                             "--low-detail=10", "--no-tiny-polygon-reduction", "--no-tile-size-limit", "--no-feature-limit", "-P",
                             str(BUILD / "buildings.geojsonseq")], check=True)
    # Wide views use larger real footprints to keep tile decoding and drawing lightweight.
    subprocess.run(common + ["-o", str(WIDE_OUT), "-l", "buildings", "-Z11", "-z12",
                             "--full-detail=11", "--drop-densest-as-needed", "--maximum-tile-bytes=150000",
                             "--no-tiny-polygon-reduction", "-j", '{"buildings":[">=","area_m2",200]}', "-P",
                             str(BUILD / "buildings.geojsonseq")], check=True)
    subprocess.run(common + ["-o", str(BUILD / "grid.pmtiles"), "-l", "grid", "-Z9", "-z13", "-P",
                             str(BUILD / "grid.geojsonseq")], check=True)
    attribution = ('Buildings © Town of Oakville (Open Government Licence); © OpenStreetMap contributors; '
                   '© Overture Maps Foundation; © OpenMapTiles')
    subprocess.run(["tile-join", "--force", "-q", "--no-tile-size-limit", "-A", attribution, "-n", "ac0rn Oakville buildings",
                    "-o", str(OUT), str(BUILD / "buildings.pmtiles"), str(BUILD / "grid.pmtiles")], check=True)
    for path in (OUT, WIDE_OUT):
        print(f"{path}: {path.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
