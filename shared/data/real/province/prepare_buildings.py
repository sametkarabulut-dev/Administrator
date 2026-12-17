"""Bitlis ilindeki ek bina izlerini üretir. Girdi ve kullanım için buildings.md."""

import csv
import gzip
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import urlopen

import osmium
import shapely as shp

ROOT = Path(__file__).resolve().parent
TILES = {"122111033", "122111122", "122111123", "122111211",
         "122111213", "122111300", "122111301", "122111302"}
INDEX = "https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv"


def microsoft(cache, boundary):
    def fetch(name, url):
        path = cache / name
        if not path.exists():
            with urlopen(url, timeout=120) as response:
                path.write_bytes(response.read())
        return path

    index = fetch("dataset-links-nov.csv", INDEX)
    with index.open(encoding="utf-8-sig") as f:
        urls = {r["QuadKey"]: r["Url"] for r in csv.DictReader(f) if r["Location"] == "Turkey"}
    for key in sorted(TILES):
        url = urls[key].replace("bfppub.z5.web.core.windows.net/", "bfppub.blob.core.windows.net/%24web/")
        with gzip.open(fetch(f"{key}-nov.gz", url)) as stream:
            shapes = shp.from_geojson(stream.readlines())
        for shape in shapes[shp.covers(boundary, shapes)]:
            yield shape, {"source": "Microsoft"}


def openstreetmap(pbf, boundary):
    areas = osmium.FileProcessor(pbf).with_areas()
    areas.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
    areas.with_filter(osmium.filter.KeyFilter("building"))
    wkb = osmium.geom.WKBFactory()
    for item in areas:
        kind = item.tags["building"]
        if kind in {"no", "bridge"}:
            continue
        ref = ("way/" if item.from_way() else "relation/") + str(item.orig_id())
        props = {"source": "OSM", "osm": ref}
        if kind != "yes":
            props["kind"] = kind
        if name := item.tags.get("name"):
            props["name"] = name
        levels = item.tags.get("building:levels", "")
        if levels.isdecimal() and int(levels) > 0:
            props["levels"] = int(levels)
        for shape in shp.from_wkb(wkb.create_multipolygon(item)).geoms:
            if boundary.covers(shape):
                yield shape, props


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def build(pbf, cache):
    boundary = shp.from_geojson((ROOT / "boundary.geojson").read_text(encoding="utf-8"))
    shp.prepare(boundary)
    city = json.loads((ROOT.parent / "city/buildings.geojson").read_text(encoding="utf-8"))["features"]
    fixed = [shp.geometry.shape(f["geometry"]) for f in city]
    candidates = list(openstreetmap(pbf, boundary))
    candidates.extend(microsoft(cache, boundary))
    shapes, props = zip(*candidates)
    shapes = shp.orient_polygons(shp.transform(shapes, lambda xy: xy.round(6)))

    # Önce merkez, sonra OSM, en son Microsoft. Ortak duvara izin verilir.
    tree = shp.STRtree(fixed + list(shapes))
    used = set(range(len(fixed)))
    blocks = defaultdict(list)
    sources = Counter()
    next_id = 9001
    for index, (shape, tags) in enumerate(zip(shapes, props), start=len(fixed)):
        if not shape.is_valid or shape.is_empty or not boundary.covers(shape):
            continue
        lon, lat = shape.exterior.coords[0]
        area = shape.area * 111132 * 111320 * math.cos(math.radians(lat))
        if area < 4 or any(j in used and shape.relate_pattern(tree.geometries[j], "T********")
                           for j in tree.query(shape)):
            continue
        used.add(index)
        key = f"{math.floor(lon * 8)}-{math.floor(lat * 8)}"
        blocks[key].append({"type": "Feature", "id": next_id, "properties": {**tags, "area": round(area)},
                            "geometry": shp.geometry.mapping(shape)})
        sources[tags["source"]] += 1
        next_id += 1

    folder = ROOT / "blocks"
    folder.mkdir(exist_ok=True)
    for key, features in sorted(blocks.items()):
        write_json(folder / f"{key}.geojson", {"type": "FeatureCollection", "features": features})
    write_json(folder / "index.json", {k: len(v) for k, v in sorted(blocks.items())})
    print(len(blocks), "dosya,", sources.total(), "yeni bina izi", dict(sources))


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
