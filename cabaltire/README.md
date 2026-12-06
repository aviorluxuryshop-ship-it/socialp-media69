# CabalTire Yönetim Paneli

Lastik satışı için stok, satış, müşteri/plaka, toptancı cari ve kasa paneli. Derleme gerektirmez (düz HTML/CSS/JS, ES modülleri).

## Çalıştırma
Herhangi bir statik sunucu yeterli: `cd cabaltire && python3 -m http.server 8080` → http://localhost:8080
Vercel projesi: `cabaltire-panel` (Root Directory = `cabaltire`, framework = Other). Git push ile otomatik deploy olur.

## Bölümler
- **Genel bakış**: kasa, günlük/aylık ciro, alacak/borç, 30 günlük grafik, kritik stok.
- **Ürünler**: marka · model · ebat · mevsim · adet; liste ve ebat×marka matrisi; stok sayımı, hareket geçmişi.
- **Satışlar**: plakalı satış, kısmi ödeme/veresiye, iptal (stok ve kasa geri alınır).
- **Müşteriler**: cari bakiye, tahsilat, araç/plaka bazında hangi ebattan kaç adet satıldığı, cari ekstre.
- **Toptancılar**: alım girişi (stok artar), ödeme, cari ekstre.
- **Kasa**: nakit / kart-POS / havale, gider ve para girişi, CSV dışa aktarma.

## Veri
Şimdilik veriler tarayıcıda (`localStorage`, anahtar `cabaltire.v1`) saklanır. Ayarlar'dan JSON yedek alınıp yüklenir.
İlk açılışta **demo veri** yüklenir (üstte uyarı şeridi); Ayarlar → "Tüm veriyi sil" ile temiz başlanır.
Çok kullanıcılı / çok cihazlı kullanım için sonraki adım: oturum açma + sunucu veritabanı (`js/store.js` tek veri kapısıdır).
