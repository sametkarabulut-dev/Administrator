# Kış Kalkanı — Bitlis Saha Araştırması ve Ajan Çalışma Rehberi

**Hazırlayan:** Yunus Aykut  
**Ekip:** Yunus Aykut ve Samet / CodeNight  
**Tarih:** 17 Aralık 2026  
**Sürüm:** 1.0 (Modül 1 açıklanmış; Modül 2 ve 3 henüz açıklanmamış)  
**Amaç:** Yarışma ekibi ve yapay zekâ ajanları için ortak, güncellenebilir bağlam. Bu belge uygulanmış özellik listesi veya gerçek saha karar sistemi değildir.

## 1. Ajanlar için hızlı başlangıç

- İlk olarak bu dosyayı, en güncel yarışma isterlerini, depo README'sini ve gerçek kodu oku. Yarışmanın son açıklaması her zaman önceliklidir.
- Yarışmanın ilçeleri gerçektir; köyler, yollar ve sayılar kurgusaldır. Veri kaynağı yarışmacılara verilen JSON dosyalarıdır. Gerçek Bitlis köylerini bu veri setinin yerine koyma veya bağlantıları değiştirme.
- Araştırma bulgularını **senaryo ve model tasarımında** kullan. Bunlar kalibre edilmiş katsayılar, kesin saha ölçümleri veya eğitim veri seti değildir.
- Her görevin sonunda değişikliklerini, tamamlanan isterleri, testleri ve kalan eksikleri belirt; yapmadığın özelliği tamamlandı sayma.
- Kodun anlaşılabilir olmasına, algoritmanın elle açıklanabilmesine ve takım arkadaşının çalışmalarını bozmamaya öncelik ver. Mevcut dosyaları okumadan toplu yeniden yazma yapma.
- Modül 2/3 henüz bilinmiyor. Bir sonraki ister geldiğinde mevcut bileşenleri uyarla; tahmin edilen özellikleri zorunlu ister olarak sunma.

## 2. Yarışma ve başarı stratejisi

Kış Kalkanı: Bitlis'in köyleri ve yollarını tanıyan, hava koşullarına göre yol riskini değerlendiren, bir köyden hastaneye güvenli erişimi hesaplayan karar destek sistemi.

| Puan kategorisi | Puan |
|---|---:|
| Üç modül | 35 |
| Süreli sürpriz görevler | 45 |
| Kâğıt kontrolleri | 20 |
| Toplam | 100 |

Modül 1: 15 puan. Son teslim yarışma panosuna göre **07:30**. Repo bağlantısı güncellenebilir. Sürpriz geldiğinde ana projeyi bırakıp süreli göreve odaklan. Kâğıt kontrolünde açıklayacak kişi kura ile belirlenebileceği için herkes algoritmayı anlayabilmeli. Önce zorunlu isterleri çalışır ve test edilebilir hâle getir; özgün özellikleri bunlardan sonra ekle.

## 3. Gerçek saha araştırmasından en faydalı sonuçlar

Ön araştırma: 17.12.2021–17.12.2026, 30 incelenmiş olay, 18 yaklaşık coğrafi referans noktası, 72 ek doğrulama adayı. Tam haber arşivi değildir. Yerleşim referansları makine GPS noktaları veya yol geometrileri değildir. Aşağıdaki somut olaylar yarışma kurgusuna doğrudan aktarılmayacak; gösterim ve algoritma gerekçesini destekleyecek.

