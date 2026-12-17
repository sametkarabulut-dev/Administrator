# Kış Kalkanı için ortak çalışma kuralı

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
