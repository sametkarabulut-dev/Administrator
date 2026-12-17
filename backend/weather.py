"""Yalnız eksiksiz 15 Ocak verisini kabul et. Kesintide aynı saati koru."""
import json
import logging
import math
import os
from pathlib import Path
from threading import Lock

from fastapi import HTTPException

from .s1 import read
from .store import DATA, DB_PATH

SOURCE = Path(os.getenv("WEATHER_FILE", DATA / "hava.json"))
CACHE = DB_PATH.with_name("hava-son.local")
DISTRICTS = {m["ilce"] for m in read("yerlesimler.json")["merkezler"]}
LOCK = Lock()
WEATHER = {}


def load(path):
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    result = {}
    for row in rows:
        for key in ("kar_cm", "ruzgar_kmh", "sicaklik_c"):
            if type(row[key]) not in (int, float) or not math.isfinite(row[key]):
                raise ValueError(key)
        if row["kar_cm"] < 0 or row["ruzgar_kmh"] < 0:
            raise ValueError("Negatif kar veya rüzgâr")
        result[row["ilce"], row["zaman"]] = row
    if len(rows) != len(DISTRICTS) * 24:
        raise ValueError("Eksik hava kaydı")
    return {(d, f"{h:02}:00"): result[d, f"2027-01-15T{h:02}:00"]
            for d in DISTRICTS for h in range(24)}


def latest():
    with LOCK:
        for path, status in ((SOURCE, "güncel"), (CACHE, "son bilinen")):
            if path == CACHE and WEATHER:
                return WEATHER.copy(), status
            try:
                rows = load(path)
            except (OSError, ValueError, KeyError, TypeError, OverflowError):
                continue
            if path == SOURCE and rows != WEATHER:
                temp = CACHE.with_suffix(".tmp.local")
                try:
                    temp.write_text(json.dumps(list(rows.values())), encoding="utf8")
                    temp.replace(CACHE)
                except OSError:
                    logging.warning("Hava önbelleği yalnız bellekte tutuluyor.")
            WEATHER.update(rows)
            return rows, status
        raise HTTPException(503, "Hava verisi ve son bilinen kayıt bulunamadı.")


try:
    latest()
except HTTPException:
    pass  # İlk açılışta kaynak yoksa sağlık kontrolü ve Modül 1 çalışabilsin.
