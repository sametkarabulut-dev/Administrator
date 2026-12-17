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
    weather.SOURCE.write_bytes(source.read_bytes())
    assert plan().json() == fresh
