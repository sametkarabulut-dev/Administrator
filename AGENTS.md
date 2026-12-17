# Kış Kalkanı için ortak çalışma kuralı

## Süreli sürpriz görev gelince

- Kullanıcı görev metnini veya dosyasını gönderdiğinde ana işi hemen duraklat. Süreyi, istenen alanları, istisnaları ve kullanılacak veri sürümünü oku. Aşağıdaki rehber kontrolünü başlat, ağ yanıtını beklerken yerel dosyalarla hesapla.
- Öncelik **forma girilecek cevap**. Sonuç doğrulanır doğrulanmaz kullanıcıya görevdeki sırayla işaretlenecek kodları, isimleri ve kutulara yazılacak değerleri ver. Test paketini, belge güncellemesini, commit ve push işlemlerini beklet. Görev ayrıca sisteme aktarma istiyorsa cevabı verdikten hemen sonra tamamla. Kullanıcı adına teslim için açık yetki gerekir.
- S1 biçimi için proje kökünden `backend\.venv\Scripts\python.exe -X utf8 -m backend.hizli "DOSYA_YOLU"` çalıştır. Yol kodları metinde verilmişse `-m backend.hizli --kapat Y08 Y11` kullan. Birden çok dosya verildiğinde kapanışlar birleşir. Yalnız görev açıkça isterse eski duyuruları kat. Bu araç özgün JSON’larla çalışır, SQLite’a yazmaz. Canlı kayıt, farklı şema veya başka kural isteniyorsa soruya özel hesap yap.
- Gerekli bir dosya eksikse verilen yolu ve aynı adlı dosyayı Masaüstü ile İndirilenler’de kontrol et. Belirsizlik sonucu etkiliyorsa sadece eksik bilgiyi sor. Sayı uydurma. Cihazsız kâğıt kontrollerinde yarışma kuralına uy.

## Her yeni görevin başında

Aynı oturumdaki yeni görevlerde de bu kontrolü yap. Önceki konuşmadaki özete veya sürüm numarasına güvenme.

1. Proje kökünde `git status -sb` çalıştır. Ekip arkadaşının yerel değişikliklerini koru.
2. `git fetch origin main` çalıştır. **Yalnızca başarılı olursa** aşağıdaki komutlarla son sürümü oku. Dal değiştirmeden ve çalışma dosyalarını ezmeden uzak kopyayı incele.

   ```sh
   git log -1 --oneline FETCH_HEAD -- Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md
   git show FETCH_HEAD:Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md
   git diff FETCH_HEAD -- Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md
   ```

3. Uzak belgeyi [yerel rehber](Yunus_Aykut/KIS_KALKANI_AGENT_CONTEXT.md) ile karşılaştır. Yerel yeni notları da dikkate al. GitHub'a erişemiyorsan yerel dosyayı oku ve güncelliğini doğrulayamadığını belirt. Eski `FETCH_HEAD` değerini güncel kabul etme. Belge taşınmışsa güncel yolu araştır.
4. Görevle ilgili bölümleri, [README](README.md), ilgili kodu, son yarışma isterlerini ve varsa sağlanan JSON dosyalarını birlikte incele. İşe etkisi olan bir çelişkiyi belirt. Alt ajanlara da güncel referansı ilet.

## Uygulama ve teslim

- Güncel yarışma isterleri ve sağlanan veriler önceliklidir. Rehberdeki araştırma, öneriler ve örnek katsayıları doğrulanmış ölçüm veya tamamlanmış iş sayma.
- Yarışma ağını gerçek coğrafi demodan ayrı tut. Manuel yol durumu, kar riski tahmini ve deneme senaryosu birbirini kendiliğinden değiştirmesin.
- İki kişinin açıklayabileceği küçük değişiklikler yap. Algoritmanın girdisini, çıktısını ve maliyetini Türkçe açıkla. API değişirse iki tarafı birlikte kontrol et.
- Sonuçta rehberin kullandığın son commit'ini ve ilgili bölümü, neyin değiştiğini, testleri ve eksikleri kısaca bildir. Gizli bilgileri ve yerel veritabanını paylaşma.
