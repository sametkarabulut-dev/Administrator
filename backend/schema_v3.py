"""Eski kayıtları koru ve S1 kaynağını bundan sonra açıkça sakla."""


def migrate(db, storm):
    db.execute("""ALTER TABLE history ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'
                  CHECK(source IN ('manual', 's1'))""")
    # SQLite aynı yolun kayıtlarını bu indekste rowid sırasıyla tutar.
    db.execute("CREATE INDEX IF NOT EXISTS history_by_road ON history(road_id)")
    # v2 kaynağı tutmuyordu. Yalnız eski biçimle birebir eşleşen kapanışları işaretle.
    notice = storm["kaynak"] + " · " + storm["yayin_zamani"]
    db.executemany("""UPDATE history SET source='s1'
                      WHERE road_id=? AND actor='AKOM' AND reason=? AND current='kapali'
                      AND previous IN ('acik','riskli')""",
                   ((road_id, notice) for road_id in storm["kapatilan_yollar"]))
    db.execute("PRAGMA user_version = 3")
