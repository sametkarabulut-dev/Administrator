# Aylık kar yağışlı gün sayısı

[Sonuçlar](snowfall-days.json) yedi [ilçe merkezi konumu](bitlis.json) için 2023–2025 dönemini kapsar. Her merkez için yerel gün toplamı **en az 0,1 cm yeni kar** olduğunda bir gün saydık. Bu eşik, çok küçük izleri elemek için proje tercihidir. [Uydu kar örtüsü](snow-monthly.md) ayrı bir göstergedir. Kar yerde kalırken yeni kar yağmayabilir.

## Kaynak ve sınırlar

[Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api) üzerinden ECMWF ERA5 yeniden analiz modelinin günlük `snowfall_sum` alanı kullanıldı. Birim santimetre, saat dilimi Europe/Istanbul (UTC+3). Open-Meteo arşivinde ERA5-Land kar yağışı alanı sunulmadığından doğrudan ERA5 seçildi. [Veri koşulları](https://open-meteo.com/en/terms) ve [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Hersbach ve diğerleri (2023), [ERA5 hourly data on single levels from 1940 to present](https://doi.org/10.24381/cds.adbb2d47), ECMWF, Copernicus Climate Change Service. Erişim 17 Aralık 2026. Günler eşik uygulanarak tarafımızca sayıldı ve üç yıl üzerinden ortalandı.

Model ızgarası 0,25° (yaklaşık 25 km). Merkezler için `cell_selection=land` ve varsayılan rakım uyarlaması kullanıldı. API’nin döndürdüğü model hücresi [boylam, enlem] sırasıyla `cell` alanında, rakım metre cinsinden `elevation` alanında yer alır. Bitlis, Güroymak ve Mutki aynı hücreyi paylaşır. Tahminler istasyon ölçümü, ilçe genelinin ortalaması veya yol durumu olarak yorumlanmamalıdır. Üç yıllık dönem iklim normali değildir.

## Hesap ve doğrulama

1. [Betik](../../build_snowfall_days.py) her yıl ve ayın günlerini takvimden alır. 29 Şubat 2024 dahildir.
2. Eksik tarih veya boş değer bulunan ay o yıl için geçersiz sayılır. O ayın kalan tam yılları kullanılır. Geçerli yıl yoksa sonuç `null` olur. 7.672 merkez-gün kaydının tamamı doluydu.
3. `yearly` her yılın ocaktan aralığa 12 tam gün sayısını, `means` bu sayıların bir ondalığa yuvarlanan ortalamasını saklar. Bitlis merkez için üç şubat ayındaki 9, 4 ve 11 günlük tahminler ortalama 8 gün verir. Süre maliyeti merkez ve gün sayısının çarpımıyla artar.

Yeniden üretmek için proje kökünden Python 3.11+ ve curl ile `python shared/build_snowfall_days.py` çalıştırın. JSON içindeki `source` alanı tam API isteğini içerir.
