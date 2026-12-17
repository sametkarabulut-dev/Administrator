import json
import math
from itertools import product
from pathlib import Path
from struct import unpack_from

ROOT = Path(__file__).resolve().parents[2] / "shared/data/real/province"
WEST, SOUTH, EAST, NORTH = 41.44, 37.91, 43.26, 39.08


def read(name):
    return json.loads((ROOT / name).read_bytes())


def in_bounds(point):
    x, y = point
    return WEST <= x <= EAST and SOUTH <= y <= NORTH


def cell(point):
    # Merkezle aynı 0,01 derecelik hücrede yol ve bina arıyoruz.
    return round(point[0], 2), round(point[1], 2)


def test_building_blocks_and_ids():
    index = read("blocks/index.json")
    assert set(index) == {p.stem for p in (ROOT / "blocks").glob("*.geojson")}
    city = read("../city/buildings.geojson")["features"]
    ids = {f["id"] for f in city}
    cells = {cell(f["geometry"]["coordinates"][0][0]) for f in city}
    for key, count in index.items():
        buildings = read(f"blocks/{key}.geojson")["features"]
        assert len(buildings) == count > 0
        for f in buildings:
            assert isinstance(f["id"], int) and f["id"] >= 9001 and f["id"] not in ids
            ids.add(f["id"])
            assert f["geometry"]["type"] == "Polygon" and f["properties"]["area"] > 0
            x, y = f["geometry"]["coordinates"][0][0]
            assert key == f"{int(x * 8)}-{int(y * 8)}"
            cells.add(cell((x, y)))
    assert len(ids) == len(city) + sum(index.values()) == 87982
    assert all(cell(p["point"]) in cells for p in read("locations.json") if p["kind"] == "center")


def test_districts_locations_and_roads():
    names = {f["properties"]["name"] for f in read("districts.geojson")["features"]}
    assert names == {"Bitlis Merkez", "Adilcevaz", "Ahlat", "Güroymak", "Hizan", "Mutki", "Tatvan"}
    places = read("locations.json")
    assert len({p["osm"] for p in places}) == len(places)
    assert all(p["name"].strip().lower() not in {"", "mezra", "mahalle"} and
               p["district"] in names and in_bounds(p["point"]) for p in places)
    centers = [p for p in places if p["kind"] == "center"]
    assert len(centers) == 7 and {p["district"] for p in centers} == names
    assert {p["district"] for p in places if p["kind"] == "village"} == names
    assert sum(p["kind"] == "village" for p in places) == 356
    assert sum(p["kind"] == "hamlet" for p in places) == 79
    cells = set()
    roads = read("roads.geojson")["features"]
    assert len(roads) == 6449
    for road in roads:
        line = road["geometry"]
        assert line["type"] == "LineString" and len(line["coordinates"]) >= 2
        assert road["properties"]["highway"] and all(map(in_bounds, line["coordinates"]))
        cells.add(cell(line["coordinates"][0]))
    assert all(cell(p["point"]) in cells for p in centers)


def test_trees_and_landmarks():
    trees = read("trees.json")
    assert len(set(map(tuple, trees))) == len(trees) == 267
    assert all(map(in_bounds, trees))
    assert set(map(tuple, read("../city/trees.json"))) <= set(map(tuple, trees))
    kinds = {f["properties"]["kind"] for f in read("landmarks.geojson")["features"]}
    assert {"park", "river", "wood", "water"} <= kinds


def test_land_and_elevation_tile_coverage():
    for zoom in range(8, 13):
        n = 2 ** zoom
        left, right = (int((lon + 180) / 360 * n) for lon in (WEST, EAST))
        top, bottom = (int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) * n / 2)
                       for lat in (NORTH, SOUTH))
        for x, y in product(range(left, right + 1), range(top, bottom + 1)):
            for folder, size in (("land", 512), ("../city/terrain", 256)):
                path = ROOT / folder / f"{zoom}/{x}/{y}.png"
                with path.open("rb") as f:
                    header = f.read(24)
                    f.seek(-8, 2)
                    assert f.read(4) == b"IEND", path
                assert header.startswith(b"\x89PNG\r\n\x1a\n"), path
                assert unpack_from(">II", header, 16) == (size, size), path
