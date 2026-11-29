# Socialp Media Web Design Office

Kurucuya özel sanal ofis: gece şehrinde Socialp kulesi, şifreli giriş, kuleye uçuş, maket ofiste 24 ajan.
Panelde günlük brifing, raporlar, mesajlar, akış ve projeler.

- Canlı adres: https://socialp-office.vercel.app
- Vercel projesi: `socialp-office` (kök dizin `office/`, framework yok, `api/` Node fonksiyonları)
- Veri: Vercel Blob (private) içinde tek JSON belge, `office/db.json`
- Ortam değişkenleri: `OFFICE_PASSWORD` (ilk giriş şifresi), `OFFICE_SECRET` (çerez imzası), `BLOB_READ_WRITE_TOKEN` (Blob bağlantısı), isteğe bağlı `OFFICE_AGENT_TOKEN`
- Şifre: kurucu ofiste kendi kartından (Kurucu) değiştirir. Yeni şifre `office/auth.json` blob'unda scrypt özeti olarak durur ve `OFFICE_PASSWORD`'ün yerine geçer.

## Yayına alma

Vercel MCP ile: `create_deployment`, proje `socialp-office`, `target: production`,
`gitSource: { type: "github", org: "aviorluxuryshop-ship-it", repo: "socialp-media69", ref: "<dal>" }`,
`projectSettings: { framework: null, rootDirectory: "office" }`.
Şifre ofisin içinden değiştirilir (Kurucu kartı). Değişince Claude ortamındaki `socialp-office.vercel.app` ağ sırrını da aynı şifreyle güncelle.

## API

Tüm istekler JSON. Kimlik:
- Tarayıcı: `/api/login` ile alınan çerez (kurucu).
- Claude sohbetleri: `Authorization: Bearer <ofis şifresi>` (ajan). Bulut oturumlarında bu başlığı ağ proxy'si ekler.

| Yol | Yöntem | İş |
|---|---|---|
| `/api/login` | POST `{ password }` | Giriş, çerez verir |
| `/api/login` | DELETE | Çıkış |
| `/api/state` | GET | Tüm ofis verisi `{ who, db }` |
| `/api/whoami` | GET | Kimlik başlığı geldi mi, hangi biçimde (değeri göstermez) |
| `/api/password` | POST `{ current, next }` | Kurucu şifreyi değiştirir |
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

(Bulut oturumunda `Authorization` başlığını proxy ekler; başka yerde başlığı kendin ekle, şifreyi dosyaya yazma.)

## Ajanlar

`lib/roster.js`: kurucu, yönetici asistanı; içerik stüdyosu (referans, kanca, senaryo, caption); kurgu odası (editor, ses, renk, kalite);
tasarım (karusel, kapak, gorsel); sosyal medya (planlayici, istatistik, trend, dm); web stüdyosu (webtasarim, webgelistirici, sitebekcisi);
satış ve reklam (teklif, musteri, reklam); gece vardiyası (gecevardiyasi, arsivci).

## Kaynaklar

- Kule cephe dokuları: ambientCG.com, Facade001 ve Facade006 (CC0).
- Duvardaki fotoğraflar: Socialp Media'nın kendi galerisi (`SOCİALP GALERİ`).
