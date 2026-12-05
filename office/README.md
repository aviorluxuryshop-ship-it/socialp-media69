# Socialp Media Web Design Office

Kurucunun sanal ofisi: gece şehrinde Socialp kulesi, "Ofise git", kuleye uçuş, maket ofiste 24 ajan.
Panelde günlük brifing, raporlar, mesajlar, akış ve projeler.

- Canlı adres: https://socialp-office.vercel.app
- Vercel projesi: `socialp-office` (kök dizin `office/`, framework yok, `api/` Node fonksiyonları)
- Veri: Vercel Blob (private) içinde tek JSON belge, `office/db.json`
- Ortam değişkenleri: `OFFICE_SECRET` (çerez imzası), `BLOB_READ_WRITE_TOKEN` (Blob bağlantısı)
- Şifre yok (kurucunun kararı). Adresi bilen herkes ofisi okuyup yazabilir.

## Yayına alma

Vercel MCP ile: `create_deployment`, proje `socialp-office`, `target: production`,
`gitSource: { type: "github", org: "aviorluxuryshop-ship-it", repo: "socialp-media69", ref: "<dal>" }`,
`projectSettings: { framework: null, rootDirectory: "office" }`.

## API

Tüm istekler JSON. Kimlik başlığı gerekmez:
- Tarayıcı: "Ofise git" `/api/login` ile çerez alır (kurucu).
- Çerezsiz her istek ajan sayılır (Claude sohbetleri, bilgisayardaki oturum).

| Yol | Yöntem | İş |
|---|---|---|
| `/api/login` | POST `{}` | Kurucu çerezi verir |
| `/api/login` | DELETE | Çıkış |
| `/api/state` | GET | Tüm ofis verisi `{ who, db }` |
| `/api/whoami` | GET | Kim sayıldığını söyler |
| `/api/write` | POST `{ op, data }` ya da `{ ops: [{ op, data }] }` | Yazma |
| `/api/upload` | POST `{ name, type, size }` sonra PUT `?id=&part=n` (ham bayt, 4 MB parçalar) | Teslimat dosyası yükler (en fazla 150 MB) |
| `/api/file?id=file_...` | GET (Range destekli) | Yüklenen dosyayı sunar |

### İşlemler (`op`)

| op | Kim | data |
|---|---|---|
| `activity.add` | ajan | `agent, title, detail?, project?, link?, session?, status?` |
| `report.add` | ajan | `agent, period (gunluk/haftalik/aylik/ozel), scope (genel/instagram/tiktok/web/reklam), title, summary, body (markdown), metrics: [{label, value, delta?}], session?` |
| `report.update` | ajan | `id, title?, summary?, body?, metrics?` |
| `metrics.set` | ajan | `platform (instagram/tiktok/...), period, handle?, values: { "İzlenme": "48,2B", ... }` |
| `project.upsert` | ajan | `id, name, url?, status (canli/gelistiriliyor/hata/beklemede), note?, kind?, session?` |
| `agent.set` | ajan | `agent, status (idle/working/done/blocked), note` |
| `inbox.add` | kurucu, ajan | `text, agent?, ref? { type: activity/report/project, id }, attachments? [{ type, url, title, size, mime }]` |
| `inbox.update` | kurucu, ajan | `id, status? (yeni/iletildi/yapiliyor/tamam/arsiv), reply?, session?, agent?, step? { agent, status: bekliyor/yapiliyor/tamam, note? }, deliverables? [{ type: video/image/site/file/link, url ya da file: file_..., title, agent? }]` |
| `chat.add` | kurucu, ajan | `text, agent? (ajan konuşursa), to?, replyTo?` — selamlaşmaya anında otomatik cevap gelir. `attachments` varsa (kurucu) ayrıca iş açılır, `task` alanı işin kimliğidir |
| `founder.name` | kurucu | `name` |

Kurucunun yazdığı not, `agent` verilmezse anahtar kelimeye göre bir ajana ya da küçük bir ekibe gider (`lib/roster.js`, `routeTeam`). Ekip işinde `agents` ve sıralı `steps` olur; adımlar birbiri ardına yapılır, biri bitmeden sonraki başlamaz. Selamlaşma (`greetingKind`) iş değil sohbettir ve `chat`'e gider.
Not bir işe (`ref`) yazıldıysa o işi yapan sohbetin `session` adresi mesaja kopyalanır; Postacı görevi notu o sohbete iletir.

