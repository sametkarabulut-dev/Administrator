# Kış Kalkanı · Bitlis

Bitlis’te kar nedeniyle kapanan yolların erişime etkisini inceleyen CodeNight projesi. [Yunus’un araştırma rehberi](Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md) önerileri ve yarışma hedeflerini içerir. [Ajan talimatları](AGENTS.md) her yeni görevde güncel rehberin nasıl kontrol edileceğini açıklar.

## Çalıştırma

Node.js 24 veya 26, npm ve [uv](https://docs.astral.sh/uv/getting-started/installation/) gerekir. İlk kurulum için internete bağlanın. Windows’ta proje kökünde `.\baslat.cmd` çalıştırın. [Uygulamayı açın](http://127.0.0.1:8000). Durdurmak için Ctrl+C kullanın.

Diğer sistemlerde veya adımları tek tek denemek için proje kökünde çalıştırın.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
uv run --project backend --locked python -m uvicorn backend.main:app --port 8000
```

## İki kişiyle geliştirme

- **Arayüz** için `frontend/src/App.tsx`, harita için `frontend/src/RoadMap.tsx` dosyasından başlayın. Sunucu açıkken ikinci terminalde `npm --prefix frontend run dev` çalıştırın. Değişiklikleri [Vite ekranında](http://localhost:5173) izleyin.
- **API** için `backend/main.py`, erişim hesabı için `backend/access.py` dosyasına bakın. [İstekleri tarayıcıdan deneyin](http://127.0.0.1:8000/docs). Test komutu `uv run --project backend --locked python -m pytest backend/tests -q`.
- **Ortak veriler** için `shared/data` kullanın. Değişiklikleri göndermeden önce birbirinize bir giriş örneğini ve beklenen çıktıyı anlatın.

## İlçeler arası deneme

Bitlis–Tatvan kapanınca Hizan üzerinden bağlantı sürer. Tatvan–Hizan da kapanınca bu sınırlı ağda Tatvan, Ahlat ve Adilcevaz’a rota kalmaz. Sıfırla ile denemeyi geri alın.

[Bitlis ve ilçe merkezlerinin koordinatları](https://www.haritamap.com/sehir/bitlis) ile [OSRM](https://project-osrm.org/) üzerinden alınan yedi basitleştirilmiş güzergâh [yerel dosyada](shared/data/real/bitlis.json) saklanır. Yol verisi © [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright). [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) uydu altlığı internet gerektirir. Görüntü tarihi bilinmiyor.

Bu gösterimde her bağlantı bağımsızdır. Ortak güzergâh kesimleri ve tüm il yolları modellenmez. Denemeler canlı kapanma bilgisi veya güvenli geçiş garantisi sağlamaz.
