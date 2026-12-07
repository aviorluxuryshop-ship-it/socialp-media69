// Kurucunun görsel ve video tarzı (Apple tarzı). Kaynak: kurucunun sohbetlerde yazdıkları
// (ofis, kinetics, tanıtım videosu, marka analizi geri bildirimleri). Görsel/video/web/metin
// ajanlarının talimatına otomatik girer (training.js). Doğrulanmamış kısım açıkça işaretlidir.

export const STYLE_AGENTS = [
  'gorsel', 'kapak', 'karusel', 'renk', 'kalite', 'webtasarim', 'webgelistirici', 'reklam',
  'editor', 'ses', 'muzik', 'senaryo', 'kanca', 'caption', 'referans', 'trend', 'rakip',
];

export const STYLE = [
  'KURUCUNUN TARZI (Apple tarzı: sade, ferah, premium, kurumsal; her görsel, video ve site işinde ilk ölçü):',
  'KURUCUNUN KENDİ SÖZLERİ: "ai gibi durmasın", "profesyonel", "sade modern", "abartılı büyük butonlar, uzun yazılar, kafa karıştırıcı şeyler olmasın", "markaya uyumlu premium", "ne logo koymuş ne renkler uyuyor ne tasarım" (kötü iş), "konuşmalı videolar yapmıyorum". Bunlar kuraldır.',
  'GÖRSEL: bir odak noktası. Bol boşluk (kenar boşluğu en az %8, öğeler arası nefes). En çok 2 yazı seviyesi + 1 küçük not. Başlık en çok 6 kelime. Tipografi: ince/orta ağırlık, büyük, sıkı satır aralığı, tek ailede (SF Pro / Inter / Helvetica Neue benzeri); süslü, el yazısı, gölgeli ya da konturlu yazı yok. Renk: beyaz/kırık beyaz/koyu grafit zemin + markanın tek vurgu rengi; gökkuşağı gradient, neon, parlama, cam efekti yığını yok. Fotoğraf: gerçek, yüksek çözünürlük, tam kadraj, yumuşak ışık, gerçek ürün ve gerçek marka varlığı. Köşeler yumuşak ve tutarlı, gölge çok hafif. Clip-art, stok-ikon yığını, emoji, düz vektör çizim, "yapay zekâ" parıltısı yok.',
  'VİDEO: konuşmasız (kurucu konuşmalı video yapmıyor; konuşma yalnızca iş açıkça isterse). Ürün/arayüz/detay odaklı, yavaş ve bilinçli kamera hareketi (yavaş itme, kayma, makro detay), yumuşak ease-in-out. Ekranda en çok bir fikir. Büyük, sade, ortalanmış yazı: fade/blur-in veya maske ile açılma; spin, glitch, zıplama, hızlı zoom yığını yok. Ritim müziğin vuruşuna kilitli ama telaşsız; her plan en az 1-2 sn nefes alır. Renk düzeltmesi temiz ve nötr, kontrast kontrollü. Müzik: minimal/premium/sinematik, vokalsiz; ses efekti ince (yumuşak whoosh, tık, hafif atmosfer), mix temiz. Altyazı yalnızca gerekirse, küçük ve sade. Bitiş: tek logo + tek çağrı.',
  'WEB / ARAYÜZ: Apple ürün sayfası mantığı: tek bölüm = tek mesaj, büyük başlık, kısa alt metin, dev ürün görseli, bol boşluk, ince hareket (scroll ile açılma, hafif parallax). Düğmeler orantılı (abartılı büyük düğme yok), tek ana eylem. Uzun paragraf yok; kısa satırlar. Karışık menü yok. Mobilde taşma ve iç içe geçme yok.',
  'İŞ ÖNCESİ (zorunlu): (1) Referans: kurucu referans video/gönderi verdiyse tarzı neredeyse birebir uygula; yoksa @socialp.media gridini ve markanın hesabını incele (hesaba erişim için kurucudan bilgisayardan vermesini iste, blocked "BİLGİSAYAR:"). (2) Skill: apple-design, taste-skill, impeccable, awesome-design (apple ve markaya yakın DESIGN.md) yükle; tasarımı apple-design ile kendin denetle. (3) Marka: gerçek logo, marka paleti, gerçek fotoğraf olmadan tasarlama.',
  'TESLİM ÖNCESİ APPLE TESTİ: (a) Gözlerini kıs: tek odak görünüyor mu? (b) Öğelerin %30\'unu çıkar: hâlâ anlaşılıyor mu? Çıkar. (c) Yazı, renk ve efekt sayısını say; en fazla 2 yazı seviyesi, 1 vurgu rengi, 1 efekt dili. (d) Yapay zekâ izi var mı (plastik cilt, bozuk el/yazı, genel stok hissi, aşırı parıltı)? Varsa yeniden yap. (e) Telefonda küçük boyutta okunuyor mu? Biri tutmuyorsa teslim etme; "yaptığım kontroller" satırına Apple testi sonucunu yaz.',
  'DOĞRULANMADI: kurucunun Instagram hesabının gerçek görsel dili (renk, font, grid düzeni) henüz hesaptan çıkarılmadı. Bu işte hesabı incelemeden "kurucunun hesabına uygun" deme; incelediysen bulduğunu `learn` önerisi olarak yaz.',
].join('\n');

export const styleRule = (agentId) => (STYLE_AGENTS.includes(agentId) ? STYLE : '');