### Teslimatlar (video, site, görsel)

İşler sekmesinde bir işe dokununca o işin teslimatları açılır: video oynatıcı, site önizlemesi, görsel. Üstteki arama kutusu yazılan kelimenin geçtiği işleri öne çıkarır; Video / Site / Görsel filtresi teslimat türüne göre süzer.
Dosya yüklemek için hazır betik: `https://socialp-office.vercel.app/scripts/office_upload.py` (sadece Python standart kütüphanesi):

```bash
python office_upload.py --job msg_xxx --agent editor --title "Restoran reels" video.mp4
python office_upload.py --job msg_xxx --agent webgelistirici --site https://ornek.vercel.app --title "Yeni site"
```

Not: Vercel Blob ücretsiz planda depolama sınırlıdır; büyük videoları sıkıştırıp yükle.

### Örnek

```bash
curl -s -X POST https://socialp-office.vercel.app/api/write \
  -H 'content-type: application/json' \
  -d '{"op":"activity.add","data":{"agent":"editor","title":"Melopee reels kurgusu bitti","project":"melopee-nail-studio","session":"https://claude.ai/code/session_..."}}'
```

(Şifre ya da başlık gerekmez.)

## Ajanlar

`lib/roster.js`: kurucu, yönetici asistanı; içerik stüdyosu (referans, kanca, senaryo, caption); kurgu odası (editor, ses, renk, kalite);
tasarım (karusel, kapak, gorsel); sosyal medya (planlayici, istatistik, trend, dm); web stüdyosu (webtasarim, webgelistirici, sitebekcisi);
satış ve reklam (teklif, musteri, reklam); gece vardiyası (gecevardiyasi, arsivci).

## Kaynaklar

- Kule cephe dokuları: ambientCG.com, Facade001 ve Facade006 (CC0).
- Duvardaki fotoğraflar: Socialp Media'nın kendi galerisi (`SOCİALP GALERİ`).

## Kurucunun eklediği dosyalar

Kurucu sohbette ya da "Ofise yaz" kutusunda ataşla dosya, video, fotoğraf ekleyebilir. Dosyalar `/api/upload` ile yüklenir; iş `inbox` içinde `attachments` alanıyla gelir:

```json
{ "type": "image", "url": "/api/file?id=file_...", "title": "logo.png", "size": 52311, "mime": "image/png" }
```

İşi yapan sohbet dosyayı indirir (yetki gerekmez):

```bash
curl -L -o logo.png "https://socialp-office.vercel.app/api/file?id=file_...&dl=1"
```

## İş sonucu ve düzenleme

- Ajan `inbox.update` ile `result` (kısa sonuç, en çok 400 karakter) yazar; İşler'de işin en üstünde görünür.
- Kurucu işte "Neyi değiştirelim?" kutusuyla düzenleme ister: `inbox.update { id, revise }`. İş `yeni` durumuna döner, `revisions` listesine not eklenir, `result` silinir.
- Teslimatlar İşler'de oynatılır/görüntülenir, dosyalarda "İndir" düğmesi vardır.

## Tasarruf (limit)

- `GET /api/inbox`: ajanlar ve postacı için küçük görünüm. Yalnızca açık işler (`yeni`, `iletildi`, `yapiliyor`, ek ve düzenlemeleriyle) ve cevapsız kurucu sohbeti. `{"open":0,"tasks":[],"chat":[]}` gelirse yapılacak iş yoktur, dur. Tüm `/api/state` yerine bunu oku.
- `/api/state` ETag gönderir; sayfa veri değişmediyse 304 alır.
- İş yapılamıyorsa sessiz kalma: `inbox.update { id, blocked: "sebep" }` işi `takildi` yapar, kurucu sebebi işte görür, cevap yazınca iş yeniden `yeni` olur.


## Yayın

