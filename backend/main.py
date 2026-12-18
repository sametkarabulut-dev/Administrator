import json
import os
import secrets
from typing import Literal
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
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
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=1)
app.include_router(router)
app.include_router(risk_router)
SERVICE_KEY = os.getenv("SERVICE_KEY") or secrets.token_hex(32)
if not os.getenv("SERVICE_KEY") and (key_file := os.getenv("SERVICE_KEY_FILE")):
    Path(key_file).write_text(SERVICE_KEY, encoding="utf8")


@app.get("/health")
def health():
    return {"status": "ok", "service": "core"}


@app.get("/internal/plan")
def plan(kaynak: str, arac: Vehicle, saat: str, x_service_key: str = Header(""), s4: bool = False):
    if not secrets.compare_digest(x_service_key.encode(), SERVICE_KEY.encode()):
        raise HTTPException(401, "Servis anahtarı geçersiz")
    return dashboard(kaynak, arac, saat, s4=s4)


class Question(BaseModel):
    soru: str = Field(min_length=1, max_length=500)
    yerel: bool = False


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class Chat(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=5)


@app.post("/api/sohbet")
def chat(body: Chat):
    return agent_request("/sohbet", body)


@app.post("/api/ajan")
def ask(question: Question, harita: bool = False):
    return agent_request("/sor?map=1" if harita else "/sor", question)


def agent_request(path: str, question: BaseModel):
    url = os.getenv("AGENT_URL", "http://127.0.0.1:8001") + path
    request = Request(url, data=question.model_dump_json().encode(),
                      headers={"Content-Type": "application/json", "X-Service-Key": SERVICE_KEY})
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


class MapFiles(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.status_code in (200, 304):
            # Vite dosya adına içerik özeti ekler. Giriş sayfası her zaman doğrulanır.
            if Path(path).parts[:1] == ("assets",):
                policy = "public, max-age=31536000, immutable"
            elif path in (".", "") or path.endswith(".html"):
                policy = "no-cache"
            else:
                policy = "public, max-age=300"
            response.headers["Cache-Control"] = policy
        return response


dist = ROOT / "frontend/dist"
city = ROOT / "shared/data/real/city"
if city.is_dir():
    app.mount("/city", MapFiles(directory=city))
if dist.is_dir():
    app.mount("/", MapFiles(directory=dist, html=True))
