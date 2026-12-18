import json
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend import store
from backend.main import app
from backend.s1 import storm

change = {"status": "kapali", "actor": "Ekip", "reason": "Yoğun kar"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "roads.sqlite3")
    return TestClient(app)


def test_import_competition_files(client):
    places = json.loads((store.DATA / "yerlesimler.json").read_text(encoding="utf-8-sig"))
    roads = json.loads((store.DATA / "yollar.json").read_text(encoding="utf-8-sig"))
    data = client.get("/api/operations").json()
    assert len(places["merkezler"]) == 7 and len(places["koyler"]) == 16
    villages = [{**village, "hastane": False} for village in places["koyler"]]
    assert data["settlements"] == places["merkezler"] + villages
    assert len(roads) == 30 and data["roads"] == roads
    assert data["history"] == []


def test_seed_once_and_persist_history(client):
    closed = client.patch("/api/roads/Y17", json=change).json()
    with store.transaction() as db:
        store.seed(db)
    with TestClient(app) as restarted:
        assert restarted.get("/api/operations").json() == closed
        assert restarted.get("/api/roads/Y17").json()["durum"] == "kapali"
    assert client.patch("/api/roads/Y17", json=change).json() == closed
    client.patch("/api/roads/Y17", json={**change, "status": "riskli"})
    latest, first = store.snapshot()["history"]
    assert latest["previous"] == first["current"] == "kapali"
    assert latest["current"] == "riskli" and first["previous"] == "acik"
    assert first["actor"] == "Ekip" and first["reason"] == "Yoğun kar"
    assert first["timestamp"].endswith("Z") and first["road_id"] == "Y17"


def test_neighbors_both_directions(client):
    data = client.get("/api/settlements/K03").json()
    assert data["settlement"]["ad"] == "Çatakbaşı"
    assert {r["id"] for r in data["roads"]} == {"Y09", "Y10", "Y12"}
    assert {s["id"] for s in data["neighbors"]} == {"K05", "K04", "K16"}
    assert client.get("/api/settlements/X").status_code == 404


def test_road_detail(client):
    road = client.get("/api/roads/Y12").json()
    assert (road["baslangic"], road["bitis"], road["durum"]) == ("K16", "K03", "kapali")
    assert client.get("/api/roads/X").status_code == 404


def test_snow_scenario_preserves_manual_status(client):
    saved = client.patch("/api/roads/Y17", json=change).json()
    scenario = client.get("/api/snow?level=3").json()
    assert scenario["new_closures"] > 0
    assert client.get("/api/operations").json() == saved


def test_bad_input_has_no_effect(client):
    before = store.snapshot()
    assert client.patch("/api/roads/X", json=change).status_code == 404
    for invalid in [{"status": "yok"}, {"status": None}, {"actor": ""}, {"reason": " "}]:
        assert client.patch("/api/roads/Y17", json={**change, **invalid}).status_code == 400
    assert store.snapshot() == before


def test_concurrent_changes_keep_history_in_order(client):
    def save(status):
        return store.change_status("Y17", status, "Ekip", "Kar")

    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(save, ["riskli", "kapali"]))
    data = store.snapshot()
    latest, first = data["history"]
    assert latest["previous"] == first["current"]
    assert next(r for r in data["roads"] if r["id"] == "Y17")["durum"] == latest["current"]


def test_s1_official_files_and_import(client):
    villages, total = storm()
    assert [v["id"] for v in villages] == ["K03", "K04", "K05", "K08"]
    assert total == 915
    assert store.snapshot()["history"] == []
    for _ in range(2):
        storm(apply=True)
    data = client.get("/api/snow?level=0").json()
    assert data["population"] == total
    assert data["isolated"] == [v["id"] for v in villages]
    assert len(data["history"]) == 7
    assert store.get_road("Y12")["durum"] == "kapali"
    assert store.get_road("Y16")["durum"] == "riskli"


def test_invalid_batch_rolls_back(client):
    before = store.snapshot()
    with pytest.raises(KeyError):
        store.change_statuses(["Y08", "Y99"], "kapali", "AKOM", "Test")
    assert store.snapshot() == before


def test_route_reads_committed_state_during_write(client):
    before = store.snapshot()
    with store.transaction() as writer:
        writer.execute("UPDATE yollar SET durum='kapali' WHERE id='Y01'")
        assert store.snapshot(latest_only=True) == before
    assert store.get_road("Y01")["durum"] == "kapali"


def test_route_snapshot_keeps_only_last_change_per_road(client):
    for road in ("Y01", "Y02"):
        for status in ("acik", "kapali", "riskli"):
            store.change_status(road, status, "Ekip", "Test")
    full = store.snapshot()
    latest = store.snapshot(latest_only=True)
    assert latest["roads"] == full["roads"]
    assert len(full["history"]) >= 4
    assert [(e["road_id"], e["current"]) for e in latest["history"]] == [
        ("Y02", "riskli"), ("Y01", "riskli")]
