from fastapi import APIRouter, Body, HTTPException

from . import store

router = APIRouter(prefix="/api")


@router.get("/operations")
def operations():
    return store.snapshot()


@router.get("/settlements/{place_id}")
def settlement_detail(place_id: str):
    data = store.snapshot()
    places = {s["id"]: s for s in data["settlements"]}
    if place_id not in places:
        raise HTTPException(404, "Yerleşim bulunamadı")
    roads = [r for r in data["roads"] if place_id in (r["baslangic"], r["bitis"])]
    endpoints = {end for road in roads for end in (road["baslangic"], road["bitis"])}
    neighbors = [place for key, place in places.items() if key in endpoints and key != place_id]
    return {"settlement": places[place_id], "roads": roads, "neighbors": neighbors}


@router.get("/roads/{road_id}")
def road_detail(road_id: str):
    road = store.get_road(road_id)
    if road is None:
        raise HTTPException(404, "Yol bulunamadı")
    return road


@router.patch("/roads/{road_id}")
def update_road(road_id: str, body: dict = Body(default_factory=dict, examples=[
    {"status": "kapali", "actor": "Ekip", "reason": "Yoğun kar"}
])):
    status = body.get("status")
    actor = body.get("actor")
    reason = body.get("reason")
    if status not in ("acik", "riskli", "kapali"):
        raise HTTPException(400, "Durum acik, riskli veya kapali olmalı")
    if not all(isinstance(value, str) and value.strip() for value in (actor, reason)):
        raise HTTPException(400, "İşlemi yapan kişi ve gerekçe zorunlu")
    try:
        return store.change_status(road_id, status, actor.strip(), reason.strip())
    except KeyError:
        raise HTTPException(404, "Yol bulunamadı")
