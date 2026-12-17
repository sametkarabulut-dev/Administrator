"""Bitlis il sınırı içindeki OSM ağaçlarını, yeşil alanları ve suları seçer. Bkz. LAND.md."""

import json
import sys
from pathlib import Path

import osmium
import shapely as sh
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parent
SOURCE = "https://download.openstreetmap.fr/extracts/europe/turkey/eastern_anatolia.osm.pbf"


def area_kind(tags):
    if tags.get("leisure") in ("park", "garden") or tags.get("landuse") in ("grass", "village_green", "recreation_ground"):
        return "park"
    if tags.get("natural") == "wood" or tags.get("landuse") == "forest":
        return "wood"
    if tags.get("natural") == "water" or tags.get("landuse") in ("reservoir", "basin") or tags.get("waterway") == "riverbank":
        return "water"


def properties(item, kind):
    tags = item.tags
    oid = "way/" + str(item.id)
    if item.is_area():
        oid = ("way/" if item.from_way() else "relation/") + str(item.orig_id())
    props = {"kind": kind, "osm": oid}
    if "name" in tags:
        props["name"] = tags["name"]
    if kind == "river":
        props["waterway"] = tags["waterway"]
        if tags.get("intermittent") == "yes" or tags.get("seasonal") == "yes":
            props["intermittent"] = True
        if tags.get("tunnel") or tags.get("covered") == "yes":
            props["covered"] = True
    if kind == "park":
        props["type"] = tags.get("leisure") or tags.get("landuse")
    if kind == "water" and "water" in tags:
        props["water"] = tags["water"]
    return props


def clipped(geom, province):
    if not geom.is_valid:
        geom = sh.make_valid(geom)
    if not province.intersects(geom):
        return
    # Önce koordinatları yuvarla, sonra tam hassasiyetle il sınırında kes.
    geom = sh.set_precision(sh.set_precision(geom, 1e-6), 0)
    if not province.covers(geom):
        geom = geom.intersection(province)
    geom = sh.orient_polygons(geom)
    parts = sh.get_parts(geom) if geom.geom_type in ("GeometryCollection", "MultiLineString") else [geom]
    for part in parts:
        if part.geom_type == "MultiPolygon" and len(part.geoms) == 1:
            part = part.geoms[0]
        if not part.is_empty and part.geom_type in ("Polygon", "MultiPolygon", "LineString"):
            yield part


def build(pbf, output):
    province = sh.from_geojson((ROOT / "boundary.geojson").read_text(encoding="utf8"))
    sh.prepare(province)
    original = json.loads((ROOT.parent / "city/trees.json").read_text(encoding="utf8"))
    trees, features = set(), []
    factory = osmium.geom.WKBFactory()
    osm = osmium.FileProcessor(pbf).with_areas()
    osm.with_filter(osmium.filter.KeyFilter("natural", "leisure", "landuse", "waterway"))
    for item in osm:
        tags = item.tags
        if item.is_node() and tags.get("natural") == "tree":
            point = (item.location.lon, item.location.lat)
            if sh.contains_xy(province, *point):
                trees.add(point)
            continue
        if item.is_area() and (kind := area_kind(tags)):
            geom = sh.from_wkb(factory.create_multipolygon(item))
        elif item.is_way() and tags.get("waterway") in ("river", "stream", "canal", "ditch", "drain") and tags.get("area") != "yes":
            kind = "river"
            try:
                geom = sh.from_wkb(factory.create_linestring(item.nodes))
            except osmium.InvalidLocationError:
                print("Eksik düğümlü su yolu atlandı", item.id)
                continue
        else:
            continue
        for part in clipped(geom, province):
            features.append({"type": "Feature", "properties": properties(item, kind), "geometry": mapping(part)})

    collection = {"type": "FeatureCollection", "source": SOURCE, "attribution": "© OpenStreetMap contributors, ODbL 1.0",
                  "timestamp": osm.header.get("osmosis_replication_timestamp"), "features": features}
    points = original + sorted(trees - set(map(tuple, original)))
    for name, data in [("landmarks.geojson", collection), ("trees.json", points)]:
        (output / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
        print(name, len(features) if data is collection else len(points))


if __name__ == "__main__":
    build(sys.argv[1], ROOT)
