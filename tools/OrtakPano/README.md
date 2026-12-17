# Ortak Pano

İki Windows bilgisayarı aynı özel Wi-Fi ağına bağlayın. Her iki tarafta da `Calistir.cmd` dosyasını açın. Araç .NET Framework 4.8 ve 64 bit Windows içindir. Kış Kalkanı sunucusuna bağlanmaz.

1. Herkes diğer bilgisayarın uygulamasında görünen IPv4 adresini girer.
2. Gönderen **Metin gönder**, ardından alıcı **Metin al** seçer. Kullanılan port TCP 8092. Gönderenin Windows güvenlik duvarı izni gerekirse yalnızca güvenilen özel ağda kullanın.
3. İki ekrandaki sertifika kodunu yan yana karşılaştırın. Farklıysa iptal edin. Her iki kullanıcı da aktarımı onaylayınca canlı mod başlar.
4. Gönderici metni kopyalar, alıcı Ctrl+V ile yapıştırır. İlk bağlantı öncesindeki pano içeriği aktarılmaz. Alıcıdaki mevcut pano metni değişir. Aktarım tek yönlüdür.
5. **Durdur ve kapat** bağlantıyı sonlandırır. Eşleştirme için 15 dakika vardır. Onaydan sonra süre sınırı yoktur. İki taraftan biri durdurunca veya bağlantı kesilince aktarım biter. Yeniden başlatmak için uygulamayı açın.

Canlı mod, panonun yeni metinlerini 200 ms aralıklarla denetler. Çok hızlı ardışık kopyalamalarda yalnız son metin gidebilir. Bazı uygulamaların özel işaretli verileri ve 256 KiB üzeri metinler atlanır. Şifreler ve özel bilgiler yine de aktarılabilir. Gizli veri kopyalamadan önce kapatın. İşletim sistemlerinin kendi pano geçmişi bağımsızdır. Program metinleri dosyaya kaydetmez ve otomatik başlamaz.