| Saha bulgusu | Yarışma sistemine dönüşümü | Öncelik / sınır |
|---|---|---|
| Hizan Karlıtepe: yaklaşık 2500 m rakım, yer yer 5 m kar, yamaç ve çığ tehlikesi; 2026'da çalışmalar geçici durduruldu. [2022](https://www.trthaber.com/haber/guncel/bitliste-2-bin-500-rakimda-karla-mucadele-657245.html) [2026](https://yerel-haberler.haberturk.com/bitlis-haberleri/hizanda-cig-tehlikesi-nedeniyle-karla-mucadele-calismalari-durduruldu-116514943) | Yüksek rakım ve hava şartları risk modeli; tehlikeli müdahalenin engellenmesi. | Yüksek; eğim/çığ olasılığı ölçülmedi. |
| Nemrut Kalderası: nisan ve mayısta karla mücadele; yer yer 6–10 m kar haberleri ve fırtına nedeniyle ara. [2024](https://www.aa.com.tr/tr/gundem/nemrut-krater-golune-ulasimin-saglandigi-yolda-karla-mucadele-calismasi-baslatildi/3187078) [2022](https://www.trthaber.com/haber/guncel/nemruta-mayis-ayinda-kar-yagdi-678302.html) | Mevsimsel koşullardan bağımsız yüksek risk; farklı hava senaryoları. | Kar ölçümlerini tüm yollara genelleme. |
| Mutki Alkoyun: 4 m üzeri kar; Hasköy–Mutki yolunda kar/tipiyle tekrar kapanma. [2023](https://www.haberintakasi.com/haber/bitlis-te-karla-mucadele-calismalari-haberi-193647) [2026](https://yerel-haberler.haberturk.com/mus-haberleri/mus-bitlis-arasindaki-haskoy-mutki-yolunda-karla-mucadele-calismasi-suruyor-119550195) | Dinamik yol riski; aynı yol yeniden kapanabilir. | Kapalı yol rotaya giremez. |
| Ahlat Nazik: karla mücadele sırasında makine çamura saplandı. [2026](https://www.dha.com.tr/gundem/bitliste-koy-yolunu-acmaya-giden-is-makinesi-camura-saplandi-2832916) | Yol tipi, zemin koşulu ve araç uygunluğu; çalışmanın başarısızlık senaryosu. | Makine modeli belirsiz; icat etme. |
| İl Özel İdaresi hasta erişimi için yol açtı. [2026](https://www.bitlisozelidare.gov.tr/kar-durmuyor-bizde-durmuyoruz) | Hastane erişimine öncelik ver; izole köyleri tespit et. | Doğrudan yarışma hedefi. |
| Bitlis'te 105 kapalı köy yolunun 74'ü yeniden açıldı; şehirde yaklaşık 130 cm kar bildirildi. [2026](https://www.dha.com.tr/yerel-haberler/bitlis/merkez/bitliste-ekipler-yol-ve-kaldirimlari-temizlem-3000382) | Çoklu kapanma, kısmi iyileşme, müdahale planı. | Haber il genelini anlatır; yarışma yol sayısı 30. |
| Güroymak'ta küreme ve kar taşıma, Tatvan'da tuzlama çalışmaları görüldü. [Güroymak Belediyesi](https://www.guroymak.bel.tr/haber/guroymak-belediyesi-nden-karla-mucadele-calismalari-carsi-merkezinde-biriken-karlar-ilce-disina-tasiniyor_18836/) [Tatvan](https://www.medgundem.com/tatvanda-karla-mucadele-calismalari-araliksiz-suruyor) | Küreme, tuzlama, kar taşıma gibi farklı müdahale türleri. | Araç performansı ve kapasitesi bilinmiyor; ancak yarışma sağlarsa kullan. |

**En değerli çıkarım:** Bir yolu açmanın faydası yalnızca yol uzunluğuyla ölçülmez. Hastaneye erişim kazanacak nüfus, alternatif güzergâh, erişilemeyen köyler ve müdahale güvenliği birlikte değerlendirilmelidir.

## 4. Modül 1 — kesin ister ve kabul ölçütleri

Veri: yerlesimler.json: 7 ilçe merkezi (hastaneli), 16 köy = 23 düğüm. yollar.json: 30 çift yönlü yol. Alanları yarışma dosyalarına bakmadan değiştirme.

| # | İster | Puan | Kabul testi |
|---|---|---:|---|
| 1.1 | JSON içe aktarımı ve kalıcı DB | 2 | Uygulama yeniden başlatılınca veriler korunur; tekrar import kayıt çoğaltmaz. |
| 1.2 | Yerleşim listesi; ilçe filtre, rakım/nüfus sıralaması | 2 | Artan/azalan yön doğru; nüfusu olmayan merkezler açıkça ele alınır. |
| 1.3 | Yol listesi; durum, tip, hava bölgesi filtreleri | 2 | Filtrelerin tekil ve birleşik kullanımı çalışır. |
| 1.4 | Harita veya graf; yeşil açık, turuncu riskli, kırmızı kapalı | 3 | 23 düğüm ve 30 bağlantı gösterilir, lejant bulunur, değişiklik anında görünür. |
| 1.5 | Elle durum değişimi ve geçmiş | 2 | Kim, ne zaman, eski/yeni durum, gerekçe kaydedilir; işlem ve geçmiş tutarlı kalır. |
| 1.6 | Yerleşim detayı: bağlı yollar ve komşular | 1 | Gelen ve giden bağlantılar, çift yönlülük nedeniyle birlikte listelenir. |
| 1.7 | API ve anlamlı hata kodları | 2 | Olmayan yol 404, geçersiz durum 400 (422 değil). |
| 1.8 | README | 1 | Temiz ortamda kurulum, seed ve çalıştırma adımları açıklanmış ve denenmiş. |

Bu tablo test hedefidir; henüz tamamlanmış iş beyanı değildir.

### Veri sözleşmesi

- Yerleşim: id, ad, ilce, rakim_m, lat, lon, hastane veya nufus.
- Yol: id, baslangic, bitis, uzunluk_km, tip (asfalt/stabilize/toprak), en_yuksek_rakim_m, hava_bolgesi, durum (acik/riskli/kapali).
- Yol kaydı çift yönlüdür; tek kayıt iki yönlü komşuluk sağlar. Sonradan eklenen risk puanı ve hava verileri manuel durumdan ayrı tutulmalı.
- DB başlangıç verisi JSON'dan gelir; JSON dosyalarını her başlatmada DB üzerine yazıp durum geçmişini sıfırlama. ID ve kaynak dosya alanlarını koru.

## 5. Uygulanabilir mimari (öneri, mevcut kodu kontrol et)

- Frontend: React, tercihen TypeScript; anlaşılır ve hızlı dashboard.
- Backend: Python + FastAPI; REST; SQLite kalıcı veri, işlem geçmişi.
- Harita: gerçek uydu görüntüsü ve 3D arazi görsel katman; önce çalışan 2D harita/graf. Yarışma koordinatlarıyla şematik yol çizgileri kullan; gerçek yol geometrisiymiş gibi göstermeme.
- frontend/, backend/, shared/ şeklinde üç ana klasör. Mevcut depo takıma göre farklı organize edilmişse değişiklik yapmadan önce ekip ile anlaş.
- Ortak paylaşım: JSON sözleşmeleri, kaynak veriler, API dokümantasyonu ve algoritma notları. Gizli anahtar, kullanıcı token'ı veya kişisel veri commit etme.
- Ağ bağlantısı/uydu haritası yoksa çalışacak yerel graf görünümü oluştur. 3D harita yarışma için ek değer; zorunlu ister pahasına değil.

## 6. Öne çıkaracak özgün özellikler (zorunlu isterler sonrası)

### A. Etki analizi
Bir yolun kapanmadan önceki ve sonraki grafını karşılaştır. İzole kalan köyleri, hastaneye erişimini kaybedenleri, etkilenen nüfusu ve erişimi devam edenlerin rota farkını göster. Aynı köyü iki kez sayma. Erişilemeyen rotaya sonsuz mesafe veya açık bir "rota yok" durumu kullan; sıfır mesafe gösterme.

### B. Güvenli hastane rotası
Dijkstra ile ağırlıkları negatif olmayan yol grafında en düşük maliyetli hastane rotasını hesapla. Kapalı kenarları grafın ilgili senaryosundan çıkar. Riskli yol kullanılabiliyorsa maliyet cezası ekle, ancak asıl sonraki modülün kurallarını uygula. Hastane hedeflerinin tümünü değerlendir; "en yakın" mesafe, "en güvenli" risk ve "en hızlı" süre ayrı kriterler olabilir. Kullanıcı hangi ölçütün optimize edildiğini görmeli.

Örnek, kalibre edilmemiş öneri:

    yol_maliyeti = uzunluk_km × (1 + λ × normalize_edilmis_risk)

λ ≥ 0; risk 0–1. Yarışmanın verilecek formülü bu önerinin önündedir. Hava, rakım ve tip puanları ayrı açıklansın; katsayılar yapılandırılabilir olsun. Hava verisi yoksa bilinmiyor/belirsiz olarak bildir, gerçek zamanlı ölçüm uydurma.

### C. Müdahale fayda optimizasyonu
Kapalı bir kenarın yeniden açılmasını senaryo olarak dene. Hastaneye tekrar erişim kazanan nüfus ve köy sayısını önce/sonra hesapla; tahmini müdahale süresi modül tarafından verilirse fayda/süre oranını karşılaştır. Birden fazla yolu açmanın birlikte doğuracağı fayda, tek tek toplamlarından farklı olabilir; açılan kenarları birlikte simüle et.

Örnek: 850 kişi / 2 saat = 425 kişi/saat; 300 kişi / 1 saat = 300 kişi/saat. Bunlar kurgusal gösterim sayılarıdır. Süre verisi yoksa hesaplanmış gibi davranma, erişim kazanan nüfusu ayrı ver. Ağ bağlantısına katkı, acil öncelik ve risk gibi ölçütlerin etkisini açıklanabilir tut.

### D. Kar küreme ve senaryo yönetimi
Modül açıklarsa araç kapasitesi, konum, iş süresi ve yol/zemin uygunluğunu ayrı modellere ekle. Sahte araç özelliklerini gerçek makine verisi olarak sunma. Müdahale planı sonucu etkilenen köyler, rota ve kapanan/açılan yolların sayısı bir ekran üzerinde kıyaslanmalı. Simülasyon gerçek manuel yol durumunu ancak kullanıcı açıkça onaylarsa değiştirmeli.

### E. Matematiksel açıklama
- Rotanın toplam maliyeti ve her yolun katkısı.
- Yol kapanmadan önce/sonra erişilen köy ve nüfus sayısı.
- Alternatiflerin mesafe farkı ve risk cezası.
- Müdahale sıralaması, kullanılan ölçütler ve belirsizlik.
- JSON verisi ile araştırma fikri ve simülasyon varsayımı ayrı etiketlenmeli.

## 7. Test ve kâğıt kontrolü

| Algoritma | Neden? | Açıklanacak karmaşıklık |
|---|---|---|
| BFS/DFS | Erişilebilirlik, bağlı bileşenler, izole köy tespiti | O(V+E) |
| Dijkstra (heap) | Negatif olmayan ağırlıklı en düşük maliyet | O((V+E) log V) |
| Müdahale karşılaştırma | Her aday kapalı yolun yeniden açılmasıyla fayda hesabı | K aday için K × ilgili erişim/rota hesap maliyeti |

Testler: doğrudan yol, alternatif rota, tüm yollar kapalı, hastane düğümünden başlangıç, aynı maliyetli alternatifler, negatif/bozuk mesafe girişinin reddi, farklı ilçe/hava bölgesi, eşzamanlı durum değişikliklerinde tutarlı geçmiş. Bir yolun tekrar kapanması ve birden çok yolun kapanması da senaryolara dahil olmalı. Yeni modül isterleri geldiğinde testleri güncelle.

## 8. Ajanlar arası iş birliği protokolü

- Her oturum başında güncel branch ve değişiklikleri kontrol et; takım arkadaşının henüz commit edilmemiş dosyalarını silme.
- Küçük, anlamlı commit'ler oluştur; API sözleşmesi değiştirilirse frontend ve backend'i birlikte uyarlama notu yaz.
- Ortak değişikliklerde PR veya ekipçe belirlenmiş yöntemi kullan; aynı dosyayı eşzamanlı baştan yazma.
- Sürpriz görev geldiğinde kendi modülüyle ilgili küçük bir checkpoint bırak.
- Yarışma panosundaki yeni isterler geldikçe bu belgeye bir kısa sürüm notu ekle, değişmiş önerileri açıkça işaretle.
- Ajan için başlangıç promptu: "Önce Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md dosyasını, güncel README'yi, yarışma JSON'larını ve en son modül isterlerini oku. İlgili görevi uygula, diğer ekip çalışmasını koru, test et, yapılanları ve eksikleri belirt."

## 9. Sonraki karar

Önce Modül 1'in 15 puanını sağlamlaştır. Modül 2 ve 3 açıklanmadan hava API'si, model katsayıları, alarm eşiği, araç sayısı ve yeni veri formatı hakkında kesin karar verme. Araştırma bulguları bir fikir deposudur; gerçek bir operasyonel acil ulaşım veya afet yönetimi garantisi değildir.
