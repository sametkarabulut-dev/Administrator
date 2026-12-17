# Bitlis ilinde arazi, su ve ağaçlar

[İl sınırı](boundary.geojson) 41,48718–43,2009955° doğu ve 37,9692375–39,0240651° kuzey aralığındadır. [OpenStreetMap’teki Bitlis sınırı](https://www.openstreetmap.org/relation/223441) esas alındı. Bu katmanlar Modül 1 kayıtlarını etkilemez.

## Arazi örtüsü

[Zanaga ve diğerleri (2022), ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Kaynak ve kullanım](https://esa-worldcover.org/en/data-access)

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium

[prepare_land.py](prepare_land.py) dört kaynak karonun gerekli kısımlarını okur. Bunlar `N36E039`, `N36E042`, `N39E039` ve `N39E042`. Sınıfları yeni bir paletle Web Mercator düzlemine taşır. Her çıkış örneğinde piksel merkezinin düştüğü kaynak hücresine bakar.

- `land/{z}/{x}/{y}.png` dizininde 686 opak, 512 × 512 piksellik, 4 bit paletli XYZ karosu var. Görüntüleme sınırları `[41.45, 37.85, 43.30, 39.30]`. Kenar karoları kesilmediği için il dışında da veri görünür.
- 12. düzeyde Bitlis’te bir piksel yaklaşık 15 m’dir. Bu düzeyde en yakın kaynak değeri korunur. 10 ve 11. düzeylerde 3 × 3, 8 ve 9. düzeylerde 5 × 5 örnekte en sık sınıf kullanılır. Eşitlikte varsa merkez sınıfı tercih edilir.
- Ağaçlık alan için 12. düzeydeki PNG’nin doğrudan RGB değerini okuyun. Karışmış renklerden sınıf çıkarmayın. Bir ağaçlık piksel, belirli bir ağacın gövde konumunu vermez. Kar ve buz sınıfı da 2021 haritasına aittir.

| ESA kodu | Örtü | RGB |
| --- | --- | --- |
| 10 | Ağaçlık | 66, 118, 83 |
| 20 | Çalılık | 135, 152, 88 |
| 30 | Çayır | 182, 191, 125 |
| 40 | Tarla | 201, 204, 139 |
| 50 | Yapılaşmış alan | 215, 192, 167 |
| 60 | Çıplak veya seyrek bitkili arazi | 193, 174, 145 |
| 70 | Kar ve buz | 244, 247, 246 |
| 80 | Kalıcı su yüzeyi | 52, 150, 172 |
| 90 | Otsu sulak alan | 111, 165, 138 |
| 95 | Mangrov (bu bölgede görülmedi) | 81, 130, 94 |
| 100 | Yosun ve liken | 168, 169, 132 |

## Haritada kayıtlı ayrıntılar

© [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [OSM France Doğu Anadolu kesiti](https://download.openstreetmap.fr/extracts/europe/turkey/eastern_anatolia.osm.pbf) 17 Aralık 2026, 02:21 UTC. MD5 değeri `862955732e929683e4f6352010b12626`. Adresteki dosya zamanla değişir.

[trees.json](trees.json) içinde `[boylam, enlem]` sırasıyla 267 ayrı `natural=tree` noktası var. İlk 116 konum [şehirdeki noktalarla](../city/trees.json) aynıdır. Haritaya girilmemiş ağaçlar sayıya dahil olmaz.

[landmarks.geojson](landmarks.geojson) il sınırına kesilmiş 944 geometri içerir. `properties.osm` kaynak nesneyi gösterir. Sınır boyunca göl poligonunun kesildiği kenar gerçek kıyı olarak yorumlanmamalı.

| `properties.kind` | Kapsam |
| --- | --- |
| `river` | 536 dere, 90 nehir ve 14 hendek kesimi. `waterway` türü, `intermittent` mevsimsel akışı, `covered` üzeri örtülü kesimi belirtir. |
| `water` | Van, Nazik ve Nemrut gölleri dahil 75 su alanı |
| `wood` | 75 orman veya ağaçlık alan |
| `park` | 29 park, 8 bahçe ve 117 çim alanı. Alt tür `type` alanındadır. |

## Yeniden üretim

Aşağıdaki komutlar bu klasörden çalışır ve ilgili çıktıları yeniler. İkinci komuta indirdiğiniz PBF dosyasının yolunu verin. Arazi üretimi internet bağlantısı gerektirir.

```sh
uv run --with rasterio==1.5.2 --with numpy==2.5.5 --with pillow==13.0.0 prepare_land.py
uv run --with osmium==4.4.0 --with shapely==2.2.0 prepare_landmarks.py eastern_anatolia.osm.pbf
```

Yeniden üretimde 686 karo ve iki coğrafi dosya bayt düzeyinde karşılaştırıldı. En yakın düzeyde 12.100 pikselin sınıfı kaynak hücreyle eşleşti. Bitlis dışındaki [bir su yolunun](https://www.openstreetmap.org/way/1580240966) bir düğümü kesitte eksikti. Betik bu yolu atladı.
