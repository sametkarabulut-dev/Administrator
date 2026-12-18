"""Dışarıdan gelen iki JSON dosyasını canlı kayıtlara dokunmadan sınar."""
import argparse
import json
import math
import sqlite3
from contextlib import closing
from pathlib import Path

from .schema_v2 import migrate
from .store import insert_records


def validate(places, roads):
    issues = []
    heights = {}
    districts = set()
    road_ids = set()

    def records(rows, fields):
        for i, row in enumerate(rows, 1):
            if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"].strip():
                issues.append((f"Satır {i}", "Kayıt veya id geçersiz"))
                continue
            for field in fields.split():
                if row.get(field) is None or str(row[field]).strip() == "":
                    issues.append((row["id"], f"{field} eksik veya boş"))
            yield row["id"], row

    for group, extra in (("merkezler", "hastane"), ("koyler", "nufus")):
        for key, p in records(places[group], "ad ilce rakim_m lat lon " + extra):
            if key in heights:
                issues.append((key, "Tekrarlanan yerleşim id"))
            height = p.get("rakim_m")
            if height is not None and type(height) is not int:
                issues.append((key, f"rakim_m tam sayı olmalı ({height!r})"))
            elif type(height) is int and height < 0:
                issues.append((key, f"Negatif rakım ({height} m)"))
            heights.setdefault(key, height)
            for field, limit in (("lat", 90), ("lon", 180)):
                value = p.get(field)
                if value is not None and (type(value) not in (int, float) or not -limit <= value <= limit):
                    issues.append((key, f"Geçersiz koordinat ({field})"))
            district = p.get("ilce")
            if district is not None and not isinstance(district, str):
                issues.append((key, "İlçe metin olmalı"))
                continue
            if group == "merkezler":
                if district in districts:
                    issues.append((key, "Tekrarlanan ilçe merkezi"))
                if isinstance(district, str):
                    districts.add(district)
                if p.get("hastane") is not None and p["hastane"] is not True:
                    issues.append((key, "Merkezde hastane olmalı"))
            else:
                if district and district not in districts:
                    issues.append((key, "Bilinmeyen ilçe"))
                n = p.get("nufus")
                if n is not None and (type(n) is not int or n < 0):
                    issues.append((key, "Geçersiz nüfus"))

    fields = "baslangic bitis uzunluk_km tip en_yuksek_rakim_m hava_bolgesi durum"
    for key, r in records(roads, fields):
        if key in road_ids:
            issues.append((key, "Tekrarlanan yol id"))
        road_ids.add(key)
        a, b = r.get("baslangic"), r.get("bitis")
        if a and a == b:
            issues.append((key, f"Başlangıç ve bitiş aynı ({a})"))
        length = r.get("uzunluk_km")
        if length is not None and (type(length) not in (int, float) or not math.isfinite(length) or length <= 0):
            issues.append((key, f"Uzunluk pozitif olmalı ({length} km)"))
        for field, allowed in (("tip", ("asfalt", "stabilize", "toprak")),
                               ("durum", ("acik", "riskli", "kapali")), ("hava_bolgesi", districts)):
            value = r.get(field)
            if value and (not isinstance(value, str) or value not in allowed):
                issues.append((key, f"Geçersiz {field} ({value})"))
        peak = r.get("en_yuksek_rakim_m")
        for end in (a, b):
            if end and (not isinstance(end, str) or end not in heights):
                issues.append((key, f"Yerleşim bulunamadı ({end})"))
        ends = [heights[x] for x in (a, b) if isinstance(x, str) and type(heights.get(x)) is int]
        if peak is not None and (type(peak) is not int or peak < 0):
            issues.append((key, "Geçersiz en yüksek rakım"))
        elif ends and type(peak) is int and peak < max(ends):
            issues.append((key, f"Yol rakımı {peak} m, en yüksek uçtan düşük ({max(ends)} m)"))
    return issues


def trial(place_file, road_file):
    try:
        places, roads = (json.loads(path.read_bytes()) for path in (place_file, road_file))
        if not isinstance(places, dict) or not isinstance(roads, list) or not all(
            isinstance(places.get(k), list) for k in ("merkezler", "koyler")
        ):
            return [("Dosya", "Geçersiz JSON yapısı")]
        issues = validate(places, roads)
        if issues:
            return issues
        with closing(sqlite3.connect(":memory:")) as db, db:
            db.execute("PRAGMA foreign_keys = ON")
            insert_records(db, places, roads)
            migrate(db)
        return []
    except (OSError, ValueError, sqlite3.Error, OverflowError) as error:
        return [("Dosya", str(error))]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("yerlesimler", type=Path)
    parser.add_argument("yollar", type=Path)
    args = parser.parse_args()
    errors = trial(args.yerlesimler, args.yollar)
    for record, problem in errors:
        print(record, problem, sep=" | ")
    print(f"{len(errors)} sorun. Aktarım reddedildi." if errors else "Deneme aktarımı başarılı.")
