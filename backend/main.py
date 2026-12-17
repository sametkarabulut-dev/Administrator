import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from .access import unreachable
from .risk import router as risk_router
from .roads import router
from .snow import analyze
from .store import snapshot

ROOT = Path(__file__).resolve().parents[1]
network = json.loads((ROOT / "shared/data/real/bitlis.json").read_text(encoding="utf8"))
road_ids = {road["id"] for road in network["roads"]}
app = FastAPI(title="Kış Kalkanı | Bitlis")
app.include_router(router)
app.include_router(risk_router)


@app.get("/api/snow")
def snow(level: int = 0):
    if level not in range(4):
        raise HTTPException(400, "Senaryo seviyesi 0–3 arasında olmalı")
    return analyze(snapshot(), level)


@app.get("/api/network")
def get_network():
    return network


@app.post("/api/simulate")
def simulate(closed: set[str]):
    if not closed <= road_ids:
        raise HTTPException(404, "Bilinmeyen güzergâh kodu")
    missing = unreachable(network["points"], network["roads"], closed)
    return {"unreachable": sorted(missing)}


dist = ROOT / "frontend/dist"
city = ROOT / "shared/data/real/city"
if city.is_dir():
    app.mount("/city", StaticFiles(directory=city))
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True))
