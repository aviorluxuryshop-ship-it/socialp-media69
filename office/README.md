# Socialp Media Web Design Office

Kurucuya özel sanal ofis: gece şehrinde Socialp kulesi, passkey ile giriş, "Ofise git", kuleye uçuş, maket ofiste 24 ajan.
Panelde günlük brifing, raporlar, mesajlar, akış ve projeler.

- Canlı adres: https://socialp-office.vercel.app
- Vercel projesi: `socialp-office` (kök dizin `office/`, framework yok, `api/` Node fonksiyonları)
- Veri: Vercel Blob (private) içinde tek JSON belge, `office/db.json`
- Ortam değişkenleri: `OFFICE_SECRET` (çerez ve challenge imzası), `BLOB_READ_WRITE_TOKEN` (Blob bağlantısı), `OFFICE_SETUP_CODE` (ilk passkey için tek seferlik kurulum kodu), isteğe bağlı `OFFICE_RP_ID` / `OFFICE_ORIGIN` (varsayılan `socialp-office.vercel.app`)
- Giriş: şifre yok, passkey (WebAuthn) var. İlk passkey yalnızca kurulum koduyla oluşturulur; kod Vercel proje ayarlarında durur ve ilk passkey oluşunca işe yaramaz. Sonraki cihazlar ofisin içinden, Kurucu kartındaki "passkey ekle" ile eklenir.
- Passkey'ler `office/passkeys.json` blob'unda durur (açık anahtar ve sayaç; `db.json`'da değil).
- Passkey'ler üretim adresine bağlıdır; önizleme (preview) adreslerinde giriş çalışmaz.

## Yayına alma

Vercel MCP ile: `create_deployment`, proje `socialp-office`, `target: production`,
`gitSource: { type: "github", org: "aviorluxuryshop-ship-it", repo: "socialp-media69", ref: "<dal>" }`,
`projectSettings: { framework: null, rootDirectory: "office" }`.

## API

Tüm istekler JSON. Kimlik: passkey girişinden sonra verilen oturum çerezi (kurucu). Çerezsiz `/api/state` ve `/api/write` 401 döner; başka sohbetler ofise okuyup yazamaz.

| Yol | Yöntem | İş |
|---|---|---|
| `/api/passkey` | GET | Passkey kayıtlı mı `{ registered, setupReady }` |
| `/api/passkey` | POST `{ action: register-options, setupCode? }` | Kayıt seçenekleri (ilk kayıt kodla, sonrakiler oturumla) |
| `/api/passkey` | POST `{ action: register-verify, response, name? }` | Kaydı doğrular, çerez verir |
| `/api/passkey` | POST `{ action: login-options }` / `{ action: login-verify, response }` | Passkey ile giriş, çerez verir |
| `/api/login` | DELETE | Çıkış |
| `/api/state` | GET | Tüm ofis verisi `{ who, db }` |
| `/api/whoami` | GET | Kim sayıldığını söyler |
| `/api/write` | POST `{ op, data }` ya da `{ ops: [{ op, data }] }` | Yazma |

### İşlemler (`op`)

| op | Kim | data |
|---|---|---|
| `activity.add` | ajan | `agent, title, detail?, project?, link?, session?, status?` |
| `report.add` | ajan | `agent, period (gunluk/haftalik/aylik/ozel), scope (genel/instagram/tiktok/web/reklam), title, summary, body (markdown), metrics: [{label, value, delta?}], session?` |
| `report.update` | ajan | `id, title?, summary?, body?, metrics?` |
| `metrics.set` | ajan | `platform (instagram/tiktok/...), period, handle?, values: { "İzlenme": "48,2B", ... }` |
| `project.upsert` | ajan | `id, name, url?, status (canli/gelistiriliyor/hata/beklemede), note?, kind?, session?` |
| `agent.set` | ajan | `agent, status (idle/working/done/blocked), note` |
| `inbox.add` | kurucu, ajan | `text, agent?, ref? { type: activity/report/project, id }` |
| `inbox.update` | kurucu, ajan | `id, status? (yeni/iletildi/yapiliyor/tamam/arsiv), reply?, session?, agent?, step? { agent, status: bekliyor/yapiliyor/tamam, note? }` |
| `chat.add` | kurucu, ajan | `text, agent? (ajan konuşursa), to?, replyTo?` — selamlaşmaya anında otomatik cevap gelir |
| `founder.name` | kurucu | `name` |

Kurucunun yazdığı not, `agent` verilmezse anahtar kelimeye göre bir ajana ya da küçük bir ekibe gider (`lib/roster.js`, `routeTeam`). Ekip işinde `agents` ve sıralı `steps` olur; adımlar birbiri ardına yapılır, biri bitmeden sonraki başlamaz. Selamlaşma (`greetingKind`) iş değil sohbettir ve `chat`'e gider.
Not bir işe (`ref`) yazıldıysa o işi yapan sohbetin `session` adresi mesaja kopyalanır; Postacı görevi notu o sohbete iletir.

### Örnek

```bash
curl -s -X POST https://socialp-office.vercel.app/api/write \
  -H 'content-type: application/json' \
  -d '{"op":"activity.add","data":{"agent":"editor","title":"Melopee reels kurgusu bitti","project":"melopee-nail-studio","session":"https://claude.ai/code/session_..."}}'
```

(Çerezsiz bu istek 401 döner.)

## Ajanlar

`lib/roster.js`: kurucu, yönetici asistanı; içerik stüdyosu (referans, kanca, senaryo, caption); kurgu odası (editor, ses, renk, kalite);
tasarım (karusel, kapak, gorsel); sosyal medya (planlayici, istatistik, trend, dm); web stüdyosu (webtasarim, webgelistirici, sitebekcisi);
satış ve reklam (teklif, musteri, reklam); gece vardiyası (gecevardiyasi, arsivci).

## Kaynaklar

- Kule cephe dokuları: ambientCG.com, Facade001 ve Facade006 (CC0).
- Duvardaki fotoğraflar: Socialp Media'nın kendi galerisi (`SOCİALP GALERİ`).
