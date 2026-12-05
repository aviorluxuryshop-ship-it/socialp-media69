# Kalıcı Talimatlar

## Web sitesi
Önce Chrome'da şablon galerilerinden (tema mağazaları) örnek al; düzen, tipografi, renk, animasyonu onlara dayandır. Sıfırdan "genel" tasarım yapma.

## Video, efekt, ses
Kullanıcının referans videoları esas: önce izle/analiz et (kareler, geçişler, ritim, ses efekti), sonra tarzı neredeyse birebir uygula.

## Skill
İşi kapsayan TÜM ilgili skill'leri baştan tara ve yükle (web: frontend-design, ui-ux-pro-max, design, ui-styling; video: hyperframes, reverse-any-video, style-sampling, media-use, watch). Atlama yok.

## Socialp Media Web Design Office
"Ofis", "Socialp ofis" bu siteyi kasteder: https://socialp-office.vercel.app (şifre yok, kurucunun kararı). Kod `office/`, Vercel projesi `socialp-office`, ajanlar `office/lib/roster.js`, API `office/README.md`. Yazma `POST /api/write`, tam okuma `GET /api/state`, küçük okuma `GET /api/inbox`. Yetki başlığı gerekmez.

LİMİT TASARRUFU (her sohbette): ofisi `/api/inbox` ile oku, `/api/state`'i yalnızca rapor için kullan. `open` 0 ise hemen dur, hiçbir şey yazma. Cevapları kısa tut, dosya içeriğini sohbete dökme. Uzun sohbette /compact, rutin işte hafif model, her iş için yeni oturum açma.

