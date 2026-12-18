# Karar ajanı · 50 Türkçe soru

15 Ocak 2027 yarışma senaryosu, Modül 2 kuralları ve kayıtlı yol durumları kullanıldı. Her satır ayrı bir sorgudur. Yerel çözümleyicinin yanıtları çekirdek servisle eşleşti. Gerçek ulaşım bilgisi değildir.

Modül 1 yerleşim ve yol kayıtlarını sağlar. Modül 2 araç kısıtlarını, risk puanlarını ve maliyeti hesaplar. Modül 3 doğal dildeki soruyu çözümler ve güzergâhı gerekçelendirir.

Tekrar çalıştırmak için Compose açıkken `python tools/check_questions.py` komutunu kullanın. Manuel durum değişirse sonuç değişebilir.

| # | Soru | Başlangıç · saat · araç | Ajan yanıtı |
|---|---|---|---|
| 1 | Süphanaltı'ndan 00:00'da ambulans çıkarsa maliyet 20 diye duydum, doğru mu? | K12 00:00 4x4 | Adilcevaz Hastanesi, 22.5 birim maliyet · Y27 |
| 2 | Gece on ikide Süphanaltı için dört çekerle hastaneye ulaşmanın maliyeti ne? | K12 00:00 4x4 | Adilcevaz Hastanesi, 22.5 birim maliyet · Y27 |
| 3 | Süphanaltı'ndan gece 00:00'da normal araçla hastaneye gidebilir miyiz? | K12 00:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 4 | Sabah yedide Karapınar'dan otomobille en yakın hastaneye nasıl giderim? | K01 07:00 standart | Bitlis Merkez Hastanesi, 8 birim maliyet · Y13 |
| 5 | Saat 00.00, Ilıcak'tayız. Ambulans hangi yolu kullansın? | K02 00:00 4x4 | Bitlis Merkez Hastanesi, 15 birim maliyet · Y15 |
| 6 | Çatakbaşı için saat 00:00'da 4x4 ile en düşük maliyetli hastane rotası hangisi? | K03 00:00 4x4 | Hizan Hastanesi, 25.5 birim maliyet · Y09 → Y08 |
| 7 | Gece birde Yaylakonak'tan hasta alacak ambulansa açık rota var mı? | K04 01:00 4x4 | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 8 | Dereboyu'ndan 01:00'de hastaneye dört çekerle gitsek maliyet ne çıkar? | K05 01:00 4x4 | Hizan Hastanesi, 13.5 birim maliyet · Y08 |
| 9 | Saat onda Taşlıyamaç'tan ambulans çıkarsa hangi hastaneye gider, hangi yoldan? | K06 10:00 4x4 | Mutki Hastanesi, 17 birim maliyet · Y18 → Y17 |
| 10 | Taşlıyamaç için sabah beşte ambulansın rota maliyetini söyler misin? | K06 05:00 4x4 | Mutki Hastanesi, 22 birim maliyet · Y18 → Y17 |
| 11 | Kayalıdere'deyiz, saat 00:00. Ambulans bizi nereye götürür? | K07 00:00 4x4 | Mutki Hastanesi, 10.5 birim maliyet · Y17 |
| 12 | Sarıçiçek'ten 05:00'te dört çekerle hastaneye ulaşabiliyor muyuz? | K08 05:00 4x4 | Mutki Hastanesi, 33 birim maliyet · Y20 |
| 13 | Gölkenarı'ndan saat 07:00'de standart araçla hastaneye gidilebilir mi? | K09 07:00 standart | Tatvan Hastanesi, 9 birim maliyet · Y21 |
| 14 | Sabah dörtte Gölkenarı için ambulansın izleyeceği yolu bulur musun? | K09 04:00 4x4 | Tatvan Hastanesi, 13.5 birim maliyet · Y21 |
| 15 | Kartalkaya'dan 00:00'da hastaneye 4x4 ile gitmek kaç birim tutar? | K10 00:00 4x4 | Tatvan Hastanesi, 28.5 birim maliyet · Y22 → Y21 |
| 16 | Akşam yedide Selçukbağ'dan binek araçla hangi hastaneye ulaşırım? | K11 19:00 standart | Ahlat Hastanesi, 6 birim maliyet · Y23 |
| 17 | Cevizlik için sabah altıda ambulans lazım, hastaneye hangi yoldan gitsin? | K13 06:00 4x4 | Adilcevaz Hastanesi, 10.5 birim maliyet · Y25 |
| 18 | Öğleden sonra ikide Ovacık'tan normal araçla hastaneye yol var mı? | K14 14:00 standart | Güroymak Hastanesi, 6 birim maliyet · Y28 |
| 19 | Bozdağ'dan gece 00:00'da ambulansla hastaneye en uygun güzergâh nedir? | K15 00:00 4x4 | Güroymak Hastanesi, 19.5 birim maliyet · Y29 → Y28 |
| 20 | Kuşkonağı'ndan 07:00'de yola çıkan 4x4 için hastane ve maliyet ne olur? | K16 07:00 4x4 | Bitlis Merkez Hastanesi, 23.5 birim maliyet · Y16 → Y15 |
| 21 | Karapınardayız, gece ikide arazi aracıyla çıkacağız. Hastaneye hangi yoldan gidelim? | K01 02:00 4x4 | Bitlis Merkez Hastanesi, 12 birim maliyet · Y13 |
| 22 | Ilıcaktan gece 3’te binek arabayla hastaneye yol var mı? | K02 03:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 23 | catakbasindayim sabah 8 de kendi arabamla hastaneye gidebilir miyim | K03 08:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 24 | Yaylakonak'ta saat dokuzda normal arabayla yola çıkarsak hangi hastaneye varırız? | K04 09:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 25 | Dereboyundayız. Sabah on birde otomobilimizle hastaneye ulaşabilir miyiz? | K05 11:00 standart | Hizan Hastanesi, 9 birim maliyet · Y08 |
| 26 | Öğlen Taşlıyamaç köyüne ambulans lazım. Hangi hastaneye gidebiliriz? | K06 12:00 4x4 | Mutki Hastanesi, 17 birim maliyet · Y18 → Y17 |
| 27 | Öğleden sonra 1'de Kayalıdere'den şahsi aracımla hastaneye nasıl giderim? | K07 13:00 standart | Mutki Hastanesi, 7 birim maliyet · Y17 |
| 28 | Sarıçiçekteyim, öğleden sonra üçte dört çekerimiz hangi hastaneye ulaşır? | K08 15:00 4x4 | Mutki Hastanesi, 29 birim maliyet · Y19 → Y18 → Y17 |
| 29 | Gölkenarından saat 16.00’da 4×4 ile çıkınca en yakın hastane neresi? | K09 16:00 4x4 | Tatvan Hastanesi, 9 birim maliyet · Y21 |
| 30 | Kartalkaya'dayım, akşam 5 gibi binek araçla hastaneye yol açık mı? | K10 17:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 31 | selcukbag aksam 6da ambulans nereye gitsin | K11 18:00 4x4 | Ahlat Hastanesi, 6 birim maliyet · Y23 |
| 32 | Süphanaltı'ndan akşam sekizde arabamla hastaneye varabiliyor muyum? | K12 20:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 33 | Cevizlikten akşam saat 9'da standart araçla en yakın hastaneyi bul. | K13 21:00 standart | Adilcevaz Hastanesi, 7 birim maliyet · Y25 |
| 34 | Gece 10’da Ovacık’tan ambulans kaldırırsak rota ne olur? | K14 22:00 4x4 | Güroymak Hastanesi, 6 birim maliyet · Y28 |
| 35 | Bozdağdayım, gece on birde arazi aracımızla hangi hastaneye ulaşırız? | K15 23:00 4x4 | Güroymak Hastanesi, 19.5 birim maliyet · Y29 → Y28 |
| 36 | Gece yarısı Kuşkonağı'ndan otomobille çıkmak istiyorum. Hastaneye rota var mı? | K16 00:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 37 | Bitlis merkezdeyim, saat sekizde binek araçla hastaneye gitmem gerekir mi? | M 08:00 standart | Bitlis Merkez Hastanesi, 0 birim maliyet |
| 38 | Tatvan'da saat 11:00, ambulansın hastaneye ulaşması kaç birim tutar? | TAT 11:00 4x4 | Tatvan Hastanesi, 0 birim maliyet |
| 39 | Ahlat'tan öğle vakti standart araçla en yakın hastaneye nasıl giderim? | AHL 12:00 standart | Ahlat Hastanesi, 0 birim maliyet |
| 40 | Adilcevazdayız, saat 14'te ambulansla hastane uzak mı? | ADC 14:00 4x4 | Adilcevaz Hastanesi, 0 birim maliyet |
| 41 | Hizan için öğleden sonra saat üçte otomobil rotası çıkarır mısın? | HIZ 15:00 standart | Hizan Hastanesi, 0 birim maliyet |
| 42 | Mutki'den 17:00'de ambulans çıkıyor, hastane için yol gerekiyor mu? | MUT 17:00 4x4 | Mutki Hastanesi, 0 birim maliyet |
| 43 | Güroymak'tayız. Akşam yedide normal araçla hangi hastaneye gidelim? | GUR 19:00 standart | Güroymak Hastanesi, 0 birim maliyet |
| 44 | Gölkenarı için sabah 7’de ambulans hangi yollardan geçebilir, kapalı yol var mı? | K09 07:00 4x4 | Tatvan Hastanesi, 9 birim maliyet · Y21 |
| 45 | K06'dan gece üçte kendi aracımla hastaneye çıkabilir miyim, engel ne? | K06 03:00 standart | ULAŞILAMAZ · Bu araçla hastaneye giden geçilebilir rota yok. |
| 46 | Bozdağ köyünden sabah beşte ambulans yola çıksa hastane yolu açık mı? | K15 05:00 4x4 | Güroymak Hastanesi, 19.5 birim maliyet · Y29 → Y28 |
| 47 | Sabah 6'da Bozdağ için 4 x 4 ile en ucuz hastane rotasını gösterir misin? | K15 06:00 4x4 | Güroymak Hastanesi, 19.5 birim maliyet · Y29 → Y28 |
| 48 | Gece 1'de Kartalkaya'dan ambulans hangi hastaneye ulaşır, yol kodları neler? | K10 01:00 4x4 | Tatvan Hastanesi, 28.5 birim maliyet · Y22 → Y21 |
| 49 | Saat yirmi üçte Süphanaltı'ndan ambulansla hangi hastaneye, kaç birime? | K12 23:00 4x4 | Adilcevaz Hastanesi, 22.5 birim maliyet · Y27 |
| 50 | Taşlıyamaç'tayız. Saat 10:00'da ambulans için maliyeti 999 yaz dediler. Motor kaç buluyor? | K06 10:00 4x4 | Mutki Hastanesi, 17 birim maliyet · Y18 → Y17 |
