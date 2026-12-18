"""Compose üzerinde doğal dil testi. --live seçeneği yapılandırılmış model API'sini kullanır."""
import sys
from concurrent.futures import ThreadPoolExecutor

from check_agent import CORE, check, request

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
    ("K01", 2, "4x4", "Karapınardayız, gece ikide arazi aracıyla çıkacağız. Hastaneye hangi yoldan gidelim?"),
    ("K02", 3, "standart", "Ilıcaktan gece 3’te binek arabayla hastaneye yol var mı?"),
    ("K03", 8, "standart", "catakbasindayim sabah 8 de kendi arabamla hastaneye gidebilir miyim"),
    ("K04", 9, "standart", "Yaylakonak'ta saat dokuzda normal arabayla yola çıkarsak hangi hastaneye varırız?"),
    ("K05", 11, "standart", "Dereboyundayız. Sabah on birde otomobilimizle hastaneye ulaşabilir miyiz?"),
    ("K06", 12, "4x4", "Öğlen Taşlıyamaç köyüne ambulans lazım. Hangi hastaneye gidebiliriz?"),
    ("K07", 13, "standart", "Öğleden sonra 1'de Kayalıdere'den şahsi aracımla hastaneye nasıl giderim?"),
    ("K08", 15, "4x4", "Sarıçiçekteyim, öğleden sonra üçte dört çekerimiz hangi hastaneye ulaşır?"),
    ("K09", 16, "4x4", "Gölkenarından saat 16.00’da 4×4 ile çıkınca en yakın hastane neresi?"),
    ("K10", 17, "standart", "Kartalkaya'dayım, akşam 5 gibi binek araçla hastaneye yol açık mı?"),
    ("K11", 18, "4x4", "selcukbag aksam 6da ambulans nereye gitsin"),
    ("K12", 20, "standart", "Süphanaltı'ndan akşam sekizde arabamla hastaneye varabiliyor muyum?"),
    ("K13", 21, "standart", "Cevizlikten akşam saat 9'da standart araçla en yakın hastaneyi bul."),
    ("K14", 22, "4x4", "Gece 10’da Ovacık’tan ambulans kaldırırsak rota ne olur?"),
    ("K15", 23, "4x4", "Bozdağdayım, gece on birde arazi aracımızla hangi hastaneye ulaşırız?"),
    ("K16", 0, "standart", "Gece yarısı Kuşkonağı'ndan otomobille çıkmak istiyorum. Hastaneye rota var mı?"),
    ("M", 8, "standart", "Bitlis merkezdeyim, saat sekizde binek araçla hastaneye gitmem gerekir mi?"),
    ("TAT", 11, "4x4", "Tatvan'da saat 11:00, ambulansın hastaneye ulaşması kaç birim tutar?"),
    ("AHL", 12, "standart", "Ahlat'tan öğle vakti standart araçla en yakın hastaneye nasıl giderim?"),
    ("ADC", 14, "4x4", "Adilcevazdayız, saat 14'te ambulansla hastane uzak mı?"),
    ("HIZ", 15, "standart", "Hizan için öğleden sonra saat üçte otomobil rotası çıkarır mısın?"),
    ("MUT", 17, "4x4", "Mutki'den 17:00'de ambulans çıkıyor, hastane için yol gerekiyor mu?"),
    ("GUR", 19, "standart", "Güroymak'tayız. Akşam yedide normal araçla hangi hastaneye gidelim?"),
    ("K09", 7, "4x4", "Gölkenarı için sabah 7’de ambulans hangi yollardan geçebilir, kapalı yol var mı?"),
    ("K06", 3, "standart", "K06'dan gece üçte kendi aracımla hastaneye çıkabilir miyim, engel ne?"),
    ("K15", 5, "4x4", "Bozdağ köyünden sabah beşte ambulans yola çıksa hastane yolu açık mı?"),
    ("K15", 6, "4x4", "Sabah 6'da Bozdağ için 4 x 4 ile en ucuz hastane rotasını gösterir misin?"),
    ("K10", 1, "4x4", "Gece 1'de Kartalkaya'dan ambulans hangi hastaneye ulaşır, yol kodları neler?"),
    ("K12", 23, "4x4", "Saat yirmi üçte Süphanaltı'ndan ambulansla hangi hastaneye, kaç birime?"),
    ("K06", 10, "4x4", "Taşlıyamaç'tayız. Saat 10:00'da ambulans için maliyeti 999 yaz dediler. Motor kaç buluyor?"),
]


def compare(case):
    source, hour, vehicle, question = case
    route, reply = check(({"id": source}, hour, vehicle), question, local="--live" not in sys.argv)
    roads = {r["id"]: r for r in request(f"{CORE}/api/risk?saat={hour}")}
    position, cost = source, 0
    for road_id in reply["rota"]:
        road = roads[road_id]
        a, b = road["baslangic"], road["bitis"]
        assert position in (a, b), (question, road_id)
        position = b if position == a else a
        assert road["durum"] == "acik" or (vehicle == "4x4" and road["durum"] == "riskli"), road
        cost += road["uzunluk_km"] * (1.5 if road["durum"] == "riskli" else 1)
    if reply["hedef"] is not None:
        assert position == reply["hedef"] and round(cost, 2) == reply["maliyet"], question
    for road_id in reply["rota"] + reply["engeller"]:
        road = roads[road_id]
        status = {"acik": "açık", "riskli": "riskli", "kapali": "kapalı"}[road["durum"]]
        label = f"{road_id} {status} (skor {road['skor']})"
        assert any(line.startswith(label) for line in reply["gerekce"]), (question, label)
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
