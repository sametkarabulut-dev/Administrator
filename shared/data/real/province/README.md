# 3D Bitlis · Yedi ilçe

Harita, yolları ve bina izlerini üç boyutlu arazi üzerinde gösterir. [576 konum](locations.json) arasında ilçe merkezleri, köyler, mezralar ve hastaneler bulunur. Bu katmanlar Modül 1 verilerini değiştirmez. **Harita, yolların trafiğe açık olup olmadığını göstermez.**

| İlçe | Bina izi | Yol kesimi | Köy | Mezra |
| --- | ---: | ---: | ---: | ---: |
| Adilcevaz | 13.407 | 718 | 29 | 1 |
| Ahlat | 16.569 | 1.033 | 27 | 0 |
| Bitlis Merkez | 11.414 | 1.188 | 78 | 5 |
| Güroymak | 12.787 | 942 | 28 | 2 |
| Hizan | 7.736 | 576 | 75 | 36 |
| Mutki | 9.545 | 488 | 62 | 19 |
| Tatvan | 16.524 | 1.504 | 57 | 16 |
| **Toplam** | **87.982** | **6.449** | **356** | **79** |

Her yol kesimi çizginin orta noktasına, her bina izi içindeki bir noktaya göre tek ilçede sayıldı. Sayılar kaynaklarda bulunan kayıtları gösterir. Örneğin Ahlat’ta adı kayıtlı mezra bulunmadı. Bina yükseklikleri ve cepheler temsilidir.

## Katmanlar ve kaynaklar

- [Yollar, yer adları ve sınırlar](roads.md) için 17 Aralık 2026 tarihli OpenStreetMap kesiti kullanıldı. © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- [Bina katmanı](buildings.md) mevcut [8.904 şehir izini](../city/README.md) korur. 71 dosyadaki 79.078 ek iz OpenStreetMap ve [Microsoft](https://github.com/microsoft/GlobalMLBuildingFootprints) kaynaklıdır. [CDLA Permissive 2.0](../city/CDLA-Permissive-2.0.txt).
- [Arazi örtüsü, su ve ağaçlar](LAND.md) için [ESA WorldCover 2021](https://doi.org/10.5281/zenodo.7254221) ve OpenStreetMap kullanıldı. 686 renkli karonun sınıfları 2021’e aittir. 267 tekil ağaç konumu OSM’de kayıtlıdır. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Arazi yüksekliği

[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) verisine 17 Aralık 2026’da erişildi. [Yerel dizinde](../city/terrain/) 41,44–43,26° doğu ve 37,91–39,08° kuzey aralığını kapsayan 8–12. yakınlaştırma düzeylerinde 555 PNG bulunur. Merkez ve Rahva’nın 13. düzeydeki 42 karosu korundu.

Yeni 529 karoda [Terrarium](https://github.com/tilezen/joerd/blob/master/docs/formats.md#terrarium) biçiminin metre kesrini taşıyan mavi kanalı sıfırlandı. Bu işlemden kaynaklanan fark 1 metreden azdır. Kaynağın kendi ölçüm hatası bu sınıra dahil değildir.

[Mapzen kaynakları ve telif notları](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) küresel SRTM ve GMTED2010 için USGS’yi, ETOPO1 için NOAA’yı, Avrupa EU-DEM katmanları için Avrupa Birliği’nin finanse ettiği Copernicus programını belirtir.
