# Kendi ofisini kur (ekip üyesi)

Her üye kendi ofisini kendi hesaplarında çalıştırır: kendi GitHub'ı, kendi Vercel'i, kendi Claude hesabı. Kurucunun hiçbir hesabı ya da limiti kullanılmaz.

1. GitHub: bu depoyu kendi hesabına fork'la.
2. Vercel: kendi hesabında fork'u içe aktar. Root Directory `office`, framework yok. Storage > Blob oluştur ve projeye bağla.
3. Ortam değişkenleri: `OFFICE_SECRET` (rastgele uzun metin), `OFFICE_FOUNDER_EMAIL` (kendi e-postan), `OFFICE_FOUNDER_CODE` (kendi kurulum kodun), `OFFICE_API_KEY` (rastgele uzun metin), `OFFICE_ENFORCE=1`.
4. Deploy et, sitede kendi hesabını kur (`/api/auth?a=setup`).
5. Kendi Claude hesabında zamanlanmış görev ("Ofis postacısı"): saatte bir `GET <kendi-site>/api/inbox` okur, iş yoksa biter. Başlık: `Authorization: Bearer <OFFICE_API_KEY>`. Kurallar için bu deponun `CLAUDE.md` dosyası.
6. Instagram/TikTok işleri: kendi bilgisayarındaki Chrome + Claude eklentisi (`/api/inbox?pc=1`), kendi hesap oturumunla.

Veri sende kalır. Ekiple paylaşmak istediğin iş ve sohbet, ortak merkeze (ekip hub'ı) ayrıca gönderilir; bu adım `HUB` aşamasıyla eklenir.
