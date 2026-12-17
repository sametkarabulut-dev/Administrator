"""Bitlis ilinin OSM yollarını, yer adlarını ve sınırlarını üretir. Bkz. roads.md."""

import json
import sys
from pathlib import Path

import osmium
import shapely as shp

ROOT = Path(__file__).resolve().parent
SOURCE = "https://download.openstreetmap.fr/extracts/europe/turkey/eastern_anatolia.osm.pbf"
BITLIS = 223441
ROADS = {
    "motorway", "trunk", "primary", "secondary", "tertiary", "motorway_link",
    "trunk_link", "primary_link", "secondary_link", "tertiary_link", "road",
    "unclassified", "residential", "living_street", "service", "track", "busway",
}
PLACES = {"city", "town", "village", "hamlet", "suburb", "neighbourhood", "isolated_dwelling"}
WKB = osmium.geom.WKBFactory()


def write(filename, data):
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (ROOT / filename).write_text(text + "\n", encoding="utf-8", newline="\n")


def feature(shape, properties):
    return {"type": "Feature", "properties": properties, "geometry": shp.geometry.mapping(shape)}


def boundaries(pbf):
    areas = osmium.FileProcessor(pbf).with_areas().with_filter(osmium.filter.KeyFilter("boundary"))
    ids = []
    centers, polygons = {}, {}
    for item in areas:
        if item.is_relation():
            if item.id == BITLIS:
                ids = [m.ref for m in item.members if m.role == "subarea"]
            if item.tags.get("admin_level") == "6":
                refs = {m.role: m.ref for m in item.members if m.type == "n"}
                centers[item.id] = refs.get("admin_centre", refs.get("label"))
        elif item.is_area() and not item.from_way() and item.tags.get("admin_level") in {"4", "6"}:
            shape = shp.orient_polygons(shp.from_wkb(WKB.create_multipolygon(item)))
            if len(shape.geoms) == 1:
                shape = shape.geoms[0]
            polygons[item.orig_id()] = (item.tags["name"], shape)

    name, region = polygons[BITLIS]
    districts = {i: polygons[i] for i in ids}
    assert region.is_valid and len(districts) == 7
    assert all(area.is_valid and region.covers(area) for _, area in districts.values())
    shp.prepare(region)
    for _, area in districts.values():
        shp.prepare(area)
    return name, region, districts, {centers[i] for i in ids}


def build(pbf):
    name, region, districts, centers = boundaries(pbf)
    # Kesişim hesabındaki ondalık hatayı gidermek için sınırı yaklaşık 0,01 mm içe al.
    clip = region.buffer(-1e-10)
    items = osmium.FileProcessor(pbf).with_areas()
    items.with_filter(osmium.filter.KeyFilter("highway", "place", "amenity", "healthcare"))
    meta = {"source": SOURCE, "timestamp": items.header.get("osmosis_replication_timestamp"),
            "attribution": "© OpenStreetMap contributors (ODbL) https://www.openstreetmap.org/copyright"}
    roads, places = [], []

    def add_place(item, point, kind, ref):
        label = item.tags.get("name", "").strip()
        if label.lower() not in {"", "mezra", "mahalle"} and region.covers(point):
            district, = [d for d, area in districts.values() if area.covers(point)]
            places.append({"name": label, "kind": kind, "district": district,
                           "point": [point.x, point.y], "osm": ref})

    for item in items:
        tags = item.tags
        if item.is_way() and tags.get("highway") in ROADS and tags.get("area") != "yes":
            try:
                line = shp.from_wkb(WKB.create_linestring(item))
            except osmium.InvalidLocationError:
                # Bazı bölgesel kesitlerde uzak sınır yollarının düğümleri eksik.
                if any(n.location.valid() and shp.intersects_xy(region, n.lon, n.lat) for n in item.nodes):
                    raise
                continue
            if not region.intersects(line):
                continue
            fields = ("highway", "name", "ref", "bridge", "tunnel", "service", "access", "surface", "oneway")
            props = {"osm": f"way/{item.id}", **{k: tags[k] for k in fields if k in tags}}
            if tags.get("tunnel") == "yes" or tags.get("covered") == "yes":
                props["covered"] = True
            clipped = line if region.covers(line) else clip.intersection(line)
            for part in shp.get_parts(clipped):
                if part.geom_type == "LineString" and part.length > 0:
                    roads.append(feature(part, props))
        elif item.is_node() and tags.get("place") in PLACES:
            kind = "center" if item.id in centers else tags["place"]
            add_place(item, shp.Point(item.location.lon, item.location.lat), kind, f"node/{item.id}")
        elif "hospital" in (tags.get("amenity"), tags.get("healthcare")):
            if item.is_area():
                area = shp.from_wkb(WKB.create_multipolygon(item))
                ref = ("way/" if item.from_way() else "relation/") + str(item.orig_id())
                add_place(item, area.representative_point(), "hospital", ref)
            elif item.is_node():
                add_place(item, shp.Point(item.location.lon, item.location.lat), "hospital", f"node/{item.id}")

    assert roads and {p["district"] for p in places if p["kind"] == "center"} == {d for d, _ in districts.values()}
    features = [feature(area, {"name": d, "osm": f"relation/{i}"}) for i, (d, area) in districts.items()]
    write("boundary.geojson", {**feature(region, {"name": name, "osm": f"relation/{BITLIS}"}), **meta})
    write("districts.geojson", {"type": "FeatureCollection", **meta, "features": features})
    write("roads.geojson", {"type": "FeatureCollection", **meta, "features": roads})
    write("locations.json", places)
    print(meta["timestamp"], len(roads), "yol kesimi,", len(places), "konum")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
