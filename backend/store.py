import json
import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

from .schema_v2 import migrate

DB_PATH = Path(os.getenv("DATA_DIR", Path(__file__).parent)) / "competition.sqlite3"
DATA = Path(__file__).resolve().parents[1] / "shared/data/competition"


def seed(db):
    """Yarışma verilerini bir kez yükle, sonraki açılışlarda geçmişi koru."""
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version == 0:
        seed_v1(db)
        version = 1
    if version == 1:
        migrate(db)
    elif version != 2:
        raise RuntimeError("Desteklenmeyen veritabanı sürümü")


def seed_v1(db):
    places = json.loads((DATA / "yerlesimler.json").read_text(encoding="utf-8-sig"))
    roads = json.loads((DATA / "yollar.json").read_text(encoding="utf-8-sig"))
    insert_records(db, places, roads)


def insert_records(db, places, roads):
    settlements = places["merkezler"] + places["koyler"]
    db.execute("""CREATE TABLE settlements (
        id TEXT PRIMARY KEY, ad TEXT, ilce TEXT, rakim_m INTEGER,
        lat REAL, lon REAL, hastane INTEGER, nufus INTEGER)""")
    db.execute("""CREATE TABLE roads (
        id TEXT PRIMARY KEY, baslangic TEXT REFERENCES settlements(id),
        bitis TEXT REFERENCES settlements(id), uzunluk_km REAL CHECK(uzunluk_km > 0),
        tip TEXT, en_yuksek_rakim_m INTEGER, hava_bolgesi TEXT,
        durum TEXT CHECK(durum IN ('acik','riskli','kapali')))""")
    db.execute("""CREATE TABLE history (
        road_id TEXT REFERENCES roads(id), previous TEXT, current TEXT,
        actor TEXT, reason TEXT,
        timestamp TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))""")
    db.executemany("""INSERT INTO settlements VALUES
        (:id, :ad, :ilce, :rakim_m, :lat, :lon, :hastane, :nufus)""",
        ({"hastane": False, "nufus": None, **s} for s in settlements))
    db.executemany("""INSERT INTO roads VALUES
        (:id, :baslangic, :bitis, :uzunluk_km, :tip, :en_yuksek_rakim_m, :hava_bolgesi, :durum)""",
        roads)
    db.execute("PRAGMA user_version = 1")


@contextmanager
def transaction():
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        # Eşzamanlı iki işlem aynı eski durumdan yola çıkmasın.
        db.execute("BEGIN IMMEDIATE")
        seed(db)
        yield db


def _snapshot(db):
    settlements = [dict(row) for row in db.execute("""SELECT id, ad, ilce, rakim_m, lat, lon, hastane, nufus
                                                       FROM settlements ORDER BY rowid""")]
    for place in settlements:
        place["hastane"] = bool(place["hastane"])
        if place["nufus"] is None:
            del place["nufus"]
    return {
        "settlements": settlements,
        "roads": [dict(row) for row in db.execute("SELECT * FROM yollar ORDER BY rowid")],
        "history": [dict(row) for row in db.execute("SELECT * FROM history ORDER BY rowid DESC")],
    }


def snapshot():
    with transaction() as db:
        return _snapshot(db)


def get_road(road_id):
    with transaction() as db:
        row = db.execute("SELECT * FROM yollar WHERE id = ?", (road_id,)).fetchone()
        return dict(row) if row else None


def change_status(road_id, status, actor, reason):
    return change_statuses([road_id], status, actor, reason)


def change_statuses(road_ids, status, actor, reason):
    """Bir duyurunun tamamını tek işlemde kaydet."""
    with transaction() as db:
        for road_id in road_ids:
            road = db.execute("SELECT durum FROM yollar WHERE id = ?", (road_id,)).fetchone()
            if road is None:
                raise KeyError(road_id)
            if road["durum"] != status:
                db.execute("UPDATE yollar SET durum = ? WHERE id = ?", (status, road_id))
                db.execute("""INSERT INTO history (road_id, previous, current, actor, reason)
                           VALUES (?, ?, ?, ?, ?)""", (road_id, road["durum"], status, actor, reason))
        return _snapshot(db)
