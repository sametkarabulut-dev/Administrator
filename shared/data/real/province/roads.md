# Bitlis il sınırları, yollar ve yerleşimler

Veriler [OSM France Doğu Anadolu kesitinden](https://download.openstreetmap.fr/extracts/europe/turkey/eastern_anatolia.osm.pbf) üretildi. Kaynak zamanı 17 Aralık 2026 02.21.48 UTC, MD5 özeti `862955732e929683e4f6352010b12626`. Koordinatlar WGS84 boylam ve enlem sırasındadır. © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

| Dosya | İçerik |
| --- | --- |
| [boundary.geojson](boundary.geojson) | [Bitlis ili](https://www.openstreetmap.org/relation/223441) tek bir GeoJSON Feature olarak verilir. |
| [districts.geojson](districts.geojson) | İlin `subarea` üyeleri olan yedi ilçenin idari sınırları. |
| [roads.geojson](roads.geojson) | 6.439 OSM yolunun il içinde kalan 6.449 kesimi. 293 köprü, 22 tünel ve 4 diğer örtülü kesim bulunur. |
| [locations.json](locations.json) | 7 ilçe merkezi, 356 köy, 79 mezra, 117 semt ve mahalle, 8 tekil kırsal yerleşim ve 9 hastane yerleşkesi. |

## Yöntem ve sınırlar

Yollarda `highway` sınıfı ve `osm` kaynak kimliği bulunur. Varsa ad, yol numarası, kaplama, tek yön ve geçit bilgileri korunur. İl sınırından çıkıp yeniden giren bir yolun kesimleri aynı kaynak kimliğini taşıyabilir. 902 `track` kesiminin araçla veya kışın geçilebilirliği bilinmiyor. Yapım aşamasındaki yollar, yaya yolları ve alanlar gösterilmez. Bu çizgiler yol açıklığı, tuzlama durumu veya yarışma ağındaki kenarları belirlemez.

Merkezler ilçe ilişkisindeki `admin_centre` veya `label` düğümleridir. Diğer yerleşimlerde OSM yer türü ve adı kullanılır. Adı boş olanlar ve yalnızca “mezra” veya “mahalle” yazanlar elenir. Aynı adı taşıyan farklı konumlar korunur. Hastaneler `amenity=hospital` veya `healthcare=hospital` etiketli yerleşkelerden alınır. Alan içindeki etiket noktası giriş kapısını, kapasiteyi veya hizmet durumunu göstermez. Sayılar OSM kapsamını yansıtır.

İl ve ilçe şekilleri OSM API’sindeki ilişkilerle karşılaştırıldı. İlçeler birbirleriyle alan paylaşmıyor. [Tatvan’daki küçük bir adacık](https://www.openstreetmap.org/way/1381249173) il sınırında kalıyor ve Tatvan ilişkisinde iç halka olarak ayrılıyor. Bu fark korundu. Her konumun kendi ilçesi içinde, tüm yolların geçerli ve il sınırları içinde olduğu denetlendi. [Önceki şehir kesitindeki](../city/streets.geojson) 899 yolun tamamı yaklaşık bir metre toleransla eşleşti.

## Yeniden üretim

İndirilen PBF dosyasının bulunduğu dizinde betiğin yolunu belirterek çalıştırın. Sonuçlar betikle aynı dizine yazılır. Güncel PBF değiştikçe sayılar da değişebilir.

```sh
uv run --no-project --with osmium==4.4.0 --with shapely==2.2.0 python /proje/shared/data/real/province/prepare_roads.py eastern_anatolia.osm.pbf
```

İlk tarama sınırları, ikinci tarama yol ve yer kayıtlarını çıkarır. Sabit ilçe sayısı ve sınır geometrisi için tarama maliyeti kaynak kayıt ve düğüm sayısıyla doğrusal artar. Sınırı geçen yolların kesişim maliyeti çizginin ve sınırın ayrıntısına bağlıdır.
