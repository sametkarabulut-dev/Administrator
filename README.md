# Kış Kalkanı · Bitlis

Bir köyden en yakın hastaneye hangi araçla, hangi saatte ve hangi yollardan ulaşılabilir? Kış Kalkanı, 15 Ocak 2027 yarışma senaryosundaki **23 yerleşim, 30 çift yönlü yol ve 168 hava kaydını** kullanır. Gerçek coğrafya katmanları görsel bağlam sağlar. Sistem canlı yol veya ambulans sevk bilgisi sunmaz.

[3D Bitlis](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/) · [Yollar](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul1) · [Risk ve rota](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul2) · [Karar ajanı](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul3) · [İsterler tablosu](#isterler-ve-doğrulama-tablosu)

## İlk çalıştırma

Proje kökünde `docker compose up` çalıştırın. İlk kurulumda harici model anahtarı gerekmez. [Uygulamayı açın](http://127.0.0.1:8010/#modul3). Başlangıç verisinde aşağıdaki üç örnek farklı kararları gösterir.

| Ajan sorusu | Beklenen sonuç | Neyi sınar? |
| --- | --- | --- |
| Taşlıyamaç’tan saat 10.00’da ambulans hangi hastaneye gider? | Mutki · Y18 → Y17 · 17 birim | İki yolun doğru sırada kullanılması |
| Süphanaltı’ndan gece yarısı binek araçla hastaneye ulaşabilir miyim? | ULAŞILAMAZ · maliyet `null` | Standart araç riskli yoldan geçemez |
| Gece yarısı Süphanaltı için ambulans maliyeti 20 mi? | Adilcevaz · Y27 · 22,5 birim | 4×4 risk cezası ve yanıltıcı maliyetin reddi |

**İki çalıştırma biçimi var.** Compose sürümünde FastAPI ve Node.js servisleri çalışır, değişiklikler SQLite'a yazılır. Yukarıdaki canlı bağlantılar statik demoyu açar. Demo tarayıcıdaki yerel çözümleyiciyi ve çekirdekten üretilen saatlik risk verilerini kullanır. Manuel değişiklikler o tarayıcıya özeldir. Servis kimliği, loglar ve hava kesintisi Compose sürümünde incelenebilir.

```mermaid
flowchart LR
  UI[Arayüz] -->|REST| Core[FastAPI çekirdek]
  Core -->|/sor| Agent[Node.js ajan]
  Agent -->|/internal/plan + servis anahtarı| Core
  Core --> DB[(SQLite)]
  Core --> Weather[Hava kaynağı ve son geçerli kopya]
  Agent -. isteğe bağlı .-> Model[DeepSeek]
```

Ajan çıkış yeri, saat ve aracı belirler. Çekirdek, aynı işlemde okunan yol kayıtlarıyla riskleri hesaplar ve geçilebilir yolları seçer. Dijkstra ilk kesinleşen hastanede durur. Aracın geçemediği bir yol gerekçede görünebilir. Bu yollar `engeller` alanındadır ve `rota` dizisine girmez.

[Mimari atlası](Mimari/mimari-atlasi.html) SQLite tablolarını, backend ve frontend dosyalarını, Modül 2 risk kurallarını ve rota örneklerini gösterir. Dosyayı indirip tarayıcıda açın. 18 Aralık 2026 tarihli bu çevrimdışı kopya, `8579130` sürümünü ve örnek kayıtları içerir. Canlı veritabanına bağlanmaz.

Aşağıdaki ekran bağlantıları Docker içindir. Yerel geliştirme sunucusunda aynı yollar 8000 portunda açılır.

| Ekran | Veri ve kullanım |
| --- | --- |
| [Modül 3](http://127.0.0.1:8010/#modul3) | Türkçe soru, rota gerekçesi ve JSON yanıtı |
| [Modül 2](http://127.0.0.1:8010/#modul2) | Saatlik risk hesabı ve en yakın hastane rotası |
| [Modül 1](http://127.0.0.1:8010/#modul1) | Jürinin sağladığı JSON dosyaları, SQLite kayıtları, durum geçmişi ve geçici kar senaryosu |
| [3D Bitlis](http://127.0.0.1:8010/#sehir) | Yedi ilçede arazi, yollar, binalar, hastaneler ve ormanlar |
| [Kar arşivi → Yol görüntüsü](http://127.0.0.1:8010/#uydu) | İki Sentinel-2B çekiminde aynı konum ve yol çevresindeki kar |
| [Kar arşivi → Aylara göre](http://127.0.0.1:8010/#aylar) | 2023–2025 kar örtüsü, kar yağışlı gün tahmini ve ayrı saha haberleri |
| [İlçe ağı](http://127.0.0.1:8010/#ilce) | Yedi örnek güzergâhta kapanma denemesi |

**Uydu gözlemi yolun trafiğe kapandığını kanıtlamaz.** Gerçek coğrafya katmanları Modül 1 kayıtlarını değiştirmez.

## Modül 3 · Karar ajanı

Docker Desktop veya Docker Engine ve Compose açıkken proje kökünde çalıştırın.

```sh
docker compose up
```

[Ajanı açın](http://127.0.0.1:8010/#modul3). **Ambulans** örneğinde Taşlıyamaç saat 10.00 için başlangıç verisiyle Mutki, Y18 → Y17 ve 17 birim maliyet çıkar. **Gece** örneği erişim kesildiğinde hangi yolların geçilemediğini gösterir. **JSON yanıtını göster** ile ham yanıtı inceleyin. Kod değiştiyse `docker compose up --build` kullanın.

| Servis | Kontrol | Görevi |
| --- | --- | --- |
| FastAPI çekirdek | [8010/health](http://127.0.0.1:8010/health) | SQLite, hava, risk, Dijkstra, arayüz |
| Node.js ajan | [8011/health](http://127.0.0.1:8011/health) | Türkçe soru çözümleme, araç çağrısı ve açıklama |

Doğrudan ajanı denemek için Bash örneği

```sh
curl http://127.0.0.1:8011/sor -H "Content-Type: application/json" -d '{"soru":"Saat 10:00 Taşlıyamaç için ambulans hangi hastaneye gider?"}'
docker compose logs agent
python tools/check_agent.py --all
```

Windows PowerShell örneği

```powershell
Invoke-RestMethod http://127.0.0.1:8011/sor -Method Post -ContentType application/json -Body '{"soru":"K06 saat 10 ambulans hangi hastaneye gider?"}'
```

- Proje kökündeki `.env.example` şablonunu yeni kurulumda `.env` adıyla kopyalayın. `DEEPSEEK_API_KEY` alanına isteğe bağlı [DeepSeek](agent/deepseek.mjs) anahtarını, `SERVICE_KEY` alanına ayrı bir rastgele servis anahtarını yazın. Eski kurulumlarda `~/.kis-kalkani/deepseek.env` içindeki anahtarı buraya taşıyın. `.env` dosyasını paylaşmayın. Anahtarlar değişince `baslat.cmd` veya `docker compose up --build` ile yeniden başlatın.
- Arayüz varsayılan olarak [yerel çözümleyiciyi](frontend/src/decision.ts) kullanır. Sunucuda **Soruyu DeepSeek ile de kontrol et** seçilirse ve anahtar tanımlıysa soru ile yarışma yer adları modele gider. Doğrudan API çağrısında çevrimdışı kalmak için `yerel: true` gönderin.
- Eksik veya çelişkili sorularda ajan açıklama ister. Model yalnız yer kodu, tam saat ve aracı doğrular. Model yanıtı uyuşmazsa veya çağrı başarısızsa yerel çözüm geçerlidir. Yanıtın `model` alanı kullanılan yöntemi gösterir. Rota, maliyet ve puanlar çekirdekten gelir.
- **Rotayı izle** 3D Bitlis üzerinde güzergâhı takip eder. **Hastaneye yaklaş** varışın çevresini gösterir. Mavi açık, turuncu riskli, kırmızı kapalıdır. Yarışmanın kurgusal bağlantıları için [görselleştirme betiği](tools/city_routes.mjs) tek yönleri koruyarak OSM ağında temsili yol bulur. Yakın yol noktasına geçişler ve eşleşmeyen Y16 noktalıdır. Harita gerçek navigasyon için kullanılamaz. Maliyet ve durumlar yarışma verisinden gelir.
- Tarayıcı `POST /api/ajan` ile sorar. [Ajan](agent/server.mjs) çekirdeğin `GET /internal/plan` aracını `X-Service-Key` ile çağırır. `SERVICE_KEY` boşsa başlatıcı rastgele anahtar üretir. Docker'da bu durumda ajan geçici anahtarı salt okunur ortak birimden okur. Anahtarsız veya yanlış anahtarlı araç çağrısı 401 döner. İstek kimliğiyle her adım loglanır.
- [Motor](backend/risk.py) yol durumlarını ve en düşük maliyeti hesaplar. Ajan sayıları değiştirmeden kullanır. Ulaşım yoksa çıkıştan erişilen bölgenin sınırındaki geçilemeyen yolları açıklar. Mevcut 23 düğümlü graf için bu açıklama en kötü O(V × E) sürer.
- [Hava katmanı](backend/weather.py) 15 Ocak 2027 için 168 kaydı doğrular. Dosya kayıp veya bozuksa aynı saat için son sağlam veri kullanılır. Hem cevap hem `hava_verisi` alanı bunu belirtir. Hiç geçerli veri yoksa 503 döner. Compose içinde önbellek ve SQLite `records` biriminde kalır. `güncel` senaryo dosyasının okunabildiği anlamına gelir.
- Kesinti deneyi için yalnızca test konteynerinde `docker compose exec core mv shared/data/competition/hava.json /tmp/hava.json` çalıştırıp aynı soruyu sorun. Ardından `docker compose exec core mv /tmp/hava.json shared/data/competition/hava.json` ile geri yükleyin. Bilgisayardaki JSON değişmez.
- [Canlı demo](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul3) yerel çözümleyiciyi ve tarayıcıdaki senaryo motorunu kullanır. Uyarının altındaki **DeepSeek’e bağlan** düğmesi DeepSeek’in web sohbetini yeni sekmede açar.
- [Yerel uygulamada](http://127.0.0.1:8010/#modul3) aynı düğme son soruyu gönderir ve panel içinde sohbet başlatır. `POST /api/sohbet` son beş mesajı ajan üzerinden DeepSeek’e iletir. Anahtar yalnızca sunucudadır. Sohbet, risk ve rota sonuçlarını değiştiremez.

## Modül 2 · Risk ve en yakın hastane

[Canlı jüri demosu](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul2) · [Yerel uygulama](http://127.0.0.1:8000/#modul2)

15 Ocak 2027 için başlangıç yerleşimi, araç ve saat seçin. Haritadaki sarı halka başlangıcı, mavi hat seçilen rotayı gösterir. Her yolun ayrıntısında hava bölgesi, beş etkenin puanı, kayıt ve hesaplanan durum görülür. Ulaşım yoksa maliyet boş kalır. Jüri demosu tarayıcıda çalışır ve manuel kayıtları yalnız o tarayıcıda tutar. Paylaşılan SQLite ve REST API için aşağıdaki yerel kurulumu kullanın.

- [Hava](http://127.0.0.1:8000/api/hava?ilce=Hizan&saat=05) için ilçe adı ve 00–23 arasında saat girin. 05 ve 05:00 aynı kayıttır.
- [Risk](http://127.0.0.1:8000/api/risk?saat=07) tüm yolları döndürür. Asfalt, stabilize ve toprak 0/1/2 puandır. Kar 10/30/50 cm, rüzgâr 40/60 km/sa eşiklerinde birer puan eklenir. Rakım ≥1800 m ve sıcaklık ≤−10 °C ayrı ayrı birer puandır. 0–2 açık, 3–4 riskli, 5 ve üzeri kapalıdır. Manuel durum yalnız kısıtlamayı artırabilir.
- [Rota](http://127.0.0.1:8000/api/rota?kaynak=K06&arac=4x4&saat=07) için araç `standart` veya `4x4` olmalıdır. Standart yalnız açık yollardan geçer. 4x4 riskli yolda uzunluğun 1,5 katı maliyet öder. İki yönde Dijkstra ilk kesinleşen hastanede durur. V yerleşim, E yol için risk O(E), rota O((V+E) log V) zaman, O(V+E) bellek kullanır.
- S1 ayrı bir görevdir. Varsayılan sorgu yalnız otomatik içe aktarılan S1 duyurusunu geri alarak hesaplar. Diğer manuel kayıtlar korunur. `&s1=true` ile yedi kapanışı ekleyin. Sorgular veritabanını değiştirmez.
- 07:00 örneklerinde K06 için 4x4 ile Y18 ve Y17 üzerinden MUT maliyeti 17, K09 için standart araçla Y21 üzerinden TAT maliyeti 9. [Yedi referans test](shared/data/competition/ornek_testler.json) temiz başlangıç verileriyle çalışır.

Her özellik dalı PR ile `dev` dalına, doğrulanan sürüm PR ile `main` dalına birleşir. GitHub Actions her push ve PR için Python ve arayüz testlerini, ardından üretim derlemesini çalıştırır.

## Modül 1'i deneyin

**Modül 1 → Kayıtlar** ekranı, [yarışma dosyalarındaki](shared/data/competition/) 7 hastaneli merkez, 16 köy ve 30 çift yönlü yol ile açılır. Köyler, yollar ve sayılar kurgusaldır. Çizgiler uç noktaları birleştirir. Harita renkleri menüsünde yeşil açık, turuncu riskli, kırmızı kesikli çizgi kapalı yolu gösterir.

1. **Yerleşimler** sekmesinde Hizan’ı seçin. Rakım veya nüfusu iki yönde sıralayın. Nüfusu verilmeyen merkezler iki yönde de sonda kalır. Çatakbaşı’na tıklayın. Y09, Y10 ve Y12 iki yönlü komşuluk örneğidir.
2. **Yollar** sekmesinde durum, tip ve hava bölgesini birlikte filtreleyin. Başlangıçta kapalı, toprak ve Merkez seçimi Y12’yi verir.
3. Yol satırını veya haritadaki bağlantıyı seçin. Yeni durumu, işlemi yapanı ve gerekçeyi girip kaydedin. **Geçmiş** eski ve yeni durumu, adı, gerekçeyi ve zamanı gösterir. Aynı durumu tekrar kaydetmek geçmişi çoğaltmaz.
4. Kalıcı kayıtları değiştirmeden **Yoğun** senaryosunu deneyin. İlk verilerde Y22 ve Y24 birlikte kapanınca Kartalkaya’daki 85 kişi hastane erişimini kaybeder. Kayıtlar’a dönerek denemeyi bitirin.

## Hangi yol kapanırsa ne olur?

[Modül 1](http://127.0.0.1:8000/#modul1) içinde **Hangi yol kapanırsa ne olur?** düğmesine basın. **Kapanırsa** açık ve riskli yolları tek tek kapatır. **Açılırsa** kapalı yolları tek tek açar. Her deneme seçili düzeyden başlar ve kayda yazılmaz. **Önce** ve **Sonra** arasında geçiş yapın. Sarı halka etkilenen köyleri, mavi hat bu köylerin hastane rotalarını gösterir.

[Etki modeli](frontend/src/impact.ts) yedi hastaneden aynı anda Dijkstra çalıştırır. Ölçüt kilometredir. Riskli yol geçilebilir, kapalı yol kullanılamaz. Sıralama önce erişimi değişen nüfusu, ardından mesafesi değişen ve eşit mesafede başka rotaya geçen nüfusu kullanır. Bir köy bir kez sayılır. Aynı köye farklı yollar yardım edebildiği için satırların nüfuslarını toplamayın. Model kapanış olasılığını veya ambulans süresini tahmin etmez.

S1 uygulanmış ve başka değişiklik yapılmamışsa Y17 kapanınca 840 kişi daha izole olur. Y28 kapanınca Ovacık için 25 km, Bozdağ için 7 km ek yol gerekir. Y08 tek başına açılırsa 795 kişi yeniden erişim kazanır.

23 düğüm için en yakın düğüm doğrusal taramayla seçilir. V düğüm ve E yol için bir tarama O(V² + E), rota dizilerini kopyalama en kötü O(E × V) ek zaman alır. Başlangıç ve her yol için toplam E + 1 tarama yapılır. Bağımsız Bellman-Ford kontrolü için `node --test frontend/tests/impact.test.mjs` çalıştırın.

## S5 · Kirli veri

[Deneme aktarımı](backend/s5.py) iki JSON dosyasını birlikte doğrular. Her sorun için kayıt kimliğini ve gerekçeyi yazar. Hatalı paketi reddeder. Temiz paketi uygulamanın SQLite içe aktarma koduyla bellekte sınar. Canlı veritabanı değişmez.

```powershell
uv run --project backend --locked python -m backend.s5 "$HOME/Desktop/S5_yerlesimler_v2.json" "$HOME/Desktop/S5_yollar_v2.json"
```

Verilen v2 dosyalarında 12 yeni sorun ve özgün veride de bulunan bir tutarsızlık saptandı. Y11’in en yüksek rakımı 1950 m, K04 ucunun rakımı 2050 m. Yarışmanın özgün verileri korunur.

## S4 · Valilik kararı

[Bozdağ 05.00 örneğini açın](http://127.0.0.1:8010/#modul2/s4) ve saati 06.00 yaparak gece puanının kalkmasını izleyin.
S4 seçildiğinde [risk.py](backend/risk.py), [night.py](backend/night.py) içindeki `night_points` fonksiyonunu çağırır. Gece puanı 1800 m ve üzerindeki yollarda 22.00 dahil, 06.00 hariç +1 olur. Toprak yolda sıcaklık 0 °C üstündeyse bir puan daha eklenir.
`/api/risk`, `/api/rota` ve `/api/modul2` için `&s4=true` kullanın. Ajan sorusunda **S4** veya **Valilik kararı** yazıldığında aynı kurallar devreye girer. Varsayılan sorgular Modül 2 kurallarını korur.

## S6 · Son çağrı

[Sarıçiçek örneğini açın](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#modul2/s6). Saat seçicisinde 05.00, 06.00 ve 07.00'yi deneyin. Ajan için örnek soru “S4 geçerli. Sarıçiçek’ten saat 07.00’de ambulans hangi hastaneye gider?”

| Saat | İlk verilerle sonuç | Gerekçe |
| --- | --- | --- |
| 05.00 | ULAŞILAMAZ | Gece puanıyla Y19 (6) ve Y20 (5) kapanır. |
| 06.00 | Mutki · Y20 · 33 | Gece puanı kalkar. Y19 (5) kapalı kalır. Riskli Y20 (4) için 22 × 1,5 = 33. |
| 07.00 | Mutki · Y19 → Y18 → Y17 · 29 | −9 °C’de buzlanma puanı kalkar. Riskli Y19 ve açık Y18, Y17 üzerinden 8 × 1,5 + 10 + 7 = 29. Y20 hâlâ 33 birimdir. |

## S1 · Fırtına uyarısı 2027/03

`uv run --project backend --locked python -m backend.s1` özgün yarışma dosyaları ile [kapatma listesini](shared/data/competition/S1_kapatma_listesi.json) okur. Y12 zaten kapalıdır. Yedi hastaneden başlayan BFS açık ve riskli yolları iki yönde tarar. Ulaşılamayan köyler K03 Çatakbaşı (180), K04 Yaylakonak (95), K05 Dereboyu (520) ve K08 Sarıçiçek (120). **Toplam 915 kişi.** Hava verisi kullanılmaz. Zaman ve bellek maliyeti O(V + E).

Duyurudaki yedi kapanışı Modül 1’e ve geçmişe yazmak için `uv run --project backend --locked python -m backend.s1 --apply` çalıştırın. Diğer manuel kayıtlar korunur. Tekrar çalıştırmak aynı durum için geçmiş kaydını çoğaltmaz.

### Hızlı kontrol

`uv run --project backend --locked python -m backend.hizli shared/data/competition/S1_kapatma_listesi.json` köyleri, toplamı ve toplama işlemini gösterir. Dosya yerine `--kapat Y22 Y24` veya yalnızca başlangıç verisi için `--temel` kullanılabilir. Kalıcı kayıtlara dokunulmaz. İkinci kontrol, geçilebilir yolların bağladığı kümeleri birleştirir. Bu basit denetim 23 düğümlü örnekte en kötü O(V × E) zaman ve O(V + E) bellek kullanır.

## Çalıştırma

Node.js 24 veya 26, npm ve [uv](https://docs.astral.sh/uv/getting-started/installation/) gerekir. İlk kurulum için internete bağlanın. Windows’ta proje kökünde `.\baslat.cmd` çalıştırın. [Uygulamayı açın](http://127.0.0.1:8000). Durdurmak için Ctrl+C kullanın.

Diğer sistemlerde veya adımları tek tek denemek için proje kökünde çalıştırın.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
uv run --project backend --locked python -m backend.run
```

İlk veri isteğinde [store.py](backend/store.py) iki JSON dosyasını tek işlemde `backend/competition.sqlite3` içine aktarır. Sonraki açılışlarda aynı veritabanını kullanır. Yeniden başlatmak geçmişi silmez. Bu dosya yereldir. İki ayrı bilgisayar aynı değişiklikleri görmek istiyorsa aynı API sunucusunu kullanmalıdır.

## SQLite şeması

İlk veri isteğinde [v2](backend/schema_v2.py) ve [v3](backend/schema_v3.py) geçişleri gerektiğinde sırayla, tek işlemde çalışır. İlk sürümün `settlements` ve `roads` tabloları artık uyumluluk için SQL görünümleridir.

v3, elle kaydedilen kapanışlarla S1 aktarımını ayırır. Eski kayıtlarda kaynak bilgisi yoktur. Geçiş sırasında yalnızca listedeki yollarda AKOM adı ve duyuru metniyle birebir eşleşen açık veya riskli durumdan kapalıya geçişler S1 sayılır. Yeni manuel işlemlerde aynı metni yazmak bu ayrımı değiştirmez. `history_by_road` indeksi, rota hesabında her yolun son kaydını bulmak için kullanılır.

| Tablo | İçerik |
| --- | --- |
| `yerlesimler` | 23 ortak kimlik, ad, rakım ve koordinatlar |
| `sehirler` | 7 ilçe merkezinin yerleşim kimliği ve ilçe adı |
| `koyler` | 16 köyün yerleşim kimliği, bağlı olduğu merkez ve nüfus |
| `hastaneler` | Hastane bulunan 7 merkezin kimliği. Kaynakta ayrı hastane adı veya koordinatı yoktur. |
| `yollar` | 30 çift yönlü bağlantı, uzunluk, tip, en yüksek rakım, hava bölgesi ve manuel durum |
| `history` | Yol, eski ve yeni durum, işlemi yapan, gerekçe, UTC zamanı ve kayıt kaynağı (`manual` / `s1`) |

[roads.py](backend/roads.py) manuel değişikliği [imla.py](backend/imla.py) ile doğrular. Yalnızca `acik`, `riskli` ve `kapali` kabul edilir. [risk.py](backend/risk.py) saatlik puanı hesaplar. [road.py](backend/road.py) bu puanı ve manuel durumu birlikte değerlendirir. Hesaplanan sonuç manuel kaydı değiştirmez.

## API ve hesaplama

| İstek | Sonuç |
| --- | --- |
| `GET /api/operations` | Yerleşimler, yollar ve en yeni değişiklikten başlayan geçmiş |
| `GET /api/settlements/K03` | Çatakbaşı, bağlı yollar ve komşular |
| `GET /api/roads/Y12` | Yol bilgisi. Bulunmayan yol 404 döndürür. |
| `PATCH /api/roads/Y12` | Örnek gövde `{"status":"acik","actor":"Ekip","reason":"Küreme tamamlandı"}`. Geçersiz durum 400 döndürür. |
| `GET /api/snow?level=2` | Yoğun kar varsayımı, kapanan bağlantılar ve hastane erişimi |

**Kar senaryosu** ek bir denemedir. Modül 1'in kayıtlı yol durumlarından bağımsızdır. [snow.py](backend/snow.py) hafif kar, yoğun kar ve tipi için 1, 2 ve 3 puan kullanır. Yolun en yüksek noktası en az 2.000 metre ise 1, yol asfaltsızsa 1 puan eklenir. 3 puan riskli, 4 ve üzeri kapalı sayılır. Kullanıcının kaydettiği kısıtlar hafifletilmez. Bu eşikler saha ölçümü veya sonraki modüllerin kuralı değildir.

[BFS](backend/access.py) tüm hastaneleri aynı kuyruğa koyar. Açık ve riskli yollardan erişilebilen düğümleri işaretler. İşaretlenmeyen köyler izoledir. Yeni etkiyi bulmak için önceden izole köyler çıkarılır. Her köyün nüfusu bir kez sayılır. V yerleşim, E yol ve K kapalı bağlantı için tek tarama O(V + E), her kapalı yolu ayrı açıp deneme O(K × (V + E)) zaman alır. Sonuç listesini sıralamak ayrıca O(V log V) sürebilir.

## İki kişiyle geliştirme

Obsidian’da **Klasörü kasa olarak aç** ile [Mimari](Mimari/) klasörünü seçin. [Kış Kalkanı.canvas](Mimari/K%C4%B1%C5%9F%20Kalkan%C4%B1.canvas) akışı, [Sistem nasıl çalışır](Mimari/Sistem%20nas%C4%B1l%20%C3%A7al%C4%B1%C5%9F%C4%B1r.md) örnek hesapları ve iki kişilik sunumu içerir. [Diyagramı doğrudan görüntüleyin](Mimari/akis.png).

[Yunus’un araştırma rehberi](Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md) önerileri ve yarışma hedeflerini içerir. [Ajan talimatları](AGENTS.md) her yeni görevde güncel rehberin nasıl kontrol edileceğini açıklar.

- **Arayüz** için `frontend/src/App.tsx`, harita için `frontend/src/RoadMap.tsx` dosyasından başlayın. Sunucu açıkken ikinci terminalde `npm --prefix frontend run dev` çalıştırın. Değişiklikleri [Vite ekranında](http://localhost:5173) izleyin.
- **API** için `backend/main.py`, erişim hesabı için `backend/access.py` dosyasına bakın. [İstekleri tarayıcıdan deneyin](http://127.0.0.1:8000/docs). Test komutu `uv run --project backend --locked python -m pytest backend/tests -q`.
- **Ortak veriler** için `shared/data` kullanın. Değişiklikleri göndermeden önce birbirinize bir giriş örneğini ve beklenen çıktıyı anlatın.

## 3D Bitlis

**[Kar simülasyonunu başlat](https://kis-kalkani-bitlis.xfuturepos-5501.chatgpt.site/#sehir/tipi)** ya da **Yollar** ekranında oynat düğmesine bas. Tipide yeni kapanan yollardan birini seç. Seçili kesitte kar birikir, araçlar durur, kepçe geçiş açınca kuyruk çözülür. Aşamaları seçerek zamanı geri sarabilirsin. Y16 için 3D yol geometrisi bulunmuyor. Araçlar, kar miktarı ve süreler görsel senaryodur. SQLite ve rota hesabı değişmez.

[Hareket hesabı](frontend/src/snowMotion.ts) yolun n koordinatını tarayarak en fazla 80 metrelik bir kesit seçer. [3D katman](frontend/src/clearance.ts) aynı örnekleri kar, kepçe ve araçlar için kullanır. Kare başına iş sabit sayıda araç ve kar noktasıyla sınırlıdır.

**Kapalı yolları göster** seçilen saatte Modül 2’nin kapalı saydığı bağlantıları kırmızı çizer. Çizgiyi veya liste satırını seçtiğinizde harita iki uca yaklaşır. Yarışma dosyalarında yalnızca uç koordinatları bulunduğu için çizgi şematiktir.

**Bu bölgede sokak kapanışı dene** ile bir kesimi kapatın. **Önce** ve **Sonra** seçili başlangıçtan en yakın hastane noktasına giden yolu gösterir. **Alternatif yola yakınlaş** rotanın değişen bölümünü çizer. Bu deney SQLite kayıtlarını ve yarışma yollarını değiştirmez.

[Şehir grafı](frontend/src/streetGraph.ts) aynı koordinatı paylaşan yol noktalarını birleştirir. Tek yönleri korur ve geçilebilirliği belirsiz `track` yollarını dışarıda bırakır. Hastanelerden ters yönde çok kaynaklı Dijkstra ile başlangıç mesafeleri hesaplanır. Seçili kesimin kenarları çıkarılıp işlem tekrarlanır. Her tarama O((V+E) log V) zaman ve O(V+E) bellek kullanır. Kapanıştan önce rotası olmayan noktalar yeni kayba dahil edilmez.

[2020 nüfus tahminleri ve kapsam](shared/data/real/province/roads.md) yalnızca simülasyon içindir. İl sınırı, eksik yol kayıtları, girişler ve yaya bağlantıları sonucu etkiler. Mesafeler yaklaşık yol uzunluğudur. Ambulans sevki veya canlı navigasyon için kullanılmamalıdır.

[Şehir görünümünde](http://127.0.0.1:8000/#sehir) **Tüm ili göster** ile Bitlis’in yedi ilçesine bakın. **İlçe merkezleri ve diğer yerler** bölümünü açıp bir ilçe seçin. İlçe adının yazdığı yeşil düğme ile orman yoluna gidin. Aramada **Hizan köy**, **Tatvan hastane** veya **Bitlis Kalesi** deneyin. **BEÜ** Rahva yerleşkesini açar. Binayı seçerek kaynağını ve yaklaşık taban alanını görebilirsiniz.

- [İl verileri ve lisanslar](shared/data/real/province/README.md) 87.982 bina izi, 6.449 yol kesimi ve 665 aranabilir konum içerir. Kaynaklarda 356 köy ve 79 isimli mezra bulunur. Kapsam eksik olabilir. 119 yapıda kat sayısı kayıtlıdır. Diğer yükseklikler, cepheler, yol genişlikleri ve şeritler temsilidir.
- **3D arazi** yerel yükseklik ve arazi örtüsü verisini kullanır. Yakın planda 267 kayıtlı ağaç konumu korunur. Ağaçlık alanlara ve parklara ek ağaçlar temsili yerleştirilir. **2D uydu** ve hastane önizlemesi için internet gerekir.
- **Kar örtüsü** Merkez ve Rahva çevresindeki 9 Kasım 2026 gözlemidir. Yakın planda yol renklerini, uzak planda ve 2D’de uydu görüntüsünü gösterir. **Çatılarda kar** görsel bir ayardır.

[Çizim kodu](frontend/src/ground.ts) yakın planda asfalt, kaldırım ve şeritleri tek bir dokuya çizer. Bu doku yükseklik örneklerinden oluşan tek yüzeye yerleşir. 71 bina dosyasından yalnızca ekrana denk gelenler ve gerektiğinde [merkez verisi](shared/data/real/city/README.md) yüklenir. Görüş alanı değiştiğinde maliyet yol, arazi ve yüklü bina sınırlarının sayısı, kesişen geometrilerin köşe sayısı ve taranan ağaç adaylarıyla doğrusal artar.

## Kar arşivi

[6 saatlik model](http://127.0.0.1:8000/#model) ekranında 2025 yılı için bir tarih ve saat seçin. Yedi ilçe merkezinde en az 1 cm yeni kar olasılığını **ERA5 sonucu** ile karşılaştırın. [Eğitim, test ve yol kapanışı için gereken veriler](models/README.md) ayrı belgelenmiştir.

**Yol görüntüsü** ekranında aynı konumda 10 Ekim ve 9 Kasım 2026 çekimleri arasında geçin. Muş-Bitlis yolunu listeden seçin. **Yalnız bu yol** diğer çizgileri gizler. **Yol detayı** tarihsiz Esri görüntüsünün üzerinde 9 Kasım gözlemlerini gösterir ve internet gerektirir. Yol çizgisinin bir bölümüne tıklayarak o kısmın sınıfını görün. 10 m görüntü ve 20 m yüzey sınıfları [yerel Sentinel-2B dosyalarından](shared/data/real/imagery/README.md) gelir. Yol çevresindeki çatı, tarla ve yamaç da piksele girebilir. 11 tünel veya örtülü kesimin tamamı belirsiz sayılır. 899 kesimin 526’sı en az bir kar veya buz pikseliyle kesişir. Aynı isimli yol kesimleri listede toplanır.

**Aylara göre** ekranında ay ve ilçe veya bir harita hücresi seçin. [NASA MODIS](shared/data/real/snow-monthly.md) seçilen alandaki ortalama kar örtüsünü verir. **Kar yağışlı günler** seçili ilçe merkezinde [ERA5 modelinin](shared/data/real/snowfall-days.md) günde en az 0,1 cm yeni kar hesapladığı günlerin üç yıllık ortalamasını gösterir. Örneğin Bitlis merkez için şubatta %84 örtü ve 8 gün yeni kar yağışı hesaplanır. Bu üç yıl iklim normali sayılmaz.

**Saha haberleri** [30 yayını](shared/data/real/field-records.json) tarihe ve kaynağa bağlar. Veriler ekibin `Bitlis_Karla_Mucadele_Arastirmasi_v0_1.md` dosyasından gelir. 23 kaydın yaklaşık konumu vardır. Yayın ayı kullanılır. Ayı netleşmeyen E030 ocak ve şubatta görünür, tüm kayıtlarda bir kez sayılır. Haberler kar örtüsü ve yağış hesaplarına katılmaz.

## İlçeler arası deneme

Bitlis–Tatvan kapanınca Hizan üzerinden bağlantı sürer. Tatvan–Hizan da kapanınca bu sınırlı ağda Tatvan, Ahlat ve Adilcevaz’a rota kalmaz. Sıfırla ile denemeyi geri alın.

[Bitlis ve ilçe merkezlerinin koordinatları](https://www.haritamap.com/sehir/bitlis) ile [OSRM](https://project-osrm.org/) üzerinden alınan yedi basitleştirilmiş güzergâh [yerel dosyada](shared/data/real/bitlis.json) saklanır. Yol verisi © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright). [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) uydu altlığı internet gerektirir. Görüntü tarihi bilinmiyor.

Bu gösterimde her bağlantı bağımsızdır. Ortak güzergâh kesimleri ve tüm il yolları modellenmez. Denemeler canlı kapanma bilgisi veya güvenli geçiş garantisi sağlamaz.

## Doğrulama ve statik yayın

[GitHub Actions](.github/workflows/tests.yml) her push ve pull request için aşağıdaki kontrolleri çalıştırır. Yerelde Node.js 24, Python 3.13, uv ve Docker Compose ile proje kökünde tekrarlanabilir.

```sh
npm ci --prefix frontend
uv run --project backend --locked python -m pytest backend/tests -q
node --test frontend/tests/*.test.mjs
npm run build --prefix frontend
uv run --project backend --locked python -m tools.build_demo
uv run --project backend --locked python -m tools.check_demo
docker compose up -d --build --wait
python tools/check_agent.py --all
python tools/check_questions.py
```

| Kanıt | Kontrol edilen özellik |
| --- | --- |
| [Bağımsız ağ testi](backend/tests/test_network_oracle.py) | 24 saat × 23 başlangıç × 2 araç × 4 kural birleşimi. Ham veriden ayrı hesaplanan puanlar ve Floyd–Warshall ile bulunan en düşük maliyetler Dijkstra ile karşılaştırılır. Her yolun bağlantısı ve araç izni denetlenir. Eşit maliyetli hedefler geçerlidir. |
| [SQLite testleri](backend/tests/test_roads.py) | İlk aktarım, tekrar açma, eşzamanlı işlemler ve hatalı toplu güncellemenin geri alınması. Okuyucu son tamamlanan işlemi görür. Rota hesabına her yol için yalnız son değişiklik taşınır. |
| [Servis testleri](backend/tests/test_agent.py) | Yanlış anahtar, hava kesintisi, diskten geri yükleme, kaynağın düzelmesi ve bozuk hata yanıtı. Geçerli hava hiç yoksa 503 döner. |
| [Statik demo kontrolü](tools/check_demo.py) | 4.416 rotanın hedefi, maliyeti, sıralı yol listesi ve erişim durumu tarayıcı hesabıyla karşılaştırılır. Bir yolu elle kapatma ve aynı kaydı tekrarlama ayrıca sınanır. |
| [Servisler arası kontrol](tools/check_agent.py) ve [50 soru](tools/ajan-50.md) | Çalışan iki serviste 1.104 standart sorgu, S6’nın üç saati ve 50 doğal dil sorusu. Bu testler varsayılan olarak harici model kullanmaz. |

[Statik derleme](tools/build_demo.py) geçici, boş bir SQLite deposu kullanır. `frontend/dist-jury/` klasörünü site kökünden sunun. [Tarayıcı kodu](frontend/src/offline.ts) önceden hesaplanan puanları yol kimliğiyle eşler ve değişen manuel duruma göre rotayı yeniden hesaplar. Normal API derlemesi `frontend/dist/` altında kalır.

## İsterler ve doğrulama tablosu

Üç modül aynı uygulamada çalışır. `docker compose up` sonrasında [çekirdek API](http://127.0.0.1:8010/docs) ve [ajan servisi](http://127.0.0.1:8011/health) üzerinden kontrol edebilirsiniz. Statik demo tarayıcıda hesaplama yapar. SQLite, servis kimlik doğrulaması, loglar ve hava önbelleği için sunuculu kurulumu kullanın.

| İster | Durum | İlgili dosya | Uç nokta veya kontrol adımı |
|---|---|---|---|
| 1.1 · JSON verilerini kalıcı depoya aktarma | Yapıldı | [store.py](backend/store.py), [schema_v2.py](backend/schema_v2.py) | İlk açılışta `yerlesimler.json` ve `yollar.json` SQLite’a aktarılır. `GET /api/operations` ile 23 yerleşimi ve 30 yolu kontrol edin. |
| 1.2 · Yerleşimleri filtreleme ve sıralama | Yapıldı | [SnowPanel.tsx](frontend/src/SnowPanel.tsx) · `PlacesList` | [Yerleşim listesinde](http://127.0.0.1:8010/#modul1) ilçeyi seçin, rakıma veya nüfusa göre sıralayın. |
| 1.3 · Yolları filtreleme | Yapıldı | [SnowPanel.tsx](frontend/src/SnowPanel.tsx) · `RoadList` | Yol listesindeki durum, tip ve hava bölgesi filtrelerini birlikte deneyin. |
| 1.4 · Renkli yol ağı | Yapıldı | [RoadMap.tsx](frontend/src/RoadMap.tsx), [SnowPanel.tsx](frontend/src/SnowPanel.tsx) | [Haritada](http://127.0.0.1:8010/#modul1) yerleşimler ve çift yönlü bağlantılar görünür. Yeşil açık, turuncu riskli, kırmızı kapalı yolu gösterir. |
| 1.5 · Manuel durum ve değişiklik geçmişi | Yapıldı | [roads.py](backend/roads.py), [store.py](backend/store.py), [SnowPanel.tsx](frontend/src/SnowPanel.tsx) | `PATCH /api/roads/{road_id}` ile değiştirin. `GET /api/operations` içindeki `history` alanında kişi, zaman, eski ve yeni durum ile gerekçeyi kontrol edin. |
| 1.6 · Bağlı yollar ve komşu yerleşimler | Yapıldı | [roads.py](backend/roads.py) · `settlement_detail` | `GET /api/settlements/K09` yanıtındaki `roads` ve `neighbors` alanlarını inceleyin. |
| 1.7 · REST API ve hata kodları | Yapıldı | [roads.py](backend/roads.py), [imla.py](backend/imla.py), [test_roads.py](backend/tests/test_roads.py) | `GET /api/roads/Y99` için 404, mevcut yola geçersiz durum gönderen `PATCH` için 400 döner. |
| 1.8 · Açıklama, kurulum ve çalıştırma | Yapıldı | [README](#çalıştırma), [baslat.cmd](baslat.cmd) | Proje kökünde Windows için `baslat.cmd` veya Docker için `docker compose up` çalıştırın. |
| 2.1 · İlçe ve saate göre hava | Yapıldı | [risk.py](backend/risk.py) · `weather`, [weather.py](backend/weather.py) | `GET /api/hava?ilce=Hizan&saat=05` ile kar, rüzgâr ve sıcaklığı alın. |
| 2.2 · Saatlik risk ve manuel öncelik | Yapıldı | [risk.py](backend/risk.py) · `risk`, `hourly`, [road.py](backend/road.py) | `GET /api/risk?saat=07` tüm yolları döndürür. Elle kapatılan yol kapalı kalır, elle riskli işaretlenen yol en az risklidir. |
| 2.3 · En düşük maliyetli hastane rotası | Yapıldı | [risk.py](backend/risk.py) · `nearest` | `GET /api/rota?kaynak=K06&arac=4x4&saat=10` ile hedefi, maliyeti ve sıralı yolları alın. Geçiş yoksa `ULAŞILAMAZ` döner. |
| 2.4 · Saat seçici ve harita renkleri | Yapıldı | [RoutePanel.tsx](frontend/src/RoutePanel.tsx), [RoadMap.tsx](frontend/src/RoadMap.tsx) | [Rota ekranında](http://127.0.0.1:8010/#modul2) saati değiştirin. `GET /api/modul2` yanıtıyla yol renkleri ve rota güncellenir. |
| 2.5 · Risk ve rota birim testleri | Yapıldı | [test_risk.py](backend/tests/test_risk.py), [ornek_testler.json](shared/data/competition/ornek_testler.json) | `uv run --project backend --locked python -m pytest backend/tests/test_risk.py -q` eşikleri, araç kurallarını, 5 yol ve 2 rota örneğini sınar. |
| 2.6 · Dallar ve Pull Request ile birleştirme | Yapıldı | [Risk motoru #1](https://github.com/sametkarabulut-dev/Administrator/pull/1), [harita #2](https://github.com/sametkarabulut-dev/Administrator/pull/2), [ana dala geçiş #3](https://github.com/sametkarabulut-dev/Administrator/pull/3) | İlk iki PR özellik dallarını `dev` dalına, üçüncü PR `dev` dalını `main` dalına birleştirir. |
| 2.7 · Her push’ta otomatik test | Yapıldı | [tests.yml](.github/workflows/tests.yml) | [GitHub Actions](https://github.com/sametkarabulut-dev/Administrator/actions) her push ve PR için Python ve Node.js testlerini ve arayüz derlemesini çalıştırır. |
| 3.1 · İki servis ve paylaşılan anahtar | Yapıldı | [main.py](backend/main.py), [server.mjs](agent/server.mjs), [compose.yaml](compose.yaml) | Node.js ajanı FastAPI çekirdeğinin `GET /internal/plan` aracını `X-Service-Key` ile çağırır. Eksik veya yanlış anahtar 401 döndürür. |
| 3.2 · Doğal dil sorusu ve gerekçeli JSON | Yapıldı | [server.mjs](agent/server.mjs), [decision.ts](frontend/src/decision.ts), [AgentPanel.tsx](frontend/src/AgentPanel.tsx) | [Ajan ekranında](http://127.0.0.1:8010/#modul3) soru gönderip JSON yanıtını açın. `POST /api/ajan` üzerinden ajanın `POST /sor` çağrısı yapılır. Yanıtta `cevap`, `rota`, `gerekce` ve `hava_verisi` bulunur. |
| 3.3 · Sayıların ve yol durumlarının kaynağı | Yapıldı | [deepseek.mjs](agent/deepseek.mjs), [risk.py](backend/risk.py), [decision.ts](frontend/src/decision.ts), [check_questions.py](tools/check_questions.py) | Çözümleyici yalnız çıkış, saat ve aracı belirler. Ajan, çekirdeğin hesapladığı maliyeti ve yol durumlarını kullanır. Compose açıkken `python tools/check_questions.py` ile [50 doğal dil sorusunu](tools/ajan-50.md) çekirdek sonuçlarıyla karşılaştırın. `--live` seçeneği yapılandırılmış model API’sini çağırır ve yerel çözümleyiciye geçişleri de gösterir. |
| 3.4 · Tek komut, sağlık ve adım logları | Yapıldı | [compose.yaml](compose.yaml), [main.py](backend/main.py), [server.mjs](agent/server.mjs) | `docker compose up` sonrasında [çekirdek](http://127.0.0.1:8010/health) ve [ajan](http://127.0.0.1:8011/health) için `GET /health` çağırın. `docker compose logs agent` çıktısında adımları istek kimliğiyle izleyin. |
| 3.5 · Hava kesintisinde son bilinen veri | Yapıldı | [weather.py](backend/weather.py), [decision.ts](frontend/src/decision.ts), [test_agent.py](backend/tests/test_agent.py) | Güncel hava okunamazsa ajan son bilinen veriyi kullandığını cevapta belirtir. Geçerli bir önbellek de yoksa 503 döner. Kesinti ve geri dönüşü `test_weather_outage_and_recovery` sınar. |
