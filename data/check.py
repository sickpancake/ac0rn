"""Check both Oakville tile archives against docs/CONTRACTS.md. Run: uv run python check.py"""

import json
import subprocess
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).parent.parent / "web" / "public" / "data" / "oakville.pmtiles"
WIDE_OUT = OUT.with_name("oakville-wide.pmtiles")
EXPECTED = 71_624
BUILDING_PROPS = {"id", "area_m2", "floors", "h", "h_src", "use", "co2_t", "kg_m2"}
USES = {"office", "retail", "restaurant", "grocery", "warehouse", "manufacturing", "multifamily_residential", "hotel",
        "property_owner", "other", "unknown"}


def decode(*args: str, archive: Path = OUT):
    p = subprocess.run(["tippecanoe-decode", *args, str(archive)], capture_output=True, text=True, check=True)
    return p.stdout


def main() -> None:
    size_mb = OUT.stat().st_size / 1e6
    assert size_mb < 25, size_mb
    print(f"file: {OUT.name}, {size_mb:.2f} MB")

    stats = json.loads(decode("--stats"))
    zooms, biggest = defaultdict(set), defaultdict(int)
    for t in stats:
        for layer in t["layers"]:
            zooms[layer].add(t["zoom"])
            biggest[(layer, t["zoom"])] = max(biggest[(layer, t["zoom"])], t["bytes"])
    assert set(zooms) == {"buildings", "grid"}, zooms.keys()
    assert zooms["buildings"] == set(range(13, 17)), zooms["buildings"]
    assert zooms["grid"] == {9, 10, 11, 12, 13}, zooms["grid"]
    for layer in ("buildings", "grid"):
        print(f"layer {layer}: zooms {min(zooms[layer])}-{max(zooms[layer])}, biggest tile per zoom (KB):",
              {z: round(b / 1024) for (l, z), b in sorted(biggest.items()) if l == layer})

    wide_stats = json.loads(decode("--stats", archive=WIDE_OUT))
    assert {tile["zoom"] for tile in wide_stats} == {11, 12}, wide_stats
    wide_footprints = decode("-c", "-Z11", "-z12", "-l", "buildings", archive=WIDE_OUT).splitlines()
    assert wide_footprints
    for line in wide_footprints:
        footprint = json.loads(line.rstrip(","))
        assert footprint["geometry"]["type"] in {"Polygon", "MultiPolygon"}, footprint
        assert footprint["properties"]["area_m2"] >= 200, footprint

    buildings, h_src = {}, defaultdict(int)
    for line in decode("-c", "-z16", "-Z16", "-l", "buildings").splitlines():
        f = json.loads(line.rstrip(","))
        p = f["properties"]
        assert set(p) == BUILDING_PROPS, p
        assert isinstance(p["id"], str) and isinstance(p["floors"], int), p
        assert p["h"] > 0 and p["co2_t"] >= 0 and p["kg_m2"] >= 0 and p["area_m2"] >= 0 and p["floors"] >= 1, p
        assert p["h_src"] in {"osm", "overture", "default"} and p["use"] in USES, p
        buildings[p["id"]] = p  # a building cut by a tile edge appears in each tile; count it once
    n = len(buildings)
    assert abs(n - EXPECTED) / EXPECTED < 0.01, n
    for p in buildings.values():
        h_src[p["h_src"]] += 1
    co2 = sum(p["co2_t"] for p in buildings.values())
    print(f"buildings: {n} unique ids at z16 ({n / EXPECTED:.2%} of {EXPECTED}), all h > 0, co2_t >= 0, properties match")
    print("height source:", {k: f"{v} ({v / n:.1%})" for k, v in sorted(h_src.items())})
    print(f"total estimated CO2: {co2 / 1e6:.3f} Mt CO2e/yr")

    cells = [json.loads(line.rstrip(","))["properties"] for line in decode("-c", "-z9", "-Z9", "-l", "grid").splitlines()]
    assert all(set(c) == {"co2_t", "n"} and c["co2_t"] >= 0 and c["n"] >= 1 for c in cells)
    # grid counts every input footprint, incl. sub-0.1 m2 slivers that tippecanoe drops from the z16 tiles
    assert n <= sum(c["n"] for c in cells) <= EXPECTED, (sum(c["n"] for c in cells), n)
    print(f"grid: {len(cells)} cells at z9, sum n = {sum(c['n'] for c in cells)}, sum co2_t = {sum(c['co2_t'] for c in cells) / 1e6:.3f} Mt")
    print("OK")


if __name__ == "__main__":
    main()
