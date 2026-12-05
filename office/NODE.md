# Üye postacısı (kendi Claude hesabınla çalış)

Tek site var (kurucunun Vercel'i). Her üyenin kendi özel paneli, işleri, hesapları ve profili vardır; yalnızca Ekip bölümü (sohbet, arama, paylaşılan işler) ortaktır. Ayrı site, ayrı Git ya da ayrı Vercel kurmak gerekmez.

İlk girişte panel "Sadece görüntüleyeceğim" mi "İş vereceğim" mi diye sorar. İş vereceğim dersen iki kısa ekran çıkar (Claude bağlama, Claude in Chrome kurma), her biri "Yaptım" ve "Emin misin? Evet" ile biter. İş vermek yalnızca bilgisayardan yapılır. Sonradan Profilim > Kurulum'dan tekrar açılır.

İşlerin kimin limitinden çalışacağı postacıya bağlıdır:
1. Kurulum ekranında Anahtar oluştur.
2. Çıkan talimatı kendi Claude hesabında saatlik zamanlanmış görev olarak ver. Görev yalnızca senin işlerini okur (`mk_...` anahtarı) ve kendi Claude'unda çalışır.
3. Kurucunun postacısı üye işlerine dokunmaz, kurucunun limiti harcanmaz.

Anahtar yalnızca senin işlerini okur ve günceller, `/api/state`'i okuyamaz. Kaybedersen panelden yenile ya da sil.

Yayın yeri: işi yapan Claude hesabında hangi araç bağlıysa (Vercel, Wix, GitHub, Netlify…) ajan onu kullanır.
Instagram/TikTok işleri: kendi bilgisayarındaki Chrome + Claude eklentisi, kendi oturumunla.
