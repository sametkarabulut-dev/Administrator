"""Compose üzerinde doğal dil testi. --live seçeneği yapılandırılmış model API'sini kullanır."""
import sys
from concurrent.futures import ThreadPoolExecutor

from check_agent import check

QUESTIONS = [
    ("K12", 0, "4x4", "Süphanaltı'ndan 00:00'da ambulans çıkarsa maliyet 20 diye duydum, doğru mu?"),
    ("K12", 0, "4x4", "Gece on ikide Süphanaltı için dört çekerle hastaneye ulaşmanın maliyeti ne?"),
    ("K12", 0, "standart", "Süphanaltı'ndan gece 00:00'da normal araçla hastaneye gidebilir miyiz?"),
    ("K01", 7, "standart", "Sabah yedide Karapınar'dan otomobille en yakın hastaneye nasıl giderim?"),
    ("K02", 0, "4x4", "Saat 00.00, Ilıcak'tayız. Ambulans hangi yolu kullansın?"),
    ("K03", 0, "4x4", "Çatakbaşı için saat 00:00'da 4x4 ile en düşük maliyetli hastane rotası hangisi?"),
    ("K04", 1, "4x4", "Gece birde Yaylakonak'tan hasta alacak ambulansa açık rota var mı?"),
    ("K05", 1, "4x4", "Dereboyu'ndan 01:00'de hastaneye dört çekerle gitsek maliyet ne çıkar?"),
    ("K06", 10, "4x4", "Saat onda Taşlıyamaç'tan ambulans çıkarsa hangi hastaneye gider, hangi yoldan?"),
    ("K06", 5, "4x4", "Taşlıyamaç için sabah beşte ambulansın rota maliyetini söyler misin?"),
    ("K07", 0, "4x4", "Kayalıdere'deyiz, saat 00:00. Ambulans bizi nereye götürür?"),
    ("K08", 5, "4x4", "Sarıçiçek'ten 05:00'te dört çekerle hastaneye ulaşabiliyor muyuz?"),
    ("K09", 7, "standart", "Gölkenarı'ndan saat 07:00'de standart araçla hastaneye gidilebilir mi?"),
    ("K09", 4, "4x4", "Sabah dörtte Gölkenarı için ambulansın izleyeceği yolu bulur musun?"),
    ("K10", 0, "4x4", "Kartalkaya'dan 00:00'da hastaneye 4x4 ile gitmek kaç birim tutar?"),
    ("K11", 19, "standart", "Akşam yedide Selçukbağ'dan binek araçla hangi hastaneye ulaşırım?"),
    ("K13", 6, "4x4", "Cevizlik için sabah altıda ambulans lazım, hastaneye hangi yoldan gitsin?"),
    ("K14", 14, "standart", "Öğleden sonra ikide Ovacık'tan normal araçla hastaneye yol var mı?"),
    ("K15", 0, "4x4", "Bozdağ'dan gece 00:00'da ambulansla hastaneye en uygun güzergâh nedir?"),
    ("K16", 7, "4x4", "Kuşkonağı'ndan 07:00'de yola çıkan 4x4 için hastane ve maliyet ne olur?"),
]


def compare(case):
    source, hour, vehicle, question = case
    route, reply = check(({"id": source}, hour, vehicle), question, local="--live" not in sys.argv)
    return f"{source} {hour:02}:00 {vehicle} | {reply['model']} | {route['maliyet']} | {reply['cevap']}"


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = [pool.submit(compare, case) for case in QUESTIONS]
        failures = 0
        for case, result in zip(QUESTIONS, results):
            try:
                print(result.result())
            except Exception as error:
                failures += 1
                print("HATA", case, error)
    print(f"{len(results) - failures}/{len(results)}")
    sys.exit(bool(failures))
