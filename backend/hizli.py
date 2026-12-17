"""S1 türü soruları özgün yarışma verisinden çöz. Veritabanına yazmaz."""

import argparse
import json
from pathlib import Path

from .s1 import impact, read


def closures_from(path):
    notice = json.loads(path.read_text(encoding="utf-8-sig"))
    ids = notice.get("kapatilan_yollar") if isinstance(notice, dict) else None
    if not isinstance(ids, list) or not all(isinstance(key, str) for key in ids):
        raise ValueError(f"{path} içinde kapatilan_yollar listesi bekleniyor")
    return set(ids)


def solve(closures):
    places, roads = read("yerlesimler.json"), read("yollar.json")
    villages, population = impact(places, roads, closures)

    # İkinci kontrol BFS kullanmaz. Geçilebilir her yolun iki ucundaki kümeleri birleştir.
    hospitals = {p["id"] for p in places["merkezler"] if p["hastane"]}
    people = {v["id"]: v["nufus"] for v in places["koyler"]}
    groups = {key: {key} for key in hospitals | people.keys()}
    for road in roads:
        if road["id"] in closures or road["durum"] == "kapali":
            continue
        merged = groups[road["baslangic"]] | groups[road["bitis"]]
        for key in merged:
            groups[key] = merged
    missing = {key for key in people if groups[key].isdisjoint(hospitals)}
    if missing != {v["id"] for v in villages} or population != sum(people[k] for k in missing):
        raise ValueError("İki hesap uyuşmadı. Görev kurallarını ve verileri kontrol et.")
    return villages, population


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", type=Path, nargs="*", help="Kapatma listesi JSON dosyaları")
    parser.add_argument("--kapat", nargs="+", default=[], help="Ek kapalı yol kodları")
    parser.add_argument("--temel", action="store_true", help="Yalnızca özgün yollar.json")
    args = parser.parse_args()
    if args.temel == bool(args.files or args.kapat):
        parser.error("Dosya veya yol kodu ver. Yalnız özgün veri için --temel kullan.")
    closed = set(args.kapat)
    try:
        for path in args.files:
            closed.update(closures_from(path))
        villages, total = solve(closed)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print("İşaretle:", ", ".join(v["id"] + " " + v["ad"] for v in villages) or "Hiçbiri")
    print("Toplam nüfus:", total)
    print("Köy sayısı:", len(villages))
    print("Kontrol:", " + ".join(str(v["nufus"]) for v in villages) or "0")
    print("Özgün durumlar +", ", ".join(sorted(closed)) or "ek kapanış yok")


if __name__ == "__main__":
    main()
