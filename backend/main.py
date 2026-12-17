import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from .access import unreachable

ROOT = Path(__file__).resolve().parents[1]
network = json.loads((ROOT / "shared/data/real/bitlis.json").read_text(encoding="utf8"))
road_ids = {road["id"] for road in network["roads"]}
app = FastAPI(title="Bitlis | Kış ulaşımı")


@app.get("/api/network")
def get_network():
    return network


@app.post("/api/simulate")
def simulate(closed: set[str]):
    if not closed <= road_ids:
        raise HTTPException(422, "Bilinmeyen güzergâh kodu")
    missing = unreachable(network["points"], network["roads"], closed)
    return {"unreachable": missing}


dist = ROOT / "frontend/dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True))
