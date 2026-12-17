import sqlite3

import pytest

from backend import store
from backend.road import road_status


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
        assert db.execute("PRAGMA user_version").fetchone()[0] == 2
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert [db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                for table in ("sehirler", "koyler", "hastaneler", "yollar")] == [7, 16, 7, 30]
        assert [tuple(row) for row in db.execute("SELECT * FROM history")] == original
        assert len(db.execute("SELECT * FROM settlements ORDER BY rowid").fetchall()) == 23
        assert len(db.execute("SELECT * FROM roads ORDER BY rowid").fetchall()) == 30
    assert store.get_road("Y17")["durum"] == "kapali"
    assert store.change_status("Y17", "riskli", "Ekip", "Küreme")["history"][0]["previous"] == "kapali"


@pytest.mark.parametrize("score,manual,expected", [
    (2, "acik", "acik"), (3, "acik", "riskli"), (4, "riskli", "riskli"),
    (5, "riskli", "kapali"), (0, "kapali", "kapali"), (0, "riskli", "riskli"),
])
def test_road_status(score, manual, expected):
    assert road_status(score, manual) == expected
