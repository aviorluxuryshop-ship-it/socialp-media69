# Kinetics Türkiye — demo mağaza

Bağımlılıksız statik site (HTML + CSS + JS). Derleme adımı yok.

- `index.html`, `styles.css`, `app.js`: hash yönlendirmeli tek sayfa uygulama
- `data.json`: 8 kategori × 10 ürün, 3 koleksiyon (Slow, Botanica, Sensory), yeni yıl setleri
- `img/`, `video/`: kinetics.com.tr'den alınıp WebP / H.264'e sıkıştırılmış medya

Rotalar: `#/`, `#/kategori/:slug`, `#/urun/:slug`, `#/koleksiyonlar`, `#/koleksiyon/:slug`,
`#/kampanyalar`, `#/egitimler`, `#/ara/:q`, `#/sepet`, `#/odeme`.

Yerel: `python3 -m http.server` (bu klasörde) ve http://localhost:8000

Demo yer tutucuları `app.js` başındaki `DEMO` nesnesinde: ücretsiz kargo eşiği, kargo ve kapıda ödeme ücreti.
Ödeme adımı hiçbir veri göndermez.
