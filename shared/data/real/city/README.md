# Bitlis merkez ve Rahva şehir modeli

Bu dizin ilk merkez ve Rahva kesitini belgeler. [İl görünümünde](../province/README.md) yedi ilçenin yolları, bina izleri ve arazi örtüsü birlikte kullanılır. Kar arşivinin alanı değişmedi.

17 Aralık 2026 tarihinde alınan yerel katmanlar. Çalışma sınırları boylam 42,01–42,23 ve enlem 38,31–38,54 aralığıdır. Sınırlar il sınırı veya kadastro parseli ifade etmez. Yarışma verisinin yol durumuna etkisi yoktur.

| Katman | İçerik ve kaynak |
| --- | --- |
| [buildings.geojson](buildings.geojson) | 1.580 [OpenStreetMap](https://www.openstreetmap.org/copyright) ve 7.324 [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) geometrisi. Her yapının kaynağı `properties.source` alanındadır. |
| [streets.geojson](streets.geojson) | 899 yol kesimi. © OpenStreetMap katkıcıları, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Overpass](https://overpass.openstreetmap.fr/api/interpreter) ile alınan araç yolları kutuya kırpıldı. Tatvan Devlet Hastanesi çevresindeki 11 otopark ve 2 acil servis yolu dahildir. |
| [places.json](places.json) | [OpenStreetMap kesitinden](https://api.openstreetmap.org/api/0.6/map.json?bbox=42.01,38.31,42.23,38.54) 91 yer. Tesisler, okullar, kamu binaları, kültür ve ulaşım noktaları, eczaneler ve akaryakıt istasyonları. |
| [trees.json](trees.json) | Aynı kesitteki 116 adet `natural=tree` noktasının boylam ve enlemi. Boy ve biçimler görselleştirme içindir. |
| [terrain](terrain/) | [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) · [Kaynak ve atıflar](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Terrarium biçiminde ilk 68 karoya [il için 529 karo](../province/README.md#arazi-yüksekliği) eklendi. |
| Uydu görüntüsü | [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) çevrimiçi görüntülenir. Esri, Vantor, Earthstar Geographics ve GIS User Community. Tekil görüntülerin çekim tarihleri bilinmiyor. |

Microsoft verisi için [12 Kasım 2026 dizinindeki](https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv) 122111211 ve 122111300 karoları kullanıldı. [CDLA Permissive 2.0](CDLA-Permissive-2.0.txt) metni pakettedir. Birleştirilmiş coğrafi veritabanı [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) altında paylaşılır. © OpenStreetMap katkıcıları ve Microsoft.

## Yöntem ve sınırlar

OpenStreetMap geometrilerine öncelik verildi. Microsoft poligonu ve mevcut bir poligon kesiştiğinde ortak alan küçük poligonun %10'unu aşıyorsa Microsoft kaydı dışarıda kaldı. İkinci kontrolde %25'i aşan çakışmalarda ilk kayıt korundu. Köprü ve 4 m² altındaki izler çizilmedi. Taban alanları yaklaşık değerlerdir.

Ölçülmüş bina yüksekliği bulunmuyor. 11 kaydın kat bilgisi vardır. [Model](../../../../frontend/src/cityLayer.ts) kat başına 3 m kullanır. Katı bilinmeyen apartmanlarda 15 m, endüstri yapılarında 7 m, çatı kayıtlarında 3 m kullanılır. Kalanlarda 50, 120 ve 240 m² eşikleri sırasıyla 3, 6, 9 ve 12 m görsel yükseklik verir. Pencereler, kaplama, çatı biçimi ve kar miktarı temsilidir.

Bina izleri farklı tarihlerde üretildiği için uyduyla kayma, eksik bina veya yıkılmış yapı görülebilir. Sayı konut sayısını ifade etmez. Ulaşım kararlarını veya güvenli geçişi bu modelden çıkarmayın.

## Yapılar ve yerleşkeler

`places.json` içinde `osm` kaynak kaydı, `point` etiket konumu, `outline` varsa yerleşke sınırı ve `buildings` ilgili yerel bina kimlikleridir. Nokta kayıtları en yakın binaya zorla bağlanmaz. Alan kayıtları için doğrudan aynı OSM kimliği ya da yerleşke içinde kalan bina izleri kullanılır. Genel eşleştirmede izin %70’inden fazlası alanın içinde kalmalı, taban en az 150 m² olmalıdır. Başka bir özel adı olan binalar ve bağımsız çatılar bu eşleştirmeye katılmaz.

- [Bitlis Devlet Hastanesi](https://bitlisdh.saglik.gov.tr/TR-8449/ulasim-ve-iletisim.html) için [OSM yerleşkesi](https://www.openstreetmap.org/way/363686453) içinde kalan en büyük iki iz, 55 ve 56, vurgulanır. Birimlerin blok dağılımı bilinmiyor.
- [Tatvan Devlet Hastanesi](https://tatvandh.saglik.gov.tr/TR-387341/iletisimulasim.html) için [yerleşke sınırındaki](https://www.openstreetmap.org/way/364634026) dört `building=hospital` izi ve [Bitlis Ağız ve Diş Sağlığı Merkezi](https://bitlisadsm.saglik.gov.tr/TR-115731/iletisim.html) için [tek bina izi](https://www.openstreetmap.org/way/363686457) kullanılır. İsimler kurum sayfalarındaki biçime getirildi. İşaretler acil giriş kapısı, çalışma saati veya kapasite bilgisi vermez.
- [BEÜ Rahva Yerleşkesi](https://www.openstreetmap.org/way/363301153) için 14 üniversite binası eşleştirildi. [Bitlis Kalesi](https://www.openstreetmap.org/way/344737956) yakın görünümde sur çizgisiyle gösterilir. Hastane cepheleri, surlar, yol genişlikleri ve şerit işaretleri temsilidir.

Adlara göre arama yer listesini bir kez tarar. Yakın görünümde bir tıklama, kameradan çıkan ışının modelde ilk değdiği üçgenin bina kimliğini verir. Tek sorgunun en kötü maliyeti görünen üçgen sayısıyla doğrusal artar. [Uydu kar örtüsü](../imagery/README.md) ayrı açılır. Yol çizgilerinin rengi yalnızca tıklanan pikselin sınıfını anlatır.
