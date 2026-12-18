"""15 Ocak 2027 · Saatlik risk ve hastane rotaları."""
import heapq
import re
from typing import Literal

from fastapi import APIRouter, HTTPException

from .night import night_points
from .road import road_status
from .s1 import read
from .store import snapshot
from .weather import WEATHER, latest

router = APIRouter(prefix="/api")
Vehicle = Literal["standart", "4x4"]
STORM = read("S1_kapatma_listesi.json")
NOTICE = STORM["kaynak"] + " · " + STORM["yayin_zamani"]


def hour(value):
    if not re.fullmatch(r"(?:[01]?[0-9]|2[0-3])(?::00)?", value):
        raise HTTPException(400, "Saat 00 ile 23 arasında tam saat olmalı")
    return value.split(":")[0].zfill(2) + ":00"


@router.get("/hava")
def weather(ilce: str, saat: str):
    record = latest()[0].get((ilce, hour(saat)))
    if not record:
        raise HTTPException(404, "Hava bölgesi bulunamadı")
    return record


def risk(road, w, *, s4=False):
    points = {
        "tip": {"asfalt": 0, "stabilize": 1, "toprak": 2}[road["tip"]],
        "kar": sum(w["kar_cm"] >= t for t in (10, 30, 50)),
        "ruzgar": sum(w["ruzgar_kmh"] >= t for t in (40, 60)),
        "rakim": int(road["en_yuksek_rakim_m"] >= 1800),
        "buzlanma": int(w["sicaklik_c"] <= -10),
    }
    if s4:
        hour_of_day = int(w["zaman"][11:13])
        points["gece"] = night_points(road["en_yuksek_rakim_m"], hour_of_day)
        points["camur"] = int(road["tip"] == "toprak" and w["sicaklik_c"] > 0)
    score = sum(points.values())
    status = road_status(score, road["durum"])
    return {**road, "manuel": road["durum"], "durum": status, "skor": score,
            "puanlar": points, "hava": w}


def hourly(data, time, s1=False, records=None, *, s4=False):
    if records is None:
        records, _ = latest()
    # Geçmiş en yeniden başlar. Sonraki yetkili kayıtlarını geri alma.
    changes = {}
    for change in data["history"]:
        changes.setdefault(change["road_id"], change)
    roads = []
    for road in data["roads"]:
        last = changes.get(road["id"])
        if last and last["actor"] == "AKOM" and last["reason"] == NOTICE and not s1:
            road = {**road, "durum": last["previous"]}
        if s1 and road["id"] in STORM["kapatilan_yollar"]:
            road = {**road, "durum": "kapali"}
        roads.append(risk(road, records[road["hava_bolgesi"], time], s4=s4))
    return roads


def nearest(places, roads, source, vehicle):
    """Dijkstra. İlk kesinleşen hastane en düşük maliyeti verir."""
    hospitals = {p["id"] for p in places if p["hastane"]}
    graph = {p["id"]: [] for p in places}
    if source not in graph:
        raise HTTPException(404, "Yerleşim bulunamadı")
    for r in roads:
        if r["durum"] == "kapali" or (vehicle == "standart" and r["durum"] == "riskli"):
            continue
        a, b = r["baslangic"], r["bitis"]
        cost = r["uzunluk_km"] * (1.5 if r["durum"] == "riskli" else 1)
        graph[a].append((b, cost, r["id"]))
        graph[b].append((a, cost, r["id"]))

    queue = [(0, source)]
    best, previous = {source: 0}, {}
    while queue:
        cost, node = heapq.heappop(queue)
        if cost != best[node]:
            continue
        if node in hospitals:
            target, path = node, []
            while node != source:
                node, road_id = previous[node]
                path.append(road_id)
            return {"durum": "OK", "hedef": target, "maliyet": cost, "yollar": path[::-1]}
        for neighbor, weight, road_id in graph[node]:
            new = cost + weight
            if new < best.get(neighbor, float("inf")):
                best[neighbor] = new
                previous[neighbor] = node, road_id
                heapq.heappush(queue, (new, neighbor))
    return {"durum": "ULAŞILAMAZ", "hedef": None, "maliyet": None, "yollar": []}


@router.get("/risk")
def risks(saat: str, s1: bool = False, s4: bool = False):
    return hourly(snapshot(latest_only=True), hour(saat), s1, s4=s4)


@router.get("/rota")
def route(kaynak: str, arac: Vehicle, saat: str, s1: bool = False, s4: bool = False):
    data = snapshot(latest_only=True)
    roads = hourly(data, hour(saat), s1, s4=s4)
    return nearest(data["settlements"], roads, kaynak, arac)


@router.get("/modul2")
def dashboard(kaynak: str, arac: Vehicle, saat: str, s1: bool = False, s4: bool = False):
    data = snapshot(latest_only=True)
    records, status = latest()
    roads = hourly(data, hour(saat), s1, records, s4=s4)
    places = data["settlements"]
    return {"settlements": places, "roads": roads, "route": nearest(places, roads, kaynak, arac),
            "hava_verisi": status}
