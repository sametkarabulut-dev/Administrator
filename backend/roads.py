from fastapi import APIRouter, Body, HTTPException

from . import store
from .imla import validate_change

router = APIRouter(prefix="/api")


@router.get("/operations")
def operations():
    return store.snapshot()


@router.get("/settlements/{place_id}")
def settlement_detail(place_id: str):
    data = store.snapshot(latest_only=True)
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
    try:
        status, actor, reason = validate_change(body)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    try:
        return store.change_status(road_id, status, actor, reason)
    except KeyError:
        raise HTTPException(404, "Yol bulunamadı")
