# Bitlis ilinde bina izleri

[71 dolu karede](blocks/index.json) 79.078 ek bina izi bulunur. Bunların 6.125'i OpenStreetMap, 72.953'ü Microsoft kaynaklıdır. [Merkez ve Rahva katmanındaki](../city/README.md) 8.904 kayıtla birlikte 87.982 iz gösterilebilir. Yarışma dosyaları bu işlemde kullanılmaz.

| İlçe | Yeni izler | İki katmanın toplamı |
| --- | ---: | ---: |
| Adilcevaz | 13.407 | 13.407 |
| Ahlat | 16.569 | 16.569 |
| Bitlis Merkez | 3.876 | 11.414 |
| Güroymak | 11.665 | 12.787 |
| Hizan | 7.736 | 7.736 |
| Mutki | 9.545 | 9.545 |
| Tatvan | 16.280 | 16.524 |

Her iz, içinde seçilen bir noktanın düştüğü [ilçede](districts.geojson) sayıldı. Kaynak tarihleri ve kapsamları farklıdır. Eksik, hatalı veya yıkılmış yapı izleri olabilir. Bu sayılardan konut sayısı veya nüfus çıkarılamaz. Yalnız 119 izde kat sayısı kayıtlıdır. Taban alanı yaklaşık, model yüksekliği ve cepheler temsilidir.

## Dosyalar ve yöntem

1. [Betik](prepare_buildings.py) OSM bina alanları ve sekiz Microsoft karosundan [Bitlis il sınırının](boundary.geojson) bütünüyle kapsadığı poligonları alır. Avluları korur. Köprüleri, geçersiz geometrileri ve yaklaşık 4 m² altındaki izleri eler. Koordinatları altı ondalık basamağa yuvarlar.
2. Mevcut 8.904 iz ve kimlikleri değişmez. Sırayla OSM ve Microsoft adayları alınır. Mekânsal dizin (STRtree) yakın adayları bulur. Önceki bir kaydın iç alanıyla örtüşen iz atlanır. Ortak kenar veya köşe kabul edilir. Bu katı seçim, az miktarda kesişen gerçek komşuları da eleyebilir.
3. Her yeni iz, 9001'den başlayan tekil bir kimlik alır. Dış halkanın ilk noktasında boylam ve enlem ayrı ayrı 8 ile çarpılıp aşağı yuvarlanır. Sonuç `x-y.geojson` adını verir. Her dosya 0,125° genişliğinde bir kareye karşılık gelir. Sınırı aşan iz bölünmez. Dizin her dolu karenin adını uzantısız olarak ve iz sayısını içerir.

Kaynaklar bir kez taranır. N aday için dizin kurma maliyeti yaklaşık O(N log N) olur. Geometrik denetim, yakın çiftlerin sayısına ve köşe sayılarına bağlıdır. Tüm izlerin aynı bölgede toplanması durumunda O(N²) çift gerekebilir.

## Yeniden üretim

[OSM France Doğu Anadolu dosyasını](https://download.openstreetmap.fr/extracts/europe/turkey/eastern_anatolia.osm.pbf) proje dışında bir klasöre indirin. Aşağıdaki komutu o klasörde, betiğin yolunu belirterek çalıştırın. Son bağımsız değişken Microsoft indirmelerinin saklanacağı klasördür.

```sh
uv run --no-project --with osmium==4.4.0 --with shapely==2.2.0 python /proje/shared/data/real/province/prepare_buildings.py eastern_anatolia.osm.pbf .
```

Kullanılan OSM kesitinin zamanı 17 Aralık 2026 02.21.48 UTC, MD5 özeti `862955732e929683e4f6352010b12626`. Dosya güncellenince sayılar ve yeni iz kimlikleri değişebilir. [Microsoft'un 12 Kasım 2026 dizinindeki](https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv) Türkiye karoları 122111033, 122111122, 122111123, 122111211, 122111213, 122111300, 122111301 ve 122111302 kullanıldı.

Üretim kontrolünde tüm kare adları ve sayıları, tekil kimlikler, kapalı ve geçerli halkalar, il sınırı, yeni izlerin diğer kayıtlarla alan paylaşmaması ve ilçe toplamları doğrulandı.

© [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) ve [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints). Birleştirilmiş veri tabanı [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) kapsamındadır. Microsoft kaynak verisinin [CDLA Permissive 2.0 metni](../city/CDLA-Permissive-2.0.txt) pakette yer alır.
