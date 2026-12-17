---
aliases:
  - Kış Kalkanı mimarisi
tags:
  - kis-kalkani
  - mimari
---

[[Kış Kalkanı.canvas|← Mimari diyagramı]] · [[#Kartalkaya örneği|Örnek]] · [[#Kodda nereden başlamalı|Kod]] · [[#İki kişilik sunum|Sunum]]

# Kar hangi köyün hastane bağlantısını keser?

Kış Kalkanı, kapanan yollar yüzünden **hiçbir hastaneye ulaşamayan köyleri** bulur. Her kapalı yolu sırayla açıp hangi köylerin yeniden erişim kazandığını da hesaplar.

> [!example] Kartalkaya’daki 85 kişi
> Yarışmanın ilk kayıtlarında iki çıkış da kullanılabilir. Yoğun kar denemesinde ikisi de kapanır. Yollardan birini açmak 85 kişiye erişimi geri kazandırır. İkinci yolu da açınca nüfus ikiye katlanmaz.

## Kartalkaya örneği

1. Açılıştaki **3D Bitlis** ekranından **Modül 1 → Kayıtlar** bölümüne geçin. İlk kayıtlarda Y12 kapalıdır. 16 köyün tamamı en az bir hastaneye ulaşır.
2. **Yoğun** seçilince arayüz `GET /api/snow?level=2` isteğini gönderir. Sunucu Y10, Y22, Y24 ve Y27’yi senaryoda kapalı sayar. Toplam 5 yol kapalıdır.
3. **Kartalkaya (K10)** iki komşusuna da ulaşamaz. Y22, Gölkenarı’na (K09) ve oradan Tatvan’a gider. Y24, Selçukbağ’a (K11) ve oradan Ahlat’a gider.
4. **Kayıtlar** seçilince deneme biter. Kullanıcı kayıtları elle değiştirdiyse aynı senaryo farklı sonuç verebilir.

Sunucunun yanıtından üç alanı birlikte okuyun.

```json
{
  "new_closures": 4,
  "newly_isolated": ["K10"],
  "new_population": 85
}
```

## Kodda nereden başlamalı

`frontend/src/App.tsx` adresin sonuna göre ekranı seçer. Varsayılan ekran **3D Bitlis** (`#sehir`). **Modül 1** (`#modul1`) yarışma kayıtlarını, **İlçe ağı** (`#ilce`) ilçeler arasındaki bağlantıları gösterir. **Kar arşivi** içinde **Yol görüntüsü** (`#uydu`) ve **Aylara göre** (`#aylar`) sekmeleri bulunur.

Vite arayüzü `frontend/dist/` içine derler. FastAPI, derlenmiş ekranı ve API’yi aynı adresten sunar. Aşağıdaki akış Modül 1’e aittir.

| Adım | Projedeki dosya | Görevi |
| --- | --- | --- |
| Ekran | `frontend/src/SnowPanel.tsx` | React ile yol seçimi, filtreler, sayısal sıralama, geçmiş ve kar seviyesi |
| İstek | `frontend/src/snow.ts` | Seçilen seviyeyi sunucuya yollar. Yerleşim koordinatlarından harita çizgilerini hazırlar. |
| API | `backend/main.py` | Seviyeyi denetler. Güncel kayıtları alıp `analyze()` işlevine verir. |
| Depolama | `backend/store.py` | `snapshot()` yerleşimleri, yolları ve geçmişi okur. |
| Hesap | `backend/snow.py` ve `backend/access.py` | Önce yol durumlarını, ardından hastanelere erişimi hesaplar. |
| Görünüm | `frontend/src/RoadMap.tsx` | MapLibre ile yolu iki uç arasında çizer. Panelde etkilenen köyler ve nüfus görünür. |

### Modül 1 · Kalıcı kayıtlar

`shared/data/competition/yerlesimler.json` içinde 7 hastaneli merkez ve 16 köy var. `yollar.json` 30 çift yönlü bağlantı içeriyor. İlk Modül 1 veri isteğinde `store.py` iki dosyayı `backend/competition.sqlite3` içine aktarır. İlk yüklemede 27 yol açık, 2 yol riskli ve 1 yol kapalıdır. Sonraki açılışlarda kayıtlar ve geçmiş korunur. İki kişinin ortak değişiklikleri görebilmesi için aynı sunucuya bağlanması gerekir.

**Canlı izleme** · `?izle#modul1` adresinde arayüz düzenleme formunu gizler. İki saniyede bir güncel analizi ister ve geçmişteki işlem sayısı değiştiğinde ekranı yeniler. Kayıt formu normal görünümde **Kayıtlar** seçiliyken açılır.

| API | Sonuç |
| --- | --- |
| `GET /api/operations` | Yerleşimler, yollar ve en yeni işlemden başlayan geçmiş |
| `GET /api/settlements/K03` | Çatakbaşı’nın iki yöndeki komşuları ve Y09, Y10, Y12 yolları |
| `GET /api/roads/Y12` | Y12’nin kayıtlı durumu ve özellikleri |
| `PATCH /api/roads/Y12` | Onaylanan durum değişikliği ve geçmiş kaydı |

**Örnek kayıt** · Kayıtlar ekranında ekip Y12’yi açtığında `backend/roads.py` aşağıdaki alanları denetler. Bu işlem yerel veritabanını değiştirir.

```json
{"status": "acik", "actor": "Saha ekibi", "reason": "Küreme tamamlandı"}
```

Durum `acik`, `riskli` veya `kapali` olmalı. Boş ad, boş gerekçe veya geçersiz durum 400, bilinmeyen yol 404 döndürür. SQLite eski ve yeni durumu, kişiyi, gerekçeyi ve zamanı aynı işlemde kaydeder. Durum değişmezse ikinci bir geçmiş satırı oluşmaz.

### Ek deneme · Kar senaryosu

Yolun kayıtlı durumu `durum`, denemenin sonucu `scenario` alanında saklanır. Seviye 0 kaydı aynen gösterir. Diğer seviyelerde `forecast()` puanları toplar.

| Girdi | Kural | Y22 örneği |
| --- | --- | --- |
| Kar | Hafif 1, yoğun 2, tipi 3 | Yoğun → 2 |
| En yüksek nokta | En az 2.000 m ise +1 | 2.140 m → 1 |
| Zemin | Asfalt dışındaki yüzeylere +1 | Toprak → 1 |

**Toplam 4** olduğu için Y22 kapanır. 3 puan riskli, 4 ve üzeri kapalı sayılır. Daha düşük puanda açık yol açık kalır. Senaryo kayıtlı riski veya kapanmayı hafifletmez. Bu eşikler deneme için seçildi. Saha doğruluğu ölçülmedi.

### Erişim hesabı

Bir yerleşime **düğüm**, iki yerleşim arasındaki yola **kenar** denir. Soru, herhangi bir hastaneye bağlantı kalıp kalmadığıdır. Kilometre veya süre hesabı gerekmez.

1. `unreachable()` kapalı yolları atlar. Açık ve riskli yolları iki yönlü komşu listesine ekler.
2. Yedi hastaneyi aynı kuyruğa koyar. Sıradaki yerleşimin görülmemiş komşularını işaretleyip kuyruğa ekler. Buna **genişlik öncelikli arama (BFS)** denir.
3. Kuyruk boşalınca işaretlenmeyen köyler hastaneye ulaşamaz. Senaryodaki bu kümeden önceden erişimi olmayan köyler çıkarılır. Kalan köylerin nüfusu birer kez toplanır.
4. Her kapalı yol ayrı ayrı açılmış gibi tarama tekrarlanır. `restored` o yol sayesinde yeniden erişim kazanan köyleri gösterir.

> [!question]- Ağ büyürse hesap ne kadar sürer?
> **V** yerleşim sayısı, **E** yol sayısı ve **K** senaryodaki toplam kapalı yol sayısıdır. Tek taramanın süresi ve yardımcı belleği `O(V + E)` olur. Kayıt ve senaryo için iki taramaya her kapalı yol için bir tarama eklenir. Toplam süre `O((K + 2) × (V + E))`, sonuçları sıralama maliyeti ayrıca `O(V log V)` olur. Yoğun kar örneğinde 23 yerleşim, 30 yol ve 5 kapalı bağlantı için **7 tarama** yapılır.

## Gerçek coğrafya

Yarışma köyleri ve yolları kurgusaldır. Harita çizgileri yalnızca uçları birleştirir. Aşağıdaki kaynaklar kendi konumlarını kullanır. Hiçbiri kendi başına Modül 1’de yol kapatamaz.

| Kaynak | Ne anlatır? | Sınırı |
| --- | --- | --- |
| **İlçe ağı** · `shared/data/real/bitlis.json` | `DistrictDemo.tsx` yedi basitleştirilmiş güzergâhı `GET /api/network` ile alır. `POST /api/simulate` kapalı yolları dener. | Tarama yalnız Bitlis’ten başlar. Bitlis–Tatvan kapandığında Hizan üzerinden bağlantı sürer. Ağ tüm il yollarını kapsamaz. |
| **3D Bitlis** · `shared/data/real/city/` | `CityMap.tsx` ve `cityLayer.ts` MapLibre ve Three.js ile Merkez ve Rahva’da 8.904 bina izini ve 899 yol kesimini gösterir. Sokaklar, arazi ve kurum konumları yerel dosyalardadır. | Bina yükseklikleri, cepheler ve çatı karı temsilidir. Bir binanın beyaz görünmesi saha ölçümü sayılmaz. |
| **Kar arşivi → Yol görüntüsü** · `shared/data/real/imagery/` | `SatelliteRoads.tsx` aynı bölgenin 10 Ekim ve 9 Kasım 2026 tarihli Sentinel-2B görüntülerini karşılaştırır. `prepare.py`, sokak çizgilerini kasım görüntüsünün 20 metrelik hücrelerine göre böler. | Tek hücre yol ile çevresini birlikte içerebilir. Tünel ve örtülü geçitler belirsiz sayılır. Tarihi bilinmeyen Esri harita altlığı bu hesaba girmez. |
| **Kar arşivi → Aylara göre** · `shared/data/real/snow-monthly.json` | `shared/build_snow_monthly.py`, NASA MODIS’in 2023–2025 verilerinde aynı ayın geçerli gözlemlerini hücre başına ortalar. `MonthlySnow.tsx` bu yerel dosyayı okur. | Yüzde karla kaplı alanı anlatır. Kar kalınlığını veya bir yolun kapanma olasılığını vermez. `null` gözlem eksikliğidir. |
| **Aylara göre → Kar yağışlı günler** · `shared/data/real/snowfall-days.json` | `shared/build_snowfall_days.py`, ERA5 modelinin ilçe merkezlerinde en az 0,1 cm yeni kar hesapladığı günleri sayar. Her ayı 2023–2025 için ortalar. | Yaklaşık 25 km’lik model hücresini birkaç ilçe paylaşabilir. Yerde önceki günlerden kar kalabilir. |
| **Saha haberleri** · `shared/data/real/field-records.json` | `FieldRecords.tsx` olayları yayın ayına göre listeler. Örneğin E004, 6 Mayıs 2022’de Nemrut yolunda fırtına yüzünden çalışmaya ara verilmesini anlatır. | Konum kalderayı işaretler. Çalışılan yol kesiminin tam yeri bilinmiyor. Haberler kar ortalamasına katılmaz. |

**3D şehirde iki kar ayarı** · **Uydu kar örtüsü · 9 Kas 2026** seçilince `WinterLayer.tsx`, Kar arşivi ile aynı tarihli görüntüyü ve yol kesimlerini yükler. **Çatılarda kar** sürgüsü yalnızca modelin görünüşünü değiştirir. Uydu ölçümünü ve yol kayıtlarını etkilemez.

**Konum örneği** · Haritada önce boylam, sonra enlem yazılır. `city/places.json` içinde Bitlis Devlet Hastanesi `[42.1403603, 38.441793]` noktasındadır. Tatvan Devlet Hastanesi ile Bitlis Ağız ve Diş Sağlığı Merkezi ayrı kayıtlardır. Yarışma hesabı kendi JSON dosyasındaki `hastane` alanını kullanır. Burada Bitlis Merkez düğümü `[42.108, 38.401]` konumundadır.

> [!example] 9 Kasım görüntüsünde kaç yolun çevresinde kar veya buz var?
> 899 yol kesiminin 526’sı en az bir kar veya buz hücresinden geçiyor. Toplam 414,5 km yol çizgisinin yaklaşık 227,37 km’si bu hücrelerde. Yaklaşık 12,72 km belirsiz. Görüntü alanındaki %76,3 kar ve buz oranı yol kapanmalarını ölçmez.

> [!example] Bitlis’te şubatta %84 kar örtüsü ve 8 kar yağışlı gün nasıl birlikte mümkün?
> MODIS, Bitlis merkezinin bulunduğu yaklaşık 4,4 × 5,6 km’lik hücrede ortalama %84 kar örtüsü gösterir. ERA5 ise 2023, 2024 ve 2025’in şubat aylarında sırasıyla 9, 4 ve 11 gün yeni kar hesaplar. Ortalama **8 gün** eder. Yerdeki kar, yağış bittikten sonra da kalabilir.

## İki kişilik sunum

**İlk kişi** · Kayıtlar ekranında Y12’yi gösterin. Filtreleri uygulayın ve Çatakbaşı’nın üç bağlantısını inceleyin. Güncellemenin geçmişe nasıl yazıldığını anlatın. Ardından Yoğun seçip “Dört yol daha kapandı. Hangi köy hastaneye ulaşamıyor?” diye sorun.

**İkinci kişi** · Y22’nin dört puanını hesaplayın. Y24’ün de kapandığını gösterin. Kartalkaya’nın iki çıkışını ve 85 kişinin neden bir kez sayıldığını açıklayın. Kayıtlar’a dönün. Son olarak tarihli uydu görüntüsü, aylık ortalama ve 3D şehirdeki görsel çatı karı arasındaki farkı açıklayın.

> [!tip] Jüri “Bunu nasıl doğruladınız?” diye sorarsa
> İlk veride beklenen sonucu ve deneme kurallarını açıklayın. Bitlis araştırmasındaki yer adları ve yaklaşık konumlar örnek olay seçmeye yardım eder. Tek tek yolların ölçülmüş kapanma durumlarını içermez. Saha doğruluğu için tarih ve yol kimliği belli kapanma kayıtları gerekir.

**Dayanaklar** · Proje kökündeki `README.md`, yarışma JSON dosyaları, [Yunus’un rehberi](https://github.com/sametkarabulut-dev/Administrator/blob/6acd57e/Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md) (§1, 3, 4, 5), `Bitlis_Karla_Mucadele_Arastirmasi_v0_1.md` ve [NASA MODIS kar örtüsü ürünü](https://doi.org/10.5067/MODIS/MOD10CM.061).
