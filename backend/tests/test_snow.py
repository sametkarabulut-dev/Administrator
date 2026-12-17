from copy import deepcopy

from backend.snow import analyze, forecast


def road(key, start, end, status="acik"):
    return {"id": key, "baslangic": start, "bitis": end, "durum": status,
            "tip": "toprak", "en_yuksek_rakim_m": 2000}


def test_snow_keeps_recorded_constraints():
    r = road("a", "H", "K", "kapali")
    assert forecast(r, 1)[0] == "kapali"
    r.update(durum="riskli", tip="asfalt", en_yuksek_rakim_m=1900)
    assert forecast(r, 1)[0] == "riskli"


def test_thresholds_and_no_scenario():
    r = road("a", "H", "K")
    assert [forecast(r, level)[0] for level in range(4)] == [
        "acik", "riskli", "kapali", "kapali"
    ]


def test_only_newly_isolated_counted_and_input_unchanged():
    data = {
        "settlements": [{"id": "H", "hastane": True}, {"id": "A", "nufus": 100},
                        {"id": "B", "nufus": 50}],
        "roads": [road("a", "A", "H"), road("b", "B", "H", "kapali")],
    }
    original = deepcopy(data)
    result = analyze(data, 2)
    assert result["isolated"] == ["A", "B"]
    assert result["population"] == 150
    assert result["newly_isolated"] == ["A"]
    assert result["new_population"] == 100
    assert result["roads"][0]["restored"] == ["A"]
    assert data == original


def test_alternate_hospital_is_considered():
    data = {
        "settlements": [{"id": "H", "hastane": True}, {"id": "K", "nufus": 40},
                        {"id": "H2", "hastane": True}],
        "roads": [road("a", "H", "K"), {**road("b", "K", "H2"), "tip": "asfalt"}],
    }
    assert analyze(data, 2)["isolated"] == []
    assert analyze(data, 3)["new_population"] == 40
