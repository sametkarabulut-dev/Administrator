"""Dijkstra'yı üretimden bağımsız bir tüm çiftler hesabıyla denetle."""
from bisect import bisect_right
from math import inf

import pytest

from backend.risk import hourly, nearest
from backend.s1 import read


def expected_edges(roads, weather, hour, closures, s4):
    states = ["acik", "riskli", "kapali"]
    for road in roads:
        row = weather[road["hava_bolgesi"], hour]
        high = road["en_yuksek_rakim_m"] >= 1800
        points = [
            ["asfalt", "stabilize", "toprak"].index(road["tip"]),
            bisect_right([10, 30, 50], row["kar_cm"]),
            bisect_right([40, 60], row["ruzgar_kmh"]),
            high, row["sicaklik_c"] <= -10,
            s4 and high and hour not in range(6, 22),
            s4 and road["tip"] == "toprak" and row["sicaklik_c"] > 0,
        ]
        score = sum(points)
        manual = "kapali" if road["id"] in closures else road["durum"]
        status = states[max(states.index(manual), bisect_right([3, 5], score))]
        yield road["id"], (score, status)


def distances(nodes, edges):
    """Floyd–Warshall, O(V³) süre ve O(V²) bellek. Yalnızca testte çalışır."""
    d = {a: {b: 0 if a == b else inf for b in nodes} for a in nodes}
    for a, b, weight in edges.values():
        d[a][b] = d[b][a] = min(d[a][b], weight)
    for via in nodes:
        for a in nodes:
            for b in nodes:
                d[a][b] = min(d[a][b], d[a][via] + d[via][b])
    return d


@pytest.mark.parametrize("s1,s4", [(False, False), (True, False), (False, True), (True, True)])
def test_all_hours_sources_and_vehicles(s1, s4):
    locations = read("yerlesimler.json")
    places = locations["merkezler"] + [dict(p, hastane=False) for p in locations["koyler"]]
    nodes = [p["id"] for p in places]
    hospitals = {p["id"] for p in places if p["hastane"]}
    records = read("yollar.json")
    weather = {(w["ilce"], int(w["zaman"][11:13])): w for w in read("hava.json")}
    by_time = {(d, f"{h:02}:00"): w for (d, h), w in weather.items()}
    closures = set(read("S1_kapatma_listesi.json")["kapatilan_yollar"]) if s1 else set()
    data = {"history": [], "roads": records}
    assert (len(nodes), len(hospitals), len(records), len(weather)) == (23, 7, 30, 168)
    for hour in range(24):
        actual = hourly(data, f"{hour:02}:00", s1=s1, s4=s4, records=by_time)
        expected = dict(expected_edges(records, weather, hour, closures, s4))
        assert {r["id"]: (r["skor"], r["durum"]) for r in actual} == expected, hour
        for vehicle in ("standart", "4x4"):
            # İki kat maliyetle yarım birimleri tam sayı olarak karşılaştır.
            factors = {"acik": 2} if vehicle == "standart" else {"acik": 2, "riskli": 3}
            edges = {}
            for r in records:
                state = expected[r["id"]][1]
                if state in factors:
                    edges[r["id"]] = r["baslangic"], r["bitis"], r["uzunluk_km"] * factors[state]
            matrix = distances(nodes, edges)
            for source in nodes:
                case = (hour, vehicle, source)
                result = nearest(places, actual, source, vehicle)
                best = min(matrix[source][h] for h in hospitals)
                if best == inf:
                    assert result == {"durum": "ULAŞILAMAZ", "hedef": None,
                                      "maliyet": None, "yollar": []}, case
                    continue
                current, cost = source, 0
                for road_id in result["yollar"]:
                    a, b, weight = edges[road_id]
                    assert current in (a, b), case
                    current = b if current == a else a
                    cost += weight
                assert result["durum"] == "OK" and current == result["hedef"] in hospitals, case
                assert cost == best == result["maliyet"] * 2, case
