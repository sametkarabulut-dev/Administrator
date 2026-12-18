import json
import os
from io import BytesIO
from urllib.error import HTTPError

import pytest
from fastapi.testclient import TestClient

from backend import main, store, weather

PARAMS = {"kaynak": "K06", "arac": "4x4", "saat": "10:00"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "test.sqlite3")
    monkeypatch.setattr(weather, "SOURCE", tmp_path / "hava.json")
    monkeypatch.setattr(weather, "CACHE", tmp_path / "cache")
    monkeypatch.setattr(weather, "WEATHER", {})
    monkeypatch.setattr(main, "SERVICE_KEY", "test-only")
    return TestClient(main.app)


def test_auth(client):
    assert client.get("/health").json()["status"] == "ok"
    for headers in [{}, {"X-Service-Key": "wrong"}]:
        assert client.get("/internal/plan", params=PARAMS, headers=headers).status_code == 401


def test_weather_outage_and_recovery(client):
    def plan():
        return client.get("/internal/plan", params=PARAMS, headers={"X-Service-Key": "test-only"})
    assert plan().status_code == 503
    assert client.get("/api/hava?ilce=Hizan&saat=24").status_code == 400
    assert client.get("/api/modul2", params={**PARAMS, "saat": "04:30"}).status_code == 400
    source = weather.DATA / "hava.json"
    weather.SOURCE.write_bytes(source.read_bytes())
    fresh = plan().json()
    assert fresh["hava_verisi"] == "güncel"
    assert fresh["route"] == {"durum":"OK", "hedef":"MUT", "maliyet":17, "yollar":["Y18","Y17"]}
    weather.SOURCE.unlink()
    weather.WEATHER.clear()  # Yeniden başlatma sonrasında da diskten kurtarılmalı.
    assert plan().json() == {**fresh, "hava_verisi":"son bilinen"}
    weather.SOURCE.write_text("[]")
    assert plan().json()["hava_verisi"] == "son bilinen"
    weather.SOURCE.write_text("[" * 2000)
    assert plan().json()["hava_verisi"] == "son bilinen"
    weather.SOURCE.write_bytes(source.read_bytes())
    assert plan().json() == fresh


def test_weather_cache_uses_content_even_with_identical_timestamp_and_size(client):
    records = json.loads((weather.DATA / "hava.json").read_bytes())
    key = records[0]["ilce"], records[0]["zaman"][-5:]
    records[0]["kar_cm"] = 11
    weather.SOURCE.write_text(json.dumps(records))
    stat = weather.SOURCE.stat()
    assert weather.latest()[0][key]["kar_cm"] == 11
    hits = weather._validated.cache_info().hits
    assert weather.latest()[0][key]["kar_cm"] == 11
    assert weather._validated.cache_info().hits == hits + 1

    records[0]["kar_cm"] = 12
    weather.SOURCE.write_text(json.dumps(records))
    os.utime(weather.SOURCE, ns=(stat.st_atime_ns, stat.st_mtime_ns))
    assert weather.latest()[0][key]["kar_cm"] == 12


@pytest.mark.parametrize("code,body,expected", [
    (400, b'{"detail":"Saat gerekli"}', 400),
    (503, b'{"detail":"Hava yok"}', 503),
    (502, b"<html>upstream</html>", 502),
    (500, b'{"detail":"upstream"}', 502),
    (400, b"[]", 502),
])
def test_agent_proxy_handles_incomplete_errors(client, monkeypatch, code, body, expected):
    def unavailable(request, timeout):
        raise HTTPError(request.full_url, code, "error", {}, BytesIO(body))

    monkeypatch.setattr(main, "urlopen", unavailable)
    response = client.post("/api/ajan", json={"soru": "K06 saat 10 ambulans"})
    assert response.status_code == expected
    assert "upstream" not in response.text
    if expected != 502:
        assert response.json()["detail"].encode() in body
