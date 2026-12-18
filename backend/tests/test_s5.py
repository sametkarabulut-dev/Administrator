import json

from backend.s5 import trial, validate
from backend.store import DATA


def test_v2_errors_are_reported_together(tmp_path):
    places = json.loads((DATA / "yerlesimler.json").read_bytes())
    roads = json.loads((DATA / "yollar.json").read_bytes())
    assert [key for key, _ in validate(places, roads)] == ["Y11"]
    villages = {p["id"]: p for p in places["koyler"]}
    links = {r["id"]: r for r in roads}
    del villages["K06"]["ilce"]
    places["koyler"].append(dict(villages["K07"], ad="Kayalı Dere"))
    villages["K09"]["rakim_m"] = "1.680"
    villages["K12"]["nufus"] = None
    villages["K14"]["rakim_m"] = -1450
    roads.append(links["Y03"])
    links["Y05"]["en_yuksek_rakim_m"] = 1350
    links["Y10"]["bitis"] = "K03"
    links["Y18"]["tip"] = "asflat"
    links["Y21"]["uzunluk_km"] = 0
    links["Y24"]["bitis"] = "K19"
    links["Y29"]["durum"] = "acık"
    p, r = tmp_path / "places.json", tmp_path / "roads.json"
    p.write_text(json.dumps(places))
    r.write_text(json.dumps(roads))
    assert sorted(key for key, _ in trial(p, r)) == [
        "K06", "K07", "K09", "K12", "K14", "Y03", "Y05", "Y10", "Y11", "Y18", "Y21", "Y24", "Y29"
    ]


def test_valid_and_truncated_import(tmp_path):
    roads = json.loads((DATA / "yollar.json").read_bytes())
    next(r for r in roads if r["id"] == "Y11")["en_yuksek_rakim_m"] = 2050
    path = tmp_path / "roads.json"
    path.write_text(json.dumps(roads))
    assert trial(DATA / "yerlesimler.json", path) == []
    path.write_text("[{")
    assert trial(DATA / "yerlesimler.json", path)[0][0] == "Dosya"
