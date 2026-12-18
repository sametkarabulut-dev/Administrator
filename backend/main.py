import json
import os
import secrets
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import FastAPI, Header, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .access import unreachable
from .risk import Vehicle, dashboard, router as risk_router
from .roads import router
from .snow import analyze
from .store import snapshot

ROOT = Path(__file__).resolve().parents[1]
network = json.loads((ROOT / "shared/data/real/bitlis.json").read_text(encoding="utf8"))
road_ids = {road["id"] for road in network["roads"]}
app = FastAPI(title="Kış Kalkanı | Bitlis")
app.include_router(router)
app.include_router(risk_router)
SERVICE_KEY = os.getenv("SERVICE_KEY") or secrets.token_hex(32)
if not os.getenv("SERVICE_KEY") and (key_file := os.getenv("SERVICE_KEY_FILE")):
    Path(key_file).write_text(SERVICE_KEY, encoding="utf8")


@app.get("/health")
def health():
    return {"status": "ok", "service": "core"}


@app.get("/internal/plan")
def plan(kaynak: str, arac: Vehicle, saat: str, x_service_key: str = Header("")):
    if not secrets.compare_digest(x_service_key.encode(), SERVICE_KEY.encode()):
        raise HTTPException(401, "Servis anahtarı geçersiz")
    return dashboard(kaynak, arac, saat)


class Question(BaseModel):
    soru: str = Field(min_length=1, max_length=500)
    yerel: bool = False


@app.post("/api/ajan")
def ask(question: Question, harita: bool = False):
    url = os.getenv("AGENT_URL", "http://127.0.0.1:8001") + "/sor"
    if harita:
        url += "?map=1"
    request = Request(url, data=question.model_dump_json().encode(),
                      headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=18) as response:
            return json.load(response)
    except HTTPError as error:
        # Proxy hata sayfası veya bozuk JSON istemciye sızmasın.
        try:
            payload = json.load(error)
        except ValueError:
            payload = None
        detail = payload.get("detail") if isinstance(payload, dict) else None
        if error.code in (400, 502, 503) and isinstance(detail, str) and detail.strip():
            raise HTTPException(error.code, detail) from error
        raise HTTPException(502, "Ajan geçerli bir hata yanıtı döndürmedi.") from error
    except (URLError, TimeoutError, ValueError) as error:
        raise HTTPException(503, "Ajan servisine ulaşılamadı.") from error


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
