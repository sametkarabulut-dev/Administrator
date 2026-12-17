"""Yarışma verisini ve işlem geçmişini koruyarak v1 şemasını ayır."""


def migrate(db):
    db.execute("ALTER TABLE settlements RENAME TO yerlesimler")
    db.execute("ALTER TABLE roads RENAME TO yollar")
    db.execute("""CREATE TABLE sehirler (
        id TEXT PRIMARY KEY REFERENCES yerlesimler(id),
        ilce TEXT NOT NULL UNIQUE)""")
    db.execute("""CREATE TABLE koyler (
        id TEXT PRIMARY KEY REFERENCES yerlesimler(id),
        sehir_id TEXT NOT NULL REFERENCES sehirler(id),
        nufus INTEGER NOT NULL CHECK(nufus >= 0))""")
    db.execute("""CREATE TABLE hastaneler (
        sehir_id TEXT PRIMARY KEY REFERENCES sehirler(id))""")

    # Kaynakta nüfus yalnız köylerde bulunur. Hastane ayrı bir özellik.
    db.execute("INSERT INTO sehirler SELECT id, ilce FROM yerlesimler WHERE nufus IS NULL")
    db.execute("""INSERT INTO koyler
        SELECT y.id, s.id, y.nufus FROM yerlesimler y
        LEFT JOIN sehirler s ON s.ilce = y.ilce WHERE y.nufus IS NOT NULL""")
    db.execute("INSERT INTO hastaneler SELECT id FROM yerlesimler WHERE hastane = 1")
    db.execute("ALTER TABLE yerlesimler DROP COLUMN ilce")
    db.execute("ALTER TABLE yerlesimler DROP COLUMN nufus")
    db.execute("ALTER TABLE yerlesimler DROP COLUMN hastane")

    # Eski API süreci yeniden başlatılana kadar aynı satırları okuyup yazabilir.
    db.execute("""CREATE VIEW settlements AS
        SELECT y.rowid AS rowid, y.id, y.ad, s.ilce, y.rakim_m, y.lat, y.lon,
               h.sehir_id IS NOT NULL AS hastane, k.nufus
        FROM yerlesimler y
        LEFT JOIN koyler k ON k.id = y.id
        JOIN sehirler s ON s.id = COALESCE(k.sehir_id, y.id)
        LEFT JOIN hastaneler h ON h.sehir_id = y.id
        ORDER BY y.rowid""")
    db.execute("CREATE VIEW roads AS SELECT rowid AS rowid, * FROM yollar ORDER BY rowid")
    db.execute("""CREATE TRIGGER roads_update INSTEAD OF UPDATE OF durum ON roads
        BEGIN UPDATE yollar SET durum = NEW.durum WHERE id = OLD.id; END""")
    db.execute("PRAGMA user_version = 2")
