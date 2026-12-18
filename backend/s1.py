"""S1 · AKOM duyurusu. Hesap her zaman jürinin özgün dosyalarından başlar."""

import argparse
import json

from .access import unreachable
from .store import DATA, change_statuses


def read(name):
    return json.loads((DATA / name).read_text(encoding="utf-8-sig"))


def storm(apply=False):
    notice = read("S1_kapatma_listesi.json")
    closures = notice["kapatilan_yollar"]
    result = impact(read("yerlesimler.json"), read("yollar.json"), closures)
    if apply:
        reason = notice["kaynak"] + " · " + notice["yayin_zamani"]
        change_statuses(closures, "kapali", "AKOM", reason, source="s1")
    return result


def impact(places, roads, closures):
    unknown = set(closures) - {road["id"] for road in roads}
    if unknown:
        raise ValueError(f"Bilinmeyen yol: {sorted(unknown)}")

    closed = set(closures) | {r["id"] for r in roads if r["durum"] == "kapali"}
    hospitals = [p["id"] for p in places["merkezler"]]
    villages = places["koyler"]
    points = hospitals + [v["id"] for v in villages]
    edges = [{"id": r["id"], "start": r["baslangic"], "end": r["bitis"]} for r in roads]
    isolated = set(unreachable(points, edges, closed, hospitals))
    lost = [v for v in villages if v["id"] in isolated]

    return lost, sum(v["nufus"] for v in lost)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Duyurudaki yolları Modül 1'de kapat")
    villages, population = storm(parser.parse_args().apply)
    for village in villages:
        print(village["id"], village["ad"], village["nufus"])
    print("Toplam", population)
