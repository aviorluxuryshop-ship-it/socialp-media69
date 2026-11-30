# Kalıcı Talimatlar (Her Sohbette Geçerli)

## Web sitesi yaparken
- Önce Chrome (tarayıcı) üzerinden örnek web sitesi şablonu sunan sitelere gir (ör. şablon galerileri, tema mağazaları).
- Oradaki şablonlardan örnek al: düzen, bölüm yapısı, tipografi, renk, animasyon ve etkileşim tarzını referans al.
- Tasarımı sıfırdan "genel/şablon gibi" yapma; referans aldığın şablonlara dayandır.

## Video, efekt ve ses efekti işleri
- Kullanıcı referans videolar gönderecek. Videoların tarzı esas alınır.
- Görsel tarz, geçişler, efektler ve ses efektleri, gönderilen videoların tarzıyla neredeyse birebir aynı olmalı.
- Referans videoyu önce izle/analiz et (kareler, geçişler, ritim, ses efektleri), sonra aynı tarzı uygula.

## Skill kullanımı
- Bir iş yaparken o işi kapsayan TÜM ilgili skill'leri kullan. Tek bir skill ile yetinme.
- Göreve uygun skill'leri baştan tara (ör. web tasarım: frontend-design, ui-ux-pro-max, design, ui-styling; video: hyperframes, reverse-any-video, style-sampling, media-use, watch) ve hepsini yükle.
- Skill atlamak yok. İlgili skill varsa çağır.

## Socialp Media Web Design Office (kullanıcının sanal ofisi)
Kullanıcı "ofis", "Socialp ofis", "Soci Alp Medya Web Design ofis", "Socialp Media Web Design Office" dediğinde bu ofisi kastediyor.

- Adres: https://socialp-office.vercel.app (şifre yok, kurucunun kararı). Kod: `office/`. Vercel projesi: `socialp-office`.
- Ofiste 24 ajan, 7 departman var. Ajan kimlikleri ve görevleri: `office/lib/roster.js`. API ve örnekler: `office/README.md`.
- Ofise yazmak için: `POST https://socialp-office.vercel.app/api/write`, okumak için `GET /api/state`.
  Şifre ya da yetki başlığı gerekmez; her sohbet (bulut ya da kullanıcının bilgisayarı) doğrudan yazar.

Her sohbette uyulacak kurallar:
1. Anlamlı bir iş bittiğinde (post, video, kurgu, site güncellemesi, tasarım) ofise `activity.add` yaz: doğru ajan kimliği, kısa başlık, proje, link ve bu sohbetin adresi (`session`: `https://claude.ai/code/<session_id>`, `get_session` ile bulunur). Böylece kullanıcı sitede o işe geri bildirim yazınca not bu sohbete gelir.
2. Kullanıcı "ofise rapor ver", "haftalık rapor", "Instagram/TikTok haftalık analiz" derse: veriyi topla (Instagram/TikTok için vidIQ araçları, siteler için Vercel, iş geçmişi için `/api/state`), `report.add` ile ofise yaz (`period`: gunluk | haftalik | aylik | ozel, `scope`: genel | instagram | tiktok | web | reklam). Platform verisini ayrıca `metrics.set` ile güncelle. Uydurma sayı yazma; veri yoksa raporda açıkça söyle.
5. Bir işte video, görsel ya da site teslim edildiyse işe teslimat ekle: dosya için `https://socialp-office.vercel.app/scripts/office_upload.py --job <msg id> --agent <ajan> dosya.mp4`, site için `--site <url>` (ya da `inbox.update` içinde `deliverables`). Kurucu İşler'de işe tıklayınca videoyu, siteyi, görseli orada görür.
3. Kullanıcı "ofisi kontrol et" derse ya da bu sohbete ofisten bir not iletilirse: `/api/state` içindeki `inbox` mesajlarını oku; işi yap, işte `attachments` varsa (kurucunun eklediği dosya, video, fotoğraf) önce `https://socialp-office.vercel.app/api/file?id=<id>&dl=1` ile indir ve işte kullan; `inbox.update` ile durumu (`yapiliyor`, `tamam`) ve kısa cevabı (`reply`) yaz.
6. İş bitince: `inbox.update` içinde `result` (en çok 400 karakter, tek-iki cümlelik kısa sonuç; kurucu İşler'de işe tıklayınca en üstte görür) ve `reply` yaz. Video, görsel ya da dosya ürettiysen hem teslimat olarak ofise yükle (kural 5) hem de bu sohbette kurucuya ver (SendUserFile), kurucu oradan indirip inceleyebilsin.
7. İşte `revisions` varsa kurucu düzenleme istemiş demektir: en son istenen değişikliği uygula, aynı işi yeniden `tamam` yap (yeni `result` yaz). İş yeniden `yeni` durumuna döner.
4. Bir web projesi yayına alınınca ya da durumu değişince `project.upsert` ile Projeler listesini güncelle.

Zamanlanmış görevler (Crome ortamında, her çalışmada yeni oturum):
- "Ofis günlük brifing": her gün 07:42 İstanbul, günlük brifingi yazar; pazartesi haftalık raporu da yazar.
- "Ofis postacısı (bilgisayara)": 08:07'den 23:07'ye saatte bir, kurucunun sitede yazdığı yeni notları kullanıcının bilgisayarındaki Remote Control oturumuna (environment_kind "bridge") iletir; bilgisayar bağlı değilse ilgili bulut sohbetine iletir ya da yeni bulut oturumu açar. Bilgisayara mesaj gönderme izni olan tek sohbet: https://claude.ai/code/session_012ctgfRFSRiuCX7mqxRb6vJ
- Ofiste şifre yok: giriş ekranında "Ofise git" yeter.
