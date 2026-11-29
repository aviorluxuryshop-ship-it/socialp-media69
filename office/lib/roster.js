// Socialp Media Web Design Office: departments and agents.
// Shared by the browser (served as /lib/roster.js) and the API (imported by api/_lib.js).
// Agent ids are stable keys used in the database and in reports from other chats.

export const OFFICE = {
  name: 'Socialp Media Web Design Office',
  short: 'Web Design Office',
  timezone: 'Europe/Istanbul',
};

export const DEPARTMENTS = [
  { id: 'yonetim', name: 'Kurucu ofisi', tone: '#0a0a0a' },
  { id: 'icerik', name: 'İçerik stüdyosu', tone: '#6f6a8f' },
  { id: 'kurgu', name: 'Kurgu odası', tone: '#a8473f' },
  { id: 'tasarim', name: 'Tasarım', tone: '#9a6b8a' },
  { id: 'sosyal', name: 'Sosyal medya', tone: '#4f6f8f' },
  { id: 'web', name: 'Web tasarım stüdyosu', tone: '#3f7468' },
  { id: 'satis', name: 'Satış ve reklam', tone: '#8f7a45' },
  { id: 'gece', name: 'Gece vardiyası', tone: '#3c4466' },
];

// keywords feed the message router: a note written on the site goes to the
// agent whose keywords match best (Turkish, lowercase, accent-insensitive).
export const AGENTS = [
  { id: 'kurucu', dept: 'yonetim', name: 'Kurucu', initials: 'SM', human: true,
    role: 'Ofisteki tek insan. İşi dağıtır, son kararı verir.', keywords: [] },
  { id: 'asistan', dept: 'yonetim', name: 'Yönetici Asistanı', initials: 'YA',
    role: 'Her sabah günlük brifing, her pazartesi haftalık rapor hazırlar. Yazdığın notu doğru ajana iletir.',
    keywords: ['rapor', 'ozet', 'brifing', 'haftalik', 'gunluk', 'aylik', 'ne yaptin', 'neler yapildi', 'durum'] },

  { id: 'referans', dept: 'icerik', name: 'Referans Analisti', initials: 'RA',
    role: 'Gönderdiğin referans videoyu indirir, kare kare çözer: geçiş, ritim, efekt, ses.',
    keywords: ['referans', 'ornek video', 'reel linki', 'instagram.com/reel', 'tiktok.com', 'bu videoyu', 'tarzinda', 'birebir'] },
  { id: 'kanca', dept: 'icerik', name: 'Kanca Bulucu', initials: 'KB',
    role: 'İlk 1,5 saniyeyi tasarlar. Her video için beş kanca seçeneği çıkarır.',
    keywords: ['kanca', 'hook', 'ilk saniye', 'acilis', 'dikkat cek', 'durdur'] },
  { id: 'senaryo', dept: 'icerik', name: 'Senaryo Yazarı', initials: 'SY',
    role: 'Konuşmasız videolar için çekim listesi ve sahne akışı yazar.',
    keywords: ['senaryo', 'cekim plani', 'cekim listesi', 'sahne', 'storyboard', 'akis', 'fikir'] },
  { id: 'caption', dept: 'icerik', name: 'Caption Yazarı', initials: 'CY',
    role: 'Her gönderi için üç caption ve hashtag seti yazar.',
    keywords: ['caption', 'aciklama', 'hashtag', 'metin', 'yazi'] },

  { id: 'editor', dept: 'kurgu', name: 'Video Editörü', initials: 'VE',
    role: 'Ham çekimi keser, ritme oturtur, geçişleri referansa göre kurar.',
    keywords: ['kurgu', 'montaj', 'edit', 'kes', 'gecis', 'video', 'reels', 'reel'] },
  { id: 'ses', dept: 'kurgu', name: 'Ses Tasarımcısı', initials: 'ST',
    role: 'Müziği seçer, whoosh, hit ve riser gibi ses efektlerini kurguya yerleştirir.',
    keywords: ['ses', 'muzik', 'efekt', 'sfx', 'whoosh', 'sarki', 'ritim'] },
  { id: 'renk', dept: 'kurgu', name: 'Renk Uzmanı', initials: 'RU',
    role: 'Çekimlere marka tonunda renk düzenlemesi yapar.',
    keywords: ['renk', 'ton', 'grade', 'lut', 'karanlik', 'soluk', 'parlak'] },
  { id: 'kalite', dept: 'kurgu', name: 'Kalite Kontrol', initials: 'KK',
    role: 'Teslimden önce her videoyu kare kare kontrol eder.',
    keywords: ['kontrol', 'hata', 'yanlis', 'begenmedim', 'kalite', 'duzelt'] },

  { id: 'karusel', dept: 'tasarim', name: 'Karusel Tasarımcısı', initials: 'KT',
    role: 'Haftanın karusellerini tasarlar.',
    keywords: ['karusel', 'carousel', 'kaydirmali', 'slayt'] },
  { id: 'kapak', dept: 'tasarim', name: 'Kapak Tasarımcısı', initials: 'KP',
    role: 'Reels kapaklarını ve YouTube küçük resimlerini hazırlar.',
    keywords: ['kapak', 'thumbnail', 'kucuk resim', 'cover'] },
  { id: 'gorsel', dept: 'tasarim', name: 'Görsel Üretici', initials: 'GÜ',
    role: 'Yapay zekâyla ürün ve sahne görselleri üretir.',
    keywords: ['gorsel', 'fotograf', 'foto', 'resim', 'logo', 'afis', 'banner', 'post tasarimi'] },

  { id: 'planlayici', dept: 'sosyal', name: 'Yayın Planlayıcı', initials: 'YP',
    role: 'Paylaşım takvimini ve saatlerini ayarlar.',
    keywords: ['takvim', 'planla', 'paylas', 'yayinla', 'saat', 'zamanla', 'post at'] },
  { id: 'istatistik', dept: 'sosyal', name: 'İstatistik Analisti', initials: 'İA',
    role: 'Instagram ve TikTok verilerini okur, izlenme ve etkileşim analizi çıkarır.',
    keywords: ['instagram', 'tiktok', 'izlen', 'goruntulen', 'istatistik', 'analiz', 'takipci', 'etkilesim', 'begeni', 'erisim'] },
  { id: 'trend', dept: 'sosyal', name: 'Trend Avcısı', initials: 'TA',
    role: 'Nişinde yükselen sesleri, formatları ve viral videoları bulur.',
    keywords: ['trend', 'viral', 'akim', 'populer', 'ne tutuyor'] },
  { id: 'dm', dept: 'sosyal', name: 'DM Asistanı', initials: 'DA',
    role: 'Yorumlara ve DM\'lere cevap taslağı hazırlar.',
    keywords: ['dm', 'yorum', 'mesaj', 'cevap', 'yanit'] },

  { id: 'webtasarim', dept: 'web', name: 'Web Tasarımcısı', initials: 'WT',
    role: 'Şablon galerilerinden referans alıp site tasarımı yapar.',
    keywords: ['site tasarimi', 'tasarim', 'sablon', 'tema', 'arayuz', 'gorunum'] },
  { id: 'webgelistirici', dept: 'web', name: 'Web Geliştirici', initials: 'WG',
    role: 'Siteleri kodlar ve Vercel\'de yayına alır.',
    keywords: ['site', 'web', 'sayfa', 'vercel', 'domain', 'yayina al', 'canli'] },
  { id: 'sitebekcisi', dept: 'web', name: 'Site Bekçisi', initials: 'SB',
    role: 'Yayındaki müşteri sitelerinin açık ve hızlı olduğunu kontrol eder.',
    keywords: ['acilmiyor', 'coktu', 'yavas', 'calismiyor', 'erisilemiyor', 'hiz'] },

  { id: 'teklif', dept: 'satis', name: 'Teklif Hazırlayıcı', initials: 'TH',
    role: 'Müşteriye özel fiyat teklifi ve sunum hazırlar.',
    keywords: ['teklif', 'fiyat', 'sunum', 'paket', 'ucret'] },
  { id: 'musteri', dept: 'satis', name: 'Müşteri Takipçisi', initials: 'MT',
    role: 'Müşteri işlerinin teslim tarihlerini ve onaylarını takip eder.',
    keywords: ['musteri', 'teslim', 'onay', 'revize', 'brif'] },
  { id: 'reklam', dept: 'satis', name: 'Reklam Uzmanı', initials: 'RE',
    role: 'Meta ve Google reklam kampanyalarını kurar ve raporlar.',
    keywords: ['reklam', 'meta ads', 'google ads', 'kampanya', 'butce', 'sponsorlu'] },

  { id: 'gecevardiyasi', dept: 'gece', name: 'Gece Vardiyası', initials: 'GV',
    role: 'Sen uyurken iş kuyruğunu yürütür, sabah 08:00\'e özet bırakır.',
    keywords: ['gece', 'sabaha', 'kuyruk', 'yarina'] },
  { id: 'arsivci', dept: 'gece', name: 'Arşivci', initials: 'AR',
    role: 'Çekim dosyalarını, teslimleri ve raporları düzenler.',
    keywords: ['arsiv', 'dosya', 'yedek', 'klasor', 'drive'] },
];

export const AGENT_BY_ID = Object.fromEntries(AGENTS.map((a) => [a.id, a]));
export const DEPT_BY_ID = Object.fromEntries(DEPARTMENTS.map((d) => [d.id, d]));

export function fold(text) {
  return String(text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Pick the agent a free-text note belongs to. Longer keyword matches weigh more,
// so "site tasarimi" beats "site". The assistant only takes a note no specialist
// matches: "Instagram haftalık raporu" goes to the statistics analyst, while a
// plain "haftalık rapor ver" stays with the assistant.
export function routeMessage(text) {
  const t = fold(text);
  let best = { id: 'asistan', score: 0 };
  for (const a of AGENTS) {
    if (a.id === 'asistan') continue;
    let score = 0;
    for (const k of a.keywords) if (t.includes(k)) score += k.length;
    if (score > best.score) best = { id: a.id, score };
  }
  return best.id;
}
