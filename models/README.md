# Altı saatlik iki ayrı deney

## Kar yağışı

Yedi ilçe merkezinin 2023–2025 arasında 184.128 saatlik [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api) kaydını kullandık. [ECMWF ERA5](https://doi.org/10.24381/cds.adbb2d47) yeniden analizinden türetilmiştir. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Yaklaşık 25 km çözünürlükte bazı merkezler aynı hücreyi paylaşır. Aynı fırtınaya ait örnekler bağımsız sayılmaz.

Türkiye saatiyle 00, 06, 12 ve 18'de önceki altı saatin yeni kar toplamını ve basınç değişimini, o saatin sıcaklık, rüzgâr ve nem değerlerini alıyoruz. İzleyen altı saatte en az 1 cm yeni kar oluşmasını deney eşiği seçtik. Bu bir yol kapatma kriteri değildir. 2025'e ulaşan hedefler eğitimden çıkarılır. Arşiv sonunda altı saat kalmadığında tahmin yapılmaz.

2023–2024 dönemindeki 20.454 örnekle standartlaştırma ve lojistik regresyon eğitildi. 2025 testinde 10.213 örneğin 78'i eşiğe ulaştı. Olasılığın sonuçtan karesel farkının ortalaması (Brier) 0,00590, eğitimdeki olay sıklığını her örneğe veren sabit tahminde 0,00759. Ortalama kesinlik (AP) 0,463. Bu geriye dönük tek yıllık deney canlı performans garantisi vermez.

[Arşiv](../shared/data/real/snow-model.json) her satırda önce beş girdiyi, en sonda gerçekleşen ERA5 toplamını taşır. Tarayıcı yalnız girdileri eğitim ortalaması ve standart sapmasıyla ölçekler, katsayılarla çarpar, sabiti ekleyip sigmoid alır. Tek tahminin işlem sayısı girdi sayısıyla doğrusal artar. API ve SQLite değişmez.

Proje kökünde PowerShell ile tekrar üretmek için aşağıdaki komutları kullanın. Normal çalıştırmada eğitim gerekmez.

```powershell
$url = uv run --no-project --python 3.13 python -c "from models.train import SOURCE; print(SOURCE)"
curl.exe -fsSL "$url" -o "$env:TEMP/era5.json"
uv run --no-project --python 3.13 --with scikit-learn==1.10.0 python models/train.py snow "$env:TEMP/era5.json"
```

## Yol kapanışı

Bu deney için doğrulanmış yol geçmişi eksik. Her satır başlangıçta açık veya riskli tek bir kesimin tek bir zamandaki gözlemini temsil eder. Gerçek yol kimliklerini kullanın. Yarışma durumlarını, eksik ihbarı veya uydu kar örtüsünü saha etiketi saymayın.

```csv
time_tr,road_id,source,initial,snow6_cm,temperature_c,wind_kmh,humidity_pct,pressure_change6_hpa,altitude_m,grade_pct,unpaved,snow_closed_next6h
```

- time_tr yerel YYYY-MM-DDTHH:MM biçiminde, source doğrulanabilir kayıt referansı, initial acik veya riskli olmalı.
- Hava girdileri yukarıdaki sırada cm, °C, km/sa, yüzde ve hPa cinsindendir. Kesim rakımı metre, mutlak eğimi yüzde, kaplamasızsa unpaved 1, kaplamalıysa 0.
- Son sütun izleyen altı saatte kar nedeniyle kapanış doğrulanmışsa 1, geçişin sürdüğü doğrulanmışsa 0. Belirsiz kayıtları dışarıda tutun. Kaynağın doğruluğu elle denetlenmelidir.
- Kesim ve zaman birlikte tekil olmalı. Eğitim ve test dönemlerinde iki sınıf da bulunmalı. Tahmin dosyasında son sütunu boş bırakın ve test pencerelerinin bitiminden sonraki ölçümleri kullanın.

```powershell
uv run --no-project --python 3.13 --with scikit-learn==1.10.0 python models/train.py closure gecmis.csv --cutoff 2025-01-01 --predict yeni.csv
```

Çıktı test ölçümlerini ve deneysel puana göre azalan yol listesini içerir. Bu puanlar sahada doğrulanmadan operasyon kararı için kullanılmamalıdır.
