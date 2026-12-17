# Bitlis çevresinde aylık kar örtüsü

[Veri](snow-monthly.json) 2023, 2024 ve 2025 yıllarının aynı ayındaki **ortalama karla kaplı alan yüzdesini** gösterir. Yaklaşık 4,4 × 5,6 km boyutundaki bir hücrede şubat değeri %84 ise üç şubat ayı için ortalama örtü %84'tür. Bu oran kar kalınlığını, kar yağışlı gün sayısını veya yolun kapanma olasılığını vermez. Üç yıllık dönem iklim normali sayılmaz.

## Kaynak

- Hall, D. K. ve Riggs, G. A. (2021). [MODIS/Terra Snow Cover Monthly L3 Global 0.05Deg CMG, MOD10CM V061](https://doi.org/10.5067/MODIS/MOD10CM.061). NASA National Snow and Ice Data Center DAAC. [Ürün kılavuzu](https://nsidc.org/sites/default/files/mod10cm-v061-userguide_0.pdf). Kullanılan alan 41,50–43,20° doğu, 37,90–39,25° kuzey. Erişim 17 Aralık 2026.
- [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/access-basics/) tarafından sunulan [aylık Terra katmanı](https://data.nasa.gov/dataset/modis-terra-snow-cover-monthly-l3-global-0-05deg-cmg-v061). [WMTS katman listesi](https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/WMTSCapabilities.xml), [renk tablosu](https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_NDSI_Snow_Cover.xml) ve [Şubat 2025 örnek karosu](https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Terra_L3_Snow_Cover_Monthly_Average_Pct/default/2025-02-01/2km/5/5/24.png).

## Hesap

1. GIBS zaman listesinde Ekim 2022 eksik olduğu için sonraki üç tam takvim yılı seçildi. Her ayın ilk gününü belirten tarih, o ayın tamamının ürününü seçer.
2. GIBS'in paletli PNG görselleştirmesi kullanılır. Her 0,05° hücrenin merkezindeki pikselin RGBA rengi, NASA tablosunda birebir aranır. Bu işlem özgün HDF dosyalarının kalite bandını içermez. Görsel karonun daha sık piksel aralığı yeni mekânsal ayrıntı sağlamaz.
3. Saydam yeşil gerçek sıfırdır. Diğer maskeler hesaba katılmaz. İncelenen 33.048 örnekte 3.420 su, 22 bulut ve 21 kararsız sınıfı vardır. Bilinmeyen renk çıkarsa betik durur. Kıyı ve dağ hücreleri farklı yüzeyleri bir arada içerebilir.
4. Her ay ve hücre için geçerli yıllar eşit ağırlıkla ortalanır, sonuç bir ondalığa yuvarlanır. `counts` geçerli yıl sayısıdır. Bu sayı sıfırsa `values` girdisi `null` olur. Geçerli günlük gözlem sayısı bilinmez.

## Izgara ve kontrol

İlk satır kuzeyde, ilk sütun batıdadır. `months[0]` ocaktır. 27 satır ve 34 sütun için dizin `satır × 34 + sütun` şeklinde bulunur. Her [ilçe merkezi](bitlis.json) yalnızca içinde bulunduğu hücreyi temsil eder. Yollar görsel referanstır. Yarışmadaki yollar, riskler veya kayıtlar değiştirilmez.

Örnek olarak Bitlis merkez, 590 numaralı hücrede yer alır. Bu hücrede üç yılın şubat ortalaması %84, temmuz ortalaması %0'dır. Tüm 11.016 hücre-ay çiftinin 9.843'ü üç, 26'sı iki, 4'ü tek yıllık veriye sahiptir. 1.143 çiftte değer yoktur.

Proje kökünden `uv run shared/build_snow_monthly.py` komutu çıktıyı yeniden üretir. İnternet ve curl gerekir. Yerel doğrulama için komutun sonuna `legend.xml` ve `YYYY-AA.png` biçiminde 36 karonun bulunduğu klasörün yolunu ekleyin. Süre maliyeti yıl, ay ve hücre sayılarının çarpımıyla artar. Karo sayısı 36'dır.
