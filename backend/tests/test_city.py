import json
from pathlib import Path

CITY = Path(__file__).resolve().parents[2] / "shared/data/real/city"


def read(name):
    return json.loads((CITY / name).read_text(encoding="utf-8"))


def in_city(point):
    lon, lat = point
    return 42.01 <= lon <= 42.23 and 38.31 <= lat <= 38.54


def inside(point, ring):
    # Noktadan doğuya çizilen ışın sınırı tek sayıda kesiyorsa nokta içeridedir.
    x, y = point
    crossings = 0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            crossings += 1
    return crossings % 2 == 1


def test_city_references_and_bounds():
    buildings = read("buildings.geojson")["features"]
    ids = {building["id"] for building in buildings}
    assert len(ids) == len(buildings) == 8904
    for place in read("places.json"):
        assert set(place["buildings"]) <= ids, place["name"]
        assert in_city(place["point"]), place["name"]
        assert all(map(in_city, place.get("outline", []))), place["name"]
    assert all(map(in_city, read("trees.json")))


def test_hospital_campuses_and_dental_center():
    places = read("places.json")
    hospitals = [p for p in places if p["group"] == "Hastane"]
    assert sorted(p["name"] for p in hospitals) == ["Bitlis Devlet Hastanesi", "Tatvan Devlet Hastanesi"]
    dental = next(p for p in places if p["name"] == "Bitlis Ağız ve Diş Sağlığı Merkezi")
    assert dental["group"] == "Diş sağlığı" and dental["buildings"]
    for hospital in hospitals:
        ring = hospital["outline"]
        assert len(ring) >= 4 and ring[0] == ring[-1]
        assert hospital["buildings"] and inside(hospital["point"], ring)
        assert not inside(dental["point"], ring)


def test_emergency_roads_connect_on_tatvan_campus():
    campus = next(p["outline"] for p in read("places.json") if p["name"] == "Tatvan Devlet Hastanesi")
    roads = [r for r in read("streets.geojson")["features"]
             if r["properties"].get("service") == "emergency_access"]
    assert len(roads) == len({r["properties"]["osm"] for r in roads}) == 2
    endpoints = []
    for road in roads:
        assert road["geometry"]["type"] == "LineString"
        line = road["geometry"]["coordinates"]
        assert line[0] != line[-1] and all(inside(p, campus) for p in line)
        endpoints.append({tuple(line[0]), tuple(line[-1])})
    assert len(endpoints[0] & endpoints[1]) == 1
