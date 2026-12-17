# Bitlis ve Rahva'da kar örtüsü

İki görüntü de aynı alanı ve aynı Sentinel-2B karesini kapsar (38SKH). Görüntülerin sınırı 42,01–42,23° doğu ve 38,31–38,54° kuzeydir. Tarihler [Earth Search](https://registry.opendata.aws/sentinel-2-l2a-cogs/) kayıtlarındaki çekim anına aittir.

| Yerel görüntü | Kaynak ve Türkiye saati | Kar veya buz | Bulut ve sirüs | Tüm belirsiz pikseller |
| --- | --- | ---: | ---: | ---: |
| [Referans](clear.jpg) | [10 Ekim 2026 11.09](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_38SKH_20261010_0_L2A) | %0 | %0 | %0,051 |
| [Kar örtüsü](snow.jpg) | [9 Kasım 2026 11.09](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_38SKH_20261109_0_L2A) | %76,2609 | %0,0048 | %1,9596 |

**Bir pikselin karlı olması yolun kapandığını göstermez.** Uydu çevredeki çatıyı, tarlayı veya yamacı da görür. 20 metrelik sınıflandırma pikselleri birçok yoldan geniştir. Diğer sınıflarda da geçiş güvenliği bilinmiyor. Kar kalınlığı, trafik ve canlı yol açıklığı ölçülmüyor. Yarışmanın yol durumları bu analizden bağımsızdır.

## Hesaplama

1. [prepare.py](prepare.py) kırmızı, yeşil ve mavi bantları (B04/B03/B02, 10 m) Web Mercator'a dönüştürür. İki tarihe aynı parlaklık eğrisini uygular. [metadata.json](metadata.json) dört köşeyi sol üstten başlayarak saat yönünde verir.
2. [Ekim](clear-scl.png) ve [kasım](snow-scl.png) PNG dosyaları, [Sentinel-2 L2A sınıf kodlarını](https://sentiwiki.copernicus.eu/web/s2-processing) en yakın komşuyla saklar. Tablodaki oranlar bu kırpılmış 960 × 1280 ızgaralardan gelir. Bulut ve sirüs (8–10) belirsiz sınıfına dahildir.
3. [899 araç yolu kesimi](../city/streets.geojson) kasım tarihli **özgün 20 m SCL ızgarasında** piksel sınırlarına göre bölünür. Her parçanın uzunluğu UTM 38N'de (EPSG:32638) metre cinsinden hesaplanır. Kod 11 kar/buz (`snow`), 4–6 diğer yüzeyler (`other`), kalanlar belirsizdir (`unknown`).
4. Kaynak OSM kaydında `tunnel=yes` olan 10 ve `covered=yes` olan bir araç yolu, tüm köşeler aynı sırada ve aynı koordinat hassasiyetinde eşleştiği için `covered: true` taşır. Uydu yalnızca üstteki yüzeyi gördüğünden bu 11 kesimin tamamı belirsizdir.
5. Aynı sınıfa ait bitişik parçalar birleştirilir. [roads.geojson](roads.geojson) içindeki `road`, kaynağın sıfırdan başlayan sıra numarasıdır. `meters` parça uzunluğudur. Toplam 414,500 km çizginin 227,365 km'si kar/buz, 174,412 km'si diğer, 12,723 km'si belirsiz sınıfındadır. 526 kesimin en az bir kısmı kar/buz pikseliyle örtüşür. Bu sayı benzersiz yol adlarını veya kapanmaları saymaz.

## Yeniden üretim

İnternet bağlantısıyla bu klasörde çalıştırın. Sunucunun çalışma bağımlılıkları değişmez.

```sh
uv run --no-project --with rasterio==1.5.2 --with numpy==2.5.5 python prepare.py
```

Betik aynı klasördeki iki JPG, iki PNG, GeoJSON ve metaveri dosyasını yeniler. JPEG ve PNG dosyalarının konumu ayrı metaveride tutulur. Rasterio bu nedenle gömülü konum bilgisi uyarısı verebilir.

Contains modified Copernicus Sentinel data [2026]. [Copernicus kaynak gösterimi](https://documentation.dataspace.copernicus.eu/FAQ.html). Yol çizgileri © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). OSM kaynak zamanı 17 Aralık 2026, uydu tarihleriyle eşzamanlı değildir.
