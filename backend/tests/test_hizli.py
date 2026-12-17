import pytest

from backend.hizli import closures_from, solve
from backend.store import DATA


def test_notice_and_original_states():
    closed = closures_from(DATA / "S1_kapatma_listesi.json")
    villages, total = solve(closed)
    assert [v["id"] for v in villages] == ["K03", "K04", "K05", "K08"]
    assert total == 915
    assert solve(set()) == ([], 0)
    assert solve({"Y22", "Y24"})[1] == 85


def test_wrong_input_is_not_an_empty_list():
    with pytest.raises(ValueError):
        closures_from(DATA / "yollar.json")
    with pytest.raises(ValueError):
        solve({"Y99"})
