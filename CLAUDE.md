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
7. Bir işi yapamıyorsan (giriş, dosya, onay eksik) sessiz kalma: `inbox.update` `{id, blocked:"sebep, ne gerekli"}`. İş `takildi` olur, kurucu görür. Sonra sıradaki işe geç.
8. Bir iş bitince sıradaki "yeni" işe hemen geç; saat başını bekleme.

Zamanlanmış görevler: "Ofis günlük brifing" her gün 07:42 İstanbul (pazartesi haftalık rapor da). "Ofis postacısı (bilgisayarda)" 08:07-23:07 saatte bir `/api/inbox` okur, iş varsa bilgisayardaki Remote Control oturumuna (bridge) iletir; bilgisayara mesaj izni olan tek sohbet: https://claude.ai/code/session_012ctgfRFSRiuCX7mqxRb6vJ

## Token Tasarrufu (kurucu yetkisi, tüm sohbetler)
Amaç: haftalık limit yetsin. Her sohbette geçerli.
1. Cevap kısa. Dosya/log/çıktı sohbete dökme; yalnızca sonucu yaz.
2. Aramada Grep/Glob kullan, büyük dosyayı komple okuma (offset+limit). Aynı dosyayı tekrar okuma.
3. Bağımsız araç çağrılarını tek turda paralel yap. Gereksiz alt ajan (Agent) açma.
4. MCP/araç şemalarını yalnızca gerektiğinde yükle (ToolSearch). Kullanılmayan MCP, bağlayıcı, skill yükleme; skill'i yalnızca işe uyuyorsa çağır.
5. Uzun sohbet = pahalı: ~30-40 mesajda ya da konu değişince /compact öner; yeni iş için yeni oturum aç, ama gereksiz oturum açma.
6. Önemli karar/bilgiyi sohbette tekrarlama; `notes/` altında MD dosyasına yaz (ör. `notes/<konu>.md`), sonraki sohbet oradan okusun. Sohbet sonu: kalıcı bilgi MD'ye, sohbet temiz.
7. Rutin işte hafif model (Haiku/Sonnet), zor işte Opus. Düşünme eforu düşük başlat.
8. Ofis: yalnızca `/api/inbox`; `open` 0 ise dur. `/api/state` yalnızca rapor.
9. Büyük çıktı veren komutları `| head`, `--stat`, `-q` ile sınırla. Medya/log dosyasını okuma, özetle.
10. Geçmiş sohbetleri silme/kısaltma yetkisi bu oturumda yok (claude.ai sohbet geçmişine araç erişimi yok). Kurucu elle siler; eski sohbet önemliyse "MD'ye özet yaz" iste.