Vercel projesi GitHub `main` dalına bağlı (Root Directory `office`). `main`'e merge edilince deploy kendiliğinden başlar. Ücretsiz planda hesap başına günde 100 deploy sınırı var; küçük değişiklikleri biriktirip tek merge ile yayınla.

## Postacıyı uyandırma (iş gelince)

Kurucu iş yazınca, düzenleme isteyince ya da selam olmayan bir sohbet mesajı atınca `api/write.js` bulut postacısını API tetikleyicisiyle uyandırır (30 saniyede en çok bir kez). Postacı işleri bitirince `/api/inbox`'a yeniden bakar, iş kalmayana kadar sürer. Saatlik zamanlama yedek olarak kalır.

Kurulum (bir kez):
1. claude.ai/code/routines → "Ofis postacısı (bulut)" → ⋯ → Edit → Trigger satırında `+` → **API**. "Fire URL"i kopyala, **Generate token** de, token'ı hemen kopyala (bir kez görünür).
2. Vercel → `socialp-office` → Settings → Environment Variables: `ROUTINE_FIRE_URL` (Fire URL) ve `ROUTINE_FIRE_TOKEN` (token). Production seçili olsun, kaydet.
3. Yeni bir deploy gerekir (env değişkenleri deploy'dan sonra geçerli olur): `main`'e bir commit ya da Deploy Hook.

Bu değişkenler yoksa uyandırma atlanır, saatlik zamanlama devam eder. Token'ı sohbete, repoya ya da koda yazma.

## Bilgisayarı uyanık tutma (isteğe bağlı)

Bilgisayar yalnızca tarayıcı/giriş gerektiren işler için gerekir; diğer işler bulutta yapılır. Windows'ta Claude açıkken uyumasın diye: `powershell -ExecutionPolicy Bypass -File office/scripts/keep_awake.ps1` (Ctrl+C ile durur). Ekran kapanabilir, bilgisayar uyumaz.

## Ajan modelleri

`lib/models.js` her ajanın modelini ve çabasını tutar (haiku | sonnet | opus, çaba low | medium | high | xhigh; hepsi güncel 5.5 sürümü). `GET /api/inbox` her işe `run` (ve ekip adımlarına ayrı `run`) ekler; postacı işi bu model ve çabayla bir alt ajana yaptırır. Ajan kartında "Çalıştığı yapay zekâ" satırı görünür. Değiştirmek için dosyayı düzenle, `main`'e merge et.


## Laptop postacısı

Bulut postacı Chrome/giriş/laptop dosyası gereken işi `blocked: "BİLGİSAYAR: ..."` ile bırakır. Laptop açıkken `powershell -ExecutionPolicy Bypass -File office/scripts/laptop_postman.ps1` her 2 dakikada `GET /api/inbox?pc=1` bakar, bu işleri `claude -p` ile yapar. Laptop kapalı ya da uykudaysa iş bekler.


## Hesaplar ve yetki (panel v2)
- `office/users.json` (özel Blob): scrypt şifre özeti, davetler (yalnızca sha256), roller. Çerez `office_user`, 30 gün, HttpOnly.
- İlk kurulum: `OFFICE_FOUNDER_CODE` ile `/` ekranından kurucu hesabı açılır (bir kez).
- Roller: `founder` (hepsi, Socialp AI, onay, kullanıcı yönetimi), `admin` (Socialp AI hariç her bölüm, hatalar), `member` (İş Ver, takvim, düzenleme isteği), `viewer` (salt okunur). Bölümler kişi başına kurucu tarafından seçilir; veri sunucuda süzülür.
- `OFFICE_ENFORCE=1`: anonim çağrı 401. Ajanlar `Authorization: Bearer $OFFICE_API_KEY`.
- API: `auth` (me, login, logout, setup, invite, accept, profile, users, invite-create, invite-revoke, user-update, user-remove, push-key). `write` yeni op'lar: `approval.add/decide/ack`, `event.add/update/delete`, `ai.add/reply/remember`, `notify.add`, `notif.read`, `push.subscribe/unsubscribe`.
- Web push: `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`, `sw.js`. iPhone'da ancak Ana Ekrana eklenen uygulamada çalışır.
