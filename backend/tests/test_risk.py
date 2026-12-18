import pytest
from fastapi.testclient import TestClient

from backend import store
from backend.main import app
from backend.risk import STORM, WEATHER, nearest, risk
from backend.s1 import read, storm

NOTICE = STORM["kaynak"] + " · " + STORM["yayin_zamani"]


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "roads.sqlite3")
    return TestClient(app)


@pytest.mark.parametrize("snow,wind,temp,height,score", [
    (9, 39, -9, 1799, 0), (10, 40, -9, 1799, 2), (29, 59, -10, 1799, 3),
    (30, 60, -9, 1799, 4), (49, 60, -9, 1800, 5), (50, 60, -10, 1800, 7),
])
def test_thresholds(snow, wind, temp, height, score):
    road = dict(tip="asfalt", en_yuksek_rakim_m=height, durum="acik")
    result = risk(road, dict(kar_cm=snow, ruzgar_kmh=wind, sicaklik_c=temp))
    assert result["skor"] == score
    assert result["durum"] == ("acik" if score < 3 else "riskli" if score < 5 else "kapali")


@pytest.mark.parametrize("status", ["riskli", "kapali"])
def test_manual_floor(status):
    road = dict(tip="toprak", en_yuksek_rakim_m=1000, durum=status)
    result = risk(road, dict(kar_cm=0, ruzgar_kmh=0, sicaklik_c=0))
    assert result["durum"] == status and result["skor"] == 2


@pytest.mark.parametrize("case", read("ornek_testler.json"))
def test_official_examples(client, case):
    if "yol" in case:
        roads = client.get("/api/risk", params={"saat": case["saat"]}).json()
        road = next(r for r in roads if r["id"] == case["yol"])
        assert (road["skor"], road["durum"]) == (case["beklenen_skor"], case["beklenen_durum"])
    else:
        result = client.get("/api/rota", params=dict(kaynak=case["sorgu"].split()[0],
                            saat=case["saat"], arac=case["arac"])).json()
        for key in ("hedef", "maliyet", "yollar"):
            assert result[key] == case["beklenen_" + key]


def test_hours_and_errors(client):
    assert len(WEATHER) == 168
    for h in range(24):
        roads = client.get(f"/api/risk?saat={h}").json()
        assert len(roads) == 30
        assert all(r["hava"] == WEATHER[r["hava_bolgesi"], f"{h:02}:00"] for r in roads)
    assert client.get("/api/hava?ilce=Hizan&saat=05").json() == WEATHER["Hizan", "05:00"]
    assert client.get("/api/hava?ilce=Hizan&saat=24").status_code == 400
    assert client.get("/api/hava?ilce=Hizan&saat=01:30").status_code == 400
    assert client.get("/api/rota?kaynak=X&arac=4x4&saat=01").status_code == 404
    assert client.get("/api/rota?kaynak=M&arac=X&saat=01").status_code == 422


def test_announcement_and_later_manual_override(client):
    storm(apply=True)
    def status(extra=""):
        rows = client.get("/api/risk?saat=07" + extra).json()
        return next(r["durum"] for r in rows if r["id"] == "Y14")
    assert status() == "riskli"
    assert status("&s1=true") == "kapali"
    store.change_status("Y14", "acik", "Test", "Kontrol")
    store.change_status("Y14", "kapali", "Test", "Buz")
    assert status() == "kapali"


def test_notice_text_cannot_undo_unrelated_manual_changes(client):
    store.change_status("Y17", "kapali", "AKOM", NOTICE)
    store.change_status("Y14", "riskli", "AKOM", NOTICE)
    rows = client.get("/api/risk?saat=10").json()
    manual = {road["id"]: road["manuel"] for road in rows}
    assert manual["Y17"] == "kapali"
    assert manual["Y14"] == "riskli"


@pytest.mark.parametrize("import_first", [False, True])
def test_manual_closure_matching_notice_is_independent_and_idempotent(client, import_first):
    if import_first:
        storm(apply=True)
    body = {"status": "kapali", "actor": "AKOM", "reason": NOTICE, "source": "s1"}
    saved = client.patch("/api/roads/Y14", json=body).json()
    assert "source" not in saved["history"][0]
    assert client.patch("/api/roads/Y14", json=body).json() == saved
    storm(apply=True)
    rows = client.get("/api/risk?saat=07").json()
    assert next(r["manuel"] for r in rows if r["id"] == "Y14") == "kapali"
    assert all("source" not in row for row in client.get("/api/operations").json()["history"])


def test_vehicle_restrictions_and_reverse_edge():
    places = [dict(id="K", hastane=False), dict(id="H", hastane=True)]
    road = dict(id="Y", baslangic="H", bitis="K", uzunluk_km=3, durum="riskli")
    assert nearest(places, [road], "K", "standart")["durum"] == "ULAŞILAMAZ"
    assert nearest(places, [road], "K", "4x4")["maliyet"] == 4.5
    road["durum"] = "kapali"
    assert nearest(places, [road], "K", "4x4")["maliyet"] is None
    assert nearest(places, [road], "H", "standart")["maliyet"] == 0


def test_cheaper_hospital_wins_after_risk_penalty():
    places = [dict(id=k, hastane=k != "K") for k in "KAB"]
    roads = [dict(id="Y1", baslangic="K", bitis="A", uzunluk_km=5, durum="riskli"),
             dict(id="Y2", baslangic="K", bitis="B", uzunluk_km=6, durum="acik")]
    assert nearest(places, roads, "K", "4x4")["hedef"] == "B"


@pytest.mark.parametrize("source,hour,target,cost,path", [
    ("K15", "05", None, None, []),
    ("K15", "06", "GUR", 19.5, ["Y29", "Y28"]),
    ("K10", "01", "AHL", 30, ["Y24", "Y23"]),
    ("K12", "23", "ADC", 25, ["Y26", "Y25"]),
    # S6: Sarıçiçek'te hem erişim hem en ucuz rota saate göre değişir.
    ("K08", "05", None, None, []),
    ("K08", "06", "MUT", 33, ["Y20"]),
    ("K08", "07", "MUT", 29, ["Y19", "Y18", "Y17"]),
])
def test_s4_routes(client, source, hour, target, cost, path):
    params = dict(kaynak=source, saat=hour, arac="4x4", s4=True)
    route = client.get("/api/rota", params=params).json()
    assert (route["hedef"], route["maliyet"], route["yollar"]) == (target, cost, path)
    assert client.get("/api/modul2", params=params).json()["route"] == route


def test_s4_mud_is_opt_in(client):
    for extra, score, status in [("&s4=true", 5, "kapali"), ("", 4, "riskli")]:
        roads = client.get("/api/risk?saat=12" + extra).json()
        road = next(r for r in roads if r["id"] == "Y22")
        assert (road["skor"], road["durum"]) == (score, status)


@pytest.mark.parametrize("hour,height,temp,kind,bonus", [
    (21, 1800, 0, "toprak", 0), (22, 1800, 1, "toprak", 2),
    (0, 1799, 1, "asfalt", 0), (5, 1800, 0, "toprak", 1), (6, 1800, 0, "toprak", 0),
])
def test_s4_thresholds(hour, height, temp, kind, bonus):
    road = dict(tip=kind, en_yuksek_rakim_m=height, durum="acik")
    weather = dict(kar_cm=0, ruzgar_kmh=0, sicaklik_c=temp, zaman=f"2027-01-15T{hour:02}:00")
    assert risk(road, weather, s4=True)["skor"] == risk(road, weather)["skor"] + bonus
