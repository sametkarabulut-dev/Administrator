import sqlite3

import pytest

from backend import store
from backend.road import road_status
from backend.s1 import read
from backend.schema_v2 import migrate as migrate_v2


def test_migrate_existing_database(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "competition.sqlite3")
    with sqlite3.connect(store.DB_PATH) as db:
        store.seed_v1(db)
        db.execute("UPDATE roads SET durum='kapali' WHERE id='Y17'")
        db.execute("""INSERT INTO history (road_id, previous, current, actor, reason)
                      VALUES ('Y17', 'acik', 'kapali', 'Ekip', 'Tipi')""")
        original = db.execute("SELECT * FROM history").fetchall()
    db.close()
    with store.transaction() as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 3
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert [db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                for table in ("sehirler", "koyler", "hastaneler", "yollar")] == [7, 16, 7, 30]
        assert [tuple(row) for row in db.execute("SELECT * FROM history")] == [
            (*row, "manual") for row in original]
        assert len(db.execute("SELECT * FROM settlements ORDER BY rowid").fetchall()) == 23
        assert len(db.execute("SELECT * FROM roads ORDER BY rowid").fetchall()) == 30
    assert store.get_road("Y17")["durum"] == "kapali"
    assert store.change_status("Y17", "riskli", "Ekip", "Küreme")["history"][0]["previous"] == "kapali"


def test_v2_history_source_migrates_once_without_changing_public_fields(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB_PATH", tmp_path / "v2.sqlite3")
    storm = read("S1_kapatma_listesi.json")
    reason = storm["kaynak"] + " · " + storm["yayin_zamani"]
    with sqlite3.connect(store.DB_PATH) as db:
        store.seed_v1(db)
        migrate_v2(db)
        for road, status, actor, text in [
            ("Y14", "kapali", "AKOM", reason),
            ("Y17", "kapali", "AKOM", reason),
            ("Y08", "riskli", "AKOM", reason),
            ("Y19", "kapali", "Ekip", reason),
            ("Y20", "kapali", "AKOM", "Tipi"),
        ]:
            db.execute("""INSERT INTO history (road_id, previous, current, actor, reason)
                          VALUES (?, 'acik', ?, ?, ?)""", (road, status, actor, text))
            db.execute("UPDATE yollar SET durum=? WHERE id=?", (status, road))
        original = db.execute("SELECT * FROM history ORDER BY rowid DESC").fetchall()
    db.close()
    assert [tuple(row.values()) for row in store.snapshot()["history"]] == original
    with store.transaction(read_only=True) as db:
        assert db.execute("PRAGMA query_only").fetchone()[0]
        assert "history_by_road" in {row["name"] for row in db.execute("PRAGMA index_list(history)")}
        assert [r[0] for r in db.execute("SELECT road_id FROM history WHERE source='s1'")] == ["Y14"]
    store.change_status("Y14", "acik", "Ekip", "Açıldı")
    store.change_status("Y14", "kapali", "AKOM", reason)
    with store.transaction() as db:
        store.seed(db)
    assert store.snapshot(latest_only=True)["history"][0]["source"] == "manual"


@pytest.mark.parametrize("score,manual,expected", [
    (2, "acik", "acik"), (3, "acik", "riskli"), (4, "riskli", "riskli"),
    (5, "riskli", "kapali"), (0, "kapali", "kapali"), (0, "riskli", "riskli"),
])
def test_road_status(score, manual, expected):
    assert road_status(score, manual) == expected
