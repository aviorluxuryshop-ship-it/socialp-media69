# Kendi ofisini kur (ekip üyesi)

Her üye kendi ofisini kendi hesaplarında çalıştırır. Kurucunun hesabı ve limiti kullanılmaz.

**Zorunlu tek şey: kendi Claude hesabı.** Claude'u bağlayınca iş Claude'un içinde yapılır. Claude zaten GitHub'a bağlıysa ayrıca Git bağlamak gerekmez.

**Yayın yeri üyeye kalmış.** Vercel, Wix, GitHub Pages, Netlify, kendi sunucusu ya da başka bir yer. Ajanlar üyenin profilindeki "Yayın yeri" alanına bakar ve yalnızca orayı kullanır, başka yer önermez.

Ofis panelinin kendisi (Node API ve veri deposu) çalışmak için Node çalıştıran bir yer ister (Vercel, Netlify, kendi sunucu). Wix gibi sadece site yayınlayan yerlerde panel çalışmaz; panel için ayrı bir host seç. Üyenin müşteri siteleri ise istediği yerde yayınlanabilir.

Kurulum:
1. Depoyu (ya da kopyasını) istediğin yere al. GitHub şart değil.
2. Paneli bir Node host'a kur: kök `office/`, ortam değişkenleri `OFFICE_SECRET`, `OFFICE_FOUNDER_EMAIL` (kendi e-postan), `OFFICE_FOUNDER_CODE`, `OFFICE_API_KEY`, `OFFICE_ENFORCE=1`; veri için Blob uyumlu depo (Vercel'de Storage > Blob).
3. Sitede kendi hesabını kur (`/api/auth?a=setup`).
4. Kendi Claude hesabında zamanlanmış görev ("Ofis postacısı"): saatte bir `GET <kendi-site>/api/inbox`, başlık `Authorization: Bearer <OFFICE_API_KEY>`. Kurallar: deponun `CLAUDE.md` dosyası.
5. Instagram/TikTok işleri: kendi bilgisayarındaki Chrome + Claude eklentisi (`/api/inbox?pc=1`), kendi oturumunla.

Ekiple paylaşılan sohbet ve işler ortak merkezde buluşur (sonraki aşama).
