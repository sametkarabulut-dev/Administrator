import json
import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

from .schema_v2 import migrate as migrate_v2
from .schema_v3 import migrate as migrate_v3

DB_PATH = Path(os.getenv("DATA_DIR", Path(__file__).parent)) / "competition.sqlite3"
DATA = Path(__file__).resolve().parents[1] / "shared/data/competition"


def seed(db):
    """Yarışma verilerini bir kez yükle, sonraki açılışlarda geçmişi koru."""
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version == 0:
        seed_v1(db)
        version = 1
    if version == 1:
        migrate_v2(db)
        version = 2
    if version == 2:
        migrate_v3(db, json.loads((DATA / "S1_kapatma_listesi.json").read_bytes()))
    elif version != 3:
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
def transaction(*, read_only=False):
    with closing(sqlite3.connect(DB_PATH)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        # İlk kurulum ve yazarlarda eski durum ile geçmiş aynı kilit altında kalır.
        # Hazır depoda okuyucu, devam eden yazımı beklemeden son tutarlı sürümü görür.
        if read_only and db.execute("PRAGMA user_version").fetchone()[0] == 3:
            db.execute("PRAGMA query_only = ON")
            db.execute("BEGIN")
        else:
            db.execute("BEGIN IMMEDIATE")
            seed(db)
        yield db


def _snapshot(db, *, latest_only=False):
    settlements = [dict(row) for row in db.execute("""SELECT id, ad, ilce, rakim_m, lat, lon, hastane, nufus
                                                       FROM settlements ORDER BY rowid""")]
    for place in settlements:
        place["hastane"] = bool(place["hastane"])
        if place["nufus"] is None:
            del place["nufus"]
    # Rota için yol başına son bildirim yeterli. Geçmiş ekranı tüm satırları alır.
    history_sql = """SELECT road_id, previous, current, actor, reason, timestamp
                     FROM history ORDER BY rowid DESC"""
    if latest_only:
        history_sql = """SELECT h.* FROM yollar y JOIN history h
                         ON h.rowid = (SELECT max(rowid) FROM history WHERE road_id = y.id)
                         ORDER BY h.rowid DESC"""
    return {
        "settlements": settlements,
        "roads": [dict(row) for row in db.execute("SELECT * FROM yollar ORDER BY rowid")],
        "history": [dict(row) for row in db.execute(history_sql)],
    }


def snapshot(*, latest_only=False):
    with transaction(read_only=True) as db:
        return _snapshot(db, latest_only=latest_only)


def get_road(road_id):
    with transaction(read_only=True) as db:
        row = db.execute("SELECT * FROM yollar WHERE id = ?", (road_id,)).fetchone()
        return dict(row) if row else None


def change_status(road_id, status, actor, reason):
    return change_statuses([road_id], status, actor, reason)


def change_statuses(road_ids, status, actor, reason, *, source="manual"):
    """Bir duyurunun tamamını tek işlemde kaydet."""
    with transaction() as db:
        for road_id in road_ids:
            road = db.execute("SELECT durum FROM yollar WHERE id = ?", (road_id,)).fetchone()
            if road is None:
                raise KeyError(road_id)
            if road["durum"] == status:
                # S1 ile kapanan yolu yetkili ayrıca kapatırsa bu karar S1'den bağımsızdır.
                if source != "manual" or status != "kapali":
                    continue
                last = db.execute("""SELECT source FROM history WHERE road_id=?
                                     ORDER BY rowid DESC LIMIT 1""", (road_id,)).fetchone()
                if not last or last["source"] != "s1":
                    continue
            else:
                db.execute("UPDATE yollar SET durum = ? WHERE id = ?", (status, road_id))
            db.execute("""INSERT INTO history (road_id, previous, current, actor, reason, source)
                          VALUES (?, ?, ?, ?, ?, ?)""",
                       (road_id, road["durum"], status, actor, reason, source))
        return _snapshot(db)
