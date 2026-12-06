# Socialp Ofis: tek sayfa özet (ajanlar önce bunu okur)

Kaynak her zaman depo `main`. Ayrıntı CLAUDE.md, bu dosya kısa harita.

## Nerede ne var
- Ajan listesi, rol, anahtar kelime, video zinciri: `office/lib/roster.js`
- Ortak kurallar + zanaat eğitimi: `office/lib/training.js` (`COMMON`, `TRAINING`)
- Skill haritası: `office/lib/skills.js` (iş başında Skill aracıyla yüklenir)
- Model/çaba: `office/lib/models.js`
- Akademi (prompt sürümleri, puan, sınav, öğrenme önerisi): `office/lib/academy.js`, `office/lib/academy/`
- Ortak zekâ (hafıza, geri bildirim, öz değerlendirme, danışma, araştırma, trend): `office/lib/brain.js`
- API: `office/api/*` (en çok 12 fonksiyon; yeni uç eklenmez, mevcut dosyaya işlem eklenir)

## İş akışı (tek yol)
1. Postacı `/api/inbox` okur. `open` 0 ise durur.
2. Her işte ajanlar SIRAYLA çalışır, aynı anda değil: `steps` sırası, yalnızca `next` ajanı. Video zinciri: trend → rakip → senaryo → editör → müzik.
3. Alt ajan önce işi 3-5 satırda eleştirir (`critique`), eksikse `blocked`.
4. Alt ajana verilen talimat: `GET /api/inbox?training=<ajan>&user=<sahip>` = master + uzmanlık + zanaat + skill listesi + ortak zekâ kuralı + onaylı öğrenmeler + hafıza + trend + kişi profili.
5. Önizleme önce: hiçbir şey hemen yayınlanmaz; `blocked` "önizleme hazır, onay bekliyor".
6. İş bitince: `inbox.update tamam` + `result`, öz değerlendirme (`selfeval`), gerekirse `learn` önerisi.
7. Kullanıcı yıldız verir → `rate` → sorumlu ajanların geri bildirim hafızasına ders yazılır.

## Hafıza (7 kategori, yetkiye göre)
kurum, marka, ekip: herkese. meslek: o ajana. kullanıcı, geri bildirim, görev: yalnızca sahibinin işinde. Marka standardı kurucu onayı olmadan değişmez (Onay Kutusu). Düzeltme eski sürümü saklar, her değişiklik kayıt altındadır. Panel: Ajanlar > Hafıza (kurucu).

## Geri bildirim
Tek puan genellenmez: 1 sinyal = zayıf, 2 = tekrar, 3+ = güçlü tercih. Puan notundan sorumlu ajanlar çıkarılır (müzik→Music Director, geçiş/ritim→Editör...).

## Danışma
İş + ajan çifti başına en çok 2 talep, tek yanıt, sonra kapanır. Anlaşmazlık `approval.add` ile kurucuya gider. Sohbet yok.

## Araştırma
En az 2 farklı kaynak; kalite ajanı/kurucu onaylamadan üretimde kullanılmaz; eski bilgiyle çelişirse eski "eski" işaretlenir.

## Trend Avcısı
Her 2 günde bir (postacı turu `routine` görevi): nişe göre kaynaklı 5-10 madde → `trend-add`. Video, görsel, kapak, karusel, caption, senaryo, kanca, müzik, ses, renk, reklam, planlayıcı, web tasarım, referans, rakip ajanları son özeti prompta alır (6 günden eskiyse "ESKİ" işaretli).

## Gelişim
Seviye (gelisiyor/orta/ileri/uzman) yalnızca ≥5 puan + ≥3 kalite kontrolü varken hesaplanır; puan ortalaması, kalite geçme oranı, sınav, eğilim, tekrarlayan hata, iş birliği birlikte. Veri yoksa "yok".

## Sınırlar
- Vercel API ile deploy yok (günde 100); kurucu deploy eder.
- Gerçek veri yoksa sayı/puan uydurma. Marka dışı iş yok.
- Gizlilik: özel iş yalnızca sahibine; üye anahtarı yalnızca kendi işine yazar.
