# Kinetics Yönetim Paneli (demo)

Kinetics Türkiye için demo yönetim paneli. Statik site, derleme adımı yok. `index.html` açılınca çalışır.

## Bölümler
- **Genel bakış**: bekleyen işler, seçilen dönemde ciro, sipariş, kargo ve ortalama sepet; kanal grafiği.
- **Siparişler**: web sitesi, Trendyol, Hepsiburada ve Amazon siparişleri tek listede. Toplu seçip kargoya hazırlama, iptal, cari hesaba işleme.
- **Kargo**: etiket oluşturma, kargoya verme, teslim takibi.
- **Stok**: kritik ve tükenen ürünler, stok girişi, çıkış ve sayım.
- **Müşteriler**: müşteri kartı, notlar, sipariş geçmişi.
- **Cari hesaplar**: borç ve alacak, ekstre, tahsilat ve fatura girişi.
- **Raporlar**: tarih aralığı ve kanal seçimiyle kargo, ciro ve ürün kırılımları.
- **Pazar yerleri**: bağlantı durumu ve eşitleme. "Eşitle" düğmesi örnek sipariş üretir.
- **Ayarlar**: tema (sistem, açık, koyu), menü durumu, varsayılan kargo, demo verisini sıfırlama.

## Veri
Ürünler `products.json` dosyasından gelir: kinetics.com.tr'deki 127 ürün, ad, fiyat ve görsel.

Siparişler, müşteriler ve cari hareketler örnek veridir:
- İlk açılışta son 180 gün için üretilir.
- Tarayıcıda (`localStorage`) saklanır.
- Her gün bugüne kaydırılır.

Gerçek pazar yeri bağlantısı yoktur.

## Önizleme
Claude önizleme sayfası için şu komutla iskeletsiz bir kopya üretilir:

```
python3 scripts/onizleme_build.py <klasör>
```

Vercel'e yalnızca kurucu "canlıyı al" dediğinde alınır.
