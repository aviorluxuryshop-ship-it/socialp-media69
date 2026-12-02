# Kinetics Yönetim Paneli (demo)

Web sitesiyle aynı adreste çalışır: `/panel/`. Statik, derleme adımı yok.

## Bölümler
- Genel bakış, Siparişler, Kargo, Stok, Müşteriler, Cari hesaplar, Raporlar, Pazar yerleri, Ayarlar.
- **Sipariş ekle** (`#/siparis-ekle`): WhatsApp ve dükkan satışları. Müşteri seç/ekle/kayıtsız, ürün ara, adet ve fiyat, indirim, ödeme yöntemi ve alınan tutar. Stok düşer, cari hesaba satış ve tahsilat yazılır; kalan tutar borç kalır. Elden teslim veya kargo seçilir.
- **Ürün ekle** (`#/urun-ekle`) ve düzenle: ad, kategori, fiyat, stok, açıklama, görsel. "Web sitesinde yayınla" ile site ürün listesine düşer.
- **Kargo**: yalnızca Aras Kargo ve Trendyol Express.

## Web sitesi entegrasyonu
Panel ve site aynı adreste olduğu için tarayıcı depolamasını paylaşır:
- `kn_catalog`: panelden eklenen ürünler, fiyat/yayın değişiklikleri ve stok adetleri. Site açılırken okur, açık site sekmesi de anında günceller.
- `kn_site_orders`: sitede verilen siparişler. Panel açılışta, sekmeye dönünce ve "Eşitle" ile içeri alır; stok düşer.

Demo sınırı: veri tarayıcıya özgüdür, başka cihazda görünmez. Gerçek kurulumda bu iki anahtar bir veritabanı API'siyle değişir.

Ürün verisi sitenin `data.json` dosyasından gelir. Siparişler, müşteriler ve cari hareketler örnek veridir.

## Önizleme
`python3 panel/scripts/onizleme_build.py <klasör>` Claude önizleme sayfası için iskeletsiz index üretir. Önizlemede panel ve site ayrı adreste olduğundan entegrasyon görünmez; canlıda çalışır.