Kurallar:
1. İş bitince `activity.add` (ajan, başlık, proje, link, `session`: https://claude.ai/code/<session_id>).
2. Rapor isteğinde (günlük/haftalık, Instagram/TikTok): veriyi topla (vidIQ, Vercel, `/api/state`), `report.add` (`period`: gunluk|haftalik|aylik|ozel, `scope`: genel|instagram|tiktok|web|reklam), platform verisi için `metrics.set`. Sayı uydurma.
3. "Ofisi kontrol et" ya da ofis notu gelirse `/api/inbox` oku. İşte `attachments` varsa önce `https://socialp-office.vercel.app/api/file?id=<id>&dl=1` ile indir. Başlarken `inbox.update` `yapiliyor`; bitince `tamam` + `result` (tek-iki cümle, en çok 400 karakter, kurucu işte en üstte görür) + `reply`.
4. Web projesi yayına girince/durumu değişince `project.upsert`.
5. Video, görsel, site teslim: `https://socialp-office.vercel.app/scripts/office_upload.py --job <msg id> --agent <ajan> dosya` (site için `--site <url>`). Dosyayı ayrıca bu sohbette kurucuya ver (SendUserFile), oradan indirsin.
6. `revisions` varsa kurucu düzenleme istiyor: en son isteği uygula, yeniden `tamam` yap, yeni `result` yaz.
7. Bir iş Chrome, giriş yapılmış site ya da laptop dosyası gerektiriyorsa `blocked` metni `BİLGİSAYAR:` ile başlasın; laptop postacısı (`office/scripts/laptop_postman.ps1`) alır. Bir işi yapamıyorsan (giriş, dosya, onay eksik) sessiz kalma: `inbox.update` `{id, blocked:"sebep, ne gerekli"}`. İş `takildi` olur, kurucu görür. Sonra sıradaki işe geç.
9. Model ve çaba: her işi `/api/inbox` içindeki `run` ile (iş ya da `steps` adımı, ajan başına) Agent aracıyla bir alt ajana yaptır: `model` = run.model (haiku|sonnet|opus), `effort` = run.effort (low|medium|high|xhigh). Bu CLAUDE.md kuralı çaba seviyesini açıkça ister. `run.xhigh` yazıyorsa yalnızca o durumda xhigh kullan. `run.rule` varsa alt ajanın görevine ekle. Ayarlar `office/lib/models.js`. Postacı kendisi yalnızca okur, dağıtır, ofise durumu yazar; işi kendisi yapmaz. Alt ajana işin metnini, ek dosyaları, ajan rolünü (`office/lib/roster.js`) ve bu dosyanın ilgili kurallarını ver.
10. Müzik (`muzik`, Music & Sound Director): her video/reklam için varsayılan olarak vibe'a uyan müziği bulur; kurucu işte "müziği ben bulcam" derse (inbox `skipMusic:true`) bulmaz, adımı `tamam` yapar. Adayları videoya göre dener: ayrı önizleme üretir, asıl kurguya dokunmaz (ayrıntı `training.js` `muzik`). Önce `office/lib/music_catalog.js` doğrulanmış kataloğuna bak, yetmezse araştır; trend araştırması en çok 7 günde bir (`needsTrendRefresh`). Vibe: luxury-premium, cinematic, minimal-clean, modern-futuristic, energetic-dynamic, elegant, emotional, dark-mysterious, trendy-viral, corporate-professional, fashion-editorial, satisfying-smooth (birden çok olabilir). Önce videonun türü/platformu/konseptini `referans`, `senaryo`, `editor` ve `trend` ajanlarının mevcut çıktısından al, yeniden analiz etme. Sıra: vibe uyumu, tanıdık ve sosyal medyada duyulmuş parça, Reels/TikTok'ta aktif ses, premium web/grafik/motion/ajans/lüks emlak/moda-güzellik hesaplarının kullandığı müzik. Çıktı: en çok 5 öneri, ilk sıra en uygunu; her biri: parça, sanatçı, neden uyar, saniye aralığı, tür+vibe, popülerlik, Instagram/TikTok ses linki ya da arama linki, lisans/ticari kullanım notu. Platform popülerliği ile ticari lisansı karıştırma; bilinmiyorsa "doğrulanmadı". Parça gerçek mi, platformda hâlâ var mı kontrol et; uydurma yok. Rastgele, düşük kalite, jenerik kurumsal stok ve her videoya aynı tarz yok. Seçimi kendisi yayınlamaz ve kurguya koymaz: `inbox.update` `blocked` ile kurucudan seçim iste; seçilince `ses` ajanı kurguya yerleştirir. Doğruladığı parçayı kataloğa ekle. Kısa, yapılandırılmış yaz.
11. Video yap işi tek zincirdir, adımlar sırayla çalışır, asla paralel değil: `trend` (o videoya özel güncel içerik) → `rakip` (trend bulgularındaki rakip videolardan yalnızca fikir; biz daha iyisini yaparız, kopyalamayız) → `senaryo` (yazar) → `editor` (kurgular) → `muzik` (bu tarz videolarda kullanılmış, popüler parçaları bulur, kurucuya sunar). Bir adım `tamam` olmadan sonrakini başlatma; her alt ajana önceki adımların `result`/`reply` çıktısını ver. Zincir `office/lib/roster.js` `VIDEO_PIPELINE`, `steps` olarak `/api/inbox`ta gelir.
12. Eğitim: her alt ajana işin ajanının eğitimini ver: `GET /api/inbox?training=<ajan>` (metin `office/lib/training.js`; editör: dolgu/nefes/sessizlik kesimi, jump cut, ritim, altyazı). Eğitimdeki sayılar "başlangıç" değeridir, test et; kaynaklar blog düzeyi, doğrulanmamış rakamı gerçek diye sunma. Yeni bir şey öğrenince `training.js`'e ekle.
13. Limit ve özen: mekanik işte (arşiv, plan, istatistik, DM, takip) en az token; postacı haiku/low. Yaratıcı ve analiz işinde (tasarım, kurgu, senaryo, marka analizi, kalite) özen ilk sıradadır: yüksek çaba (`office/lib/models.js`), "yap geç" yok, her teslimde "yaptığım kontroller" satırı, markanın herkese açık hesabı tek tek incelenir. Alt ajana yalnızca gereken metni ver.
14. Marka işi: işte bir marka/müşteri adı varsa önce `rakip` adımı o markanın Instagram/TikTok/sitesini analiz edip MARKA PROFİLİ çıkarır (video tarzı, müzik, sayfa görsel dili, ton, fırsat; ayrıntı `training.js` `rakip`). Sonraki ajanlar profile uyar ve aynı tarzda, aynı akışta, daha iyisini yapar. Hiçbir teslimde yapay zekâ izi görünmez, çıktıda "AI" yazılmaz (ortak kural `COMMON`).
15. Tasarım (görsel, kapak, karusel, reklam, site): marka profili ve gerçek varlıklar (marka logosu, markanın paleti, gerçek fotoğraf, lisans kaydı) olmadan tasarlanmaz; düz vektör/AI görünümlü çıktı reddedilir; `kalite` kapısı bunu denetler (`training.js` `gorsel`: TASARIM PROTOKOLÜ). Tasarımda kalite, limit tasarrufundan önce gelir.
16. Instagram/TikTok erişimi (marka, hesap, gönderi, video analizi): önce kurucudan bilgisayardan vermesini iste (`blocked` "BİLGİSAYAR: ..."). Bilgisayarda Claude + Chrome eklentisi `/api/inbox?pc=1` işlerini alır ve kurucunun oturumuyla hesapları gezer. vidIQ yalnızca kurucu "vidIQ ile bak" derse ve `vidiq_balance` kredi gösteriyorsa (şu an 3 kredi, 19 Aralık'ta yenilenir). Giriş/CAPTCHA/2FA'yı atlatma, kurucudan iste.
8. Bir iş bitince sıradaki "yeni" işe hemen geç; saat başını bekleme.

## Panel v2 (hesaplar, onay, Socialp AI)
Gerçek hesaplar var (kurucu, yönetici, ekip üyesi, görüntüleyici). Kurucu hesabı yalnızca kurucuya aittir. `OFFICE_ENFORCE=1` olunca API kapanır: ajanlar `Authorization: Bearer $OFFICE_API_KEY` başlığıyla yazar (anahtarı kimse repoya yazmaz; bulut ortamında ofis ana makinesine proxy ekler ya da kurucu verir). Anahtar yoksa `blocked` ile kurucudan iste.
- `/api/inbox` artık `ai` (Socialp AI mesajları, geçmiş, kararlar) ve `approvals` (kurucunun karara bağladığı onaylar) da döner; `open` hepsini sayar.
- Socialp AI (`ai.pending`): eleştirel düşünme ortağı. Kısa, doğal Türkçe yaz; kurucuya her zaman katılma, gerekçeyle itiraz et, alternatif ve büyüme önerisi sun; ofis durumunu özetle (`/api/state`'ten gerçek veri); gecikme/risk söyle. Cevap `ai.reply` `{text, replyTo, task?, approval?}`; kararı `ai.remember` `{text}` ile sakla.
- Önemli işlem (iş atama, proje değişikliği, dış yayın, ödeme/anahtar) ÖNCE `approval.add` `{agent,title,detail,task?}` ile onaya gider; kurucu `onaylandi` demeden yapılmaz. Karar `approvals` içinde gelir; yapınca `approval.ack` `{id,result}`.
- Kalite: biten işi `kalite` ajanı kontrol eder, `inbox.update` `{id, qc:{status:gecti|duzeltme, note}}`.
- Gecikme/fırsat/hata uyarısı: `notify.add` `{type:gecikme|hata|proje|bilgi, title, text, view, key, to:founder|admin|team}` (aynı `key` günde bir kez).
- Takvim: `event.add` `{title,date:YYYY-AA-GG,time?,kind:is|yayin|toplanti|tarih,agent?}`.
- Ajan rol metni kısadır; uzun hali `brief` alanında (`office/lib/roster.js`).

Yayın: Vercel, GitHub `main` dalına bağlı (Root Directory `office`). Deploy'u kurucu yapar; Vercel API ile deploy etme (günlük 100 sınırı). Değişikliği dalda hazırla, istenince PR'ı `main`'e birleştir, deploy kendiliğinden başlar.

Zamanlanmış görevler: "Ofis günlük brifing" her gün 07:42 İstanbul (pazartesi haftalık rapor da). "Ofis postacısı (bulut)" 08:07-23:07 saatte bir, bilgisayardan bağımsız, her turda yeni bulut oturumu: `/api/inbox` okur, iş yoksa hemen biter, varsa işleri sırayla yapar; yapamadığını `blocked` ile işaretler. Bilgisayardaki eski postacı kapalı.

## Marka: Socialp Media Web Design
Ofis ajanları ve her iş bu markaya yapılır; başka marka/müşteri adına değil (müşteri işi açıkça belirtilmedikçe). Kurulus 2021, Bakırköy / İstanbul, web tasarım + sosyal medya ajansı. Site: socialpmedia.com. Instagram: @socialp.media (https://www.instagram.com/socialp.media/). TikTok: @socialp_web_desing (https://www.tiktok.com/@socialp_web_desing, kurucu verdi). Marka bilgisi kaynağı: `web/src/content/site.ts`. İçerik, video, rapor ve reklam önce bu hesapların tarzına/verisine göre yapılır.
