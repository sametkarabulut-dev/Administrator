from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_no_closures():
    assert client.post("/api/simulate", json=[]).json()["unreachable"] == []


def test_alternative_then_last_route():
    for road in ["0-1", "1-4"]:
        assert client.post("/api/simulate", json=[road]).json()["unreachable"] == []
    result = client.post("/api/simulate", json=["0-1", "1-4"])
    assert result.json()["unreachable"] == ["Adilcevaz", "Ahlat", "Tatvan"]


def test_closures_do_not_leak_to_other_requests():
    assert client.post("/api/simulate", json=["1-2"]).json()["unreachable"] == ["Adilcevaz", "Ahlat"]
    assert client.post("/api/simulate", json=[]).json()["unreachable"] == []


def test_unknown_road():
    assert client.post("/api/simulate", json=["unknown"]).status_code == 404
