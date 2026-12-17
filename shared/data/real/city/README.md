# Bitlis merkez ve Rahva şehir modeli

17 Aralık 2026 tarihinde alınan yerel katmanlar. Çalışma sınırları boylam 42,01–42,23 ve enlem 38,31–38,54 aralığıdır. Sınırlar il sınırı veya kadastro parseli ifade etmez. Yarışma verisinin yol durumuna etkisi yoktur.

| Katman | İçerik ve kaynak |
| --- | --- |
| [buildings.geojson](buildings.geojson) | 1.580 [OpenStreetMap](https://www.openstreetmap.org/copyright) ve 7.324 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) geometrisi. Her yapının kaynağı `properties.source` alanındadır. |
| [streets.geojson](streets.geojson) | 886 yol kesimi. © OpenStreetMap katkıcıları, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Overpass](https://overpass.openstreetmap.fr/api/interpreter) ile alınan araç yolları kutuya kırpıldı. Servis girişleri ve patikalar hariçtir. |
| [terrain](terrain/) | [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [Kaynak ve atıflar](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Terrarium biçiminde 9–13 yakınlaştırma seviyelerinde 68 yükseklik karosu. |
| Uydu görüntüsü | [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) çevrimiçi görüntülenir. Esri, Vantor, Earthstar Geographics ve GIS User Community. Tekil görüntülerin çekim tarihleri bilinmiyor. |

Microsoft verisi için [12 Kasım 2026 dizinindeki](https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv) 122111211 ve 122111300 karoları kullanıldı. [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt) metni pakettedir. Birleştirilmiş coğrafi veritabanı [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) altında paylaşılır. © OpenStreetMap katkıcıları ve Microsoft.

## Yöntem ve sınırlar

OpenStreetMap geometrilerine öncelik verildi. Microsoft poligonu ve mevcut bir poligon kesiştiğinde ortak alan küçük poligonun %10'unu aşıyorsa Microsoft kaydı dışarıda kaldı. İkinci kontrolde %25'i aşan çakışmalarda ilk kayıt korundu. Köprü ve 4 m² altındaki izler çizilmedi. Taban alanları yaklaşık değerlerdir.

Ölçülmüş bina yüksekliği bulunmuyor. 12 kaydın kat bilgisi vardır. [Model](../../../../frontend/src/cityLayer.ts) kat başına 3 m kullanır. Katı bilinmeyen apartmanlarda 15 m, endüstri yapılarında 7 m, çatı kayıtlarında 3 m kullanılır. Kalanlarda 50, 120 ve 240 m² eşikleri sırasıyla 3, 6, 9 ve 12 m görsel yükseklik verir. Pencereler, kaplama, çatı biçimi ve kar miktarı temsilidir.

Bina izleri farklı tarihlerde üretildiği için uyduyla kayma, eksik bina veya yıkılmış yapı görülebilir. Sayı konut sayısını ifade etmez. Ulaşım kararlarını veya güvenli geçişi bu modelden çıkarmayın.
