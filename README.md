# Kış Kalkanı · Bitlis

Bitlis’te kar nedeniyle kapanan yolların erişime etkisini inceleyen CodeNight projesi. [Yunus’un araştırma rehberi](Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md) önerileri ve yarışma hedeflerini içerir. [Ajan talimatları](AGENTS.md) her yeni görevde güncel rehberin nasıl kontrol edileceğini açıklar.

## Modül 1'i deneyin

**Yarışma ağı → Kayıtlar** ekranı, [yarışma dosyalarındaki](shared/data/competition/) 7 hastaneli merkez, 16 köy ve 30 çift yönlü yol ile açılır. Köyler, yollar ve sayılar kurgusaldır. Çizgiler uç noktaları birleştirir. Harita renkleri menüsünde yeşil açık, turuncu riskli, kırmızı kesikli çizgi kapalı yolu gösterir.

1. **Yerleşimler** sekmesinde Hizan’ı seçin. Rakım veya nüfusu iki yönde sıralayın. Nüfusu verilmeyen merkezler iki yönde de sonda kalır. Çatakbaşı’na tıklayın. Y09, Y10 ve Y12 iki yönlü komşuluk örneğidir.
2. **Yollar** sekmesinde durum, tip ve hava bölgesini birlikte filtreleyin. Başlangıçta kapalı, toprak ve Merkez seçimi Y12’yi verir.
3. Yol satırını veya haritadaki bağlantıyı seçin. Yeni durumu, işlemi yapanı ve gerekçeyi girip kaydedin. **Geçmiş** eski ve yeni durumu, adı, gerekçeyi ve zamanı gösterir. Aynı durumu tekrar kaydetmek geçmişi çoğaltmaz.
4. Kalıcı kayıtları değiştirmeden **Yoğun** senaryosunu deneyin. İlk verilerde Y22 ve Y24 birlikte kapanınca Kartalkaya’daki 85 kişi hastane erişimini kaybeder. Kayıtlar’a dönerek denemeyi bitirin.

## Çalıştırma

Node.js 24 veya 26, npm ve [uv](https://docs.astral.sh/uv/getting-started/installation/) gerekir. İlk kurulum için internete bağlanın. Windows’ta proje kökünde `.\baslat.cmd` çalıştırın. [Uygulamayı açın](http://127.0.0.1:8000). Durdurmak için Ctrl+C kullanın.

Diğer sistemlerde veya adımları tek tek denemek için proje kökünde çalıştırın.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
uv run --project backend --locked python -m uvicorn backend.main:app --port 8000
```

İlk veri isteğinde [store.py](backend/store.py) iki JSON dosyasını tek işlemde `backend/competition.sqlite3` içine aktarır. Sonraki açılışlarda aynı veritabanını kullanır. Yeniden başlatmak geçmişi silmez. Bu dosya yereldir. İki ayrı bilgisayar aynı değişiklikleri görmek istiyorsa aynı API sunucusunu kullanmalıdır.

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

- **Arayüz** için `frontend/src/App.tsx`, harita için `frontend/src/RoadMap.tsx` dosyasından başlayın. Sunucu açıkken ikinci terminalde `npm --prefix frontend run dev` çalıştırın. Değişiklikleri [Vite ekranında](http://localhost:5173) izleyin.
- **API** için `backend/main.py`, erişim hesabı için `backend/access.py` dosyasına bakın. [İstekleri tarayıcıdan deneyin](http://127.0.0.1:8000/docs). Test komutu `uv run --project backend --locked python -m pytest backend/tests -q`.
- **Ortak veriler** için `shared/data` kullanın. Değişiklikleri göndermeden önce birbirinize bir giriş örneğini ve beklenen çıktıyı anlatın.

## 3D Bitlis

[Şehir görünümünde](http://127.0.0.1:8000/#sehir) gerçek konumlara dayalı 8.904 bina izi ve 886 yol kesimi bulunur. **2D uydu** ile izleri karşılaştırın. **3D arazi** ile yükseltileri ve yakın görünümde cepheleri inceleyin. Bir binanın tabanına tıklayarak kaynağını görebilirsiniz. **Tüm alan** çalışma bölgesini gösterir.

Bu katman Bitlis merkez ve Rahva çevresini kapsar. Arazi ve geometriler yereldir. Uydu görüntüsü internet gerektirir. Binaların yükseklikleri, cepheleri ve çatı karı temsilidir. [Kaynaklar, lisanslar ve kapsam](shared/data/real/city/README.md).

## İlçeler arası deneme

Bitlis–Tatvan kapanınca Hizan üzerinden bağlantı sürer. Tatvan–Hizan da kapanınca bu sınırlı ağda Tatvan, Ahlat ve Adilcevaz’a rota kalmaz. Sıfırla ile denemeyi geri alın.

[Bitlis ve ilçe merkezlerinin koordinatları](https://www.haritamap.com/sehir/bitlis) ile [OSRM](https://project-osrm.org/) üzerinden alınan yedi basitleştirilmiş güzergâh [yerel dosyada](shared/data/real/bitlis.json) saklanır. Yol verisi © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright). [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) uydu altlığı internet gerektirir. Görüntü tarihi bilinmiyor.

Bu gösterimde her bağlantı bağımsızdır. Ortak güzergâh kesimleri ve tüm il yolları modellenmez. Denemeler canlı kapanma bilgisi veya güvenli geçiş garantisi sağlamaz.
