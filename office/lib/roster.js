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
    role: 'Günlük brifing, haftalık rapor. Notu doğru ajana yollar.',
    brief: 'Her sabah günlük brifing, her pazartesi haftalık rapor hazırlar. Yazdığın notu doğru ajana iletir.',
    keywords: ['rapor', 'ozet', 'brifing', 'haftalik', 'gunluk', 'aylik', 'ne yaptin', 'neler yapildi', 'durum'] },

  { id: 'referans', dept: 'icerik', name: 'Referans Analisti', initials: 'RA',
    role: 'Referans videoyu kare kare çözer: geçiş, ritim, ses.',
    brief: 'Gönderdiğin referans videoyu indirir, kare kare çözer: geçiş, ritim, efekt, ses.',
    keywords: ['referans', 'ornek video', 'reel linki', 'instagram.com/reel', 'tiktok.com', 'bu videoyu', 'tarzinda', 'birebir'] },
  { id: 'kanca', dept: 'icerik', name: 'Kanca Bulucu', initials: 'KB',
    role: 'İlk 1,5 saniyeyi tasarlar. Beş kanca çıkarır.',
    brief: 'İlk 1,5 saniyeyi tasarlar. Her video için beş kanca seçeneği çıkarır.',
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
    role: 'Müziği ve ses efektlerini kurguya yerleştirir.',
    brief: 'Seçilen müziği ve whoosh, hit, riser gibi ses efektlerini kurguya yerleştirir. Müziği Music & Sound Director seçer.',
    keywords: ['ses', 'efekt', 'sfx', 'whoosh', 'ritim', 'miksaj'] },
  { id: 'muzik', dept: 'kurgu', name: 'Music & Sound Director', initials: 'MS',
    role: 'Videoya uyan gerçek müziği bulur. En çok 5 öneri.',
    brief: 'Her video ve reklam için vibe\'a uyan, gerçek ve güncel müzik bulur (en çok 5 öneri: parça, sanatçı, neden, saniye aralığı, ses linki, lisans notu). Önce doğrulanmış katalogdan çalışır. Seçimi kurucu yapar, kendisi yayınlamaz.',
    keywords: ['muzik', 'muzig', 'sarki', 'muzik oner', 'sarki oner', 'muzik bul', 'sound director', 'trend ses', 'reels sesi', 'tiktok sesi', 'arka plan muzigi', 'fon muzigi', 'soundtrack', 'telif'] },
  { id: 'renk', dept: 'kurgu', name: 'Renk Uzmanı', initials: 'RU',
    role: 'Çekimlere marka tonunda renk düzenlemesi yapar.',
    keywords: ['renk', 'rengi', 'ton', 'grade', 'lut', 'karanlik', 'soluk', 'parlak'] },
  { id: 'kalite', dept: 'kurgu', name: 'Kalite Kontrol', initials: 'KK',
    role: 'Teslimden önce her videoyu kare kare kontrol eder.',
    keywords: ['kontrol et', 'kalite', 'kare kare', 'teslim oncesi'] },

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
    role: 'Yükselen ses, format, viral videoyu bulur.',
    brief: 'Nişinde yükselen sesleri, formatları ve viral videoları bulur. Video işinde o videoya özel trend içerik bulur (genel liste değil).',
    keywords: ['trend', 'viral', 'akim', 'populer', 'ne tutuyor'] },
  { id: 'dm', dept: 'sosyal', name: 'DM Asistanı', initials: 'DA',
    role: 'Yorumlara ve DM\'lere cevap taslağı hazırlar.',
    keywords: ['dm', 'yorum', 'mesaj', 'cevap', 'yanit'] },

  { id: 'webtasarim', dept: 'web', name: 'Web Tasarımcısı', initials: 'WT',
    role: 'Şablon galerilerinden referans alıp site tasarımı yapar.',
    keywords: ['site tasarimi', 'tasarim', 'tasarla', 'sablon', 'tema', 'arayuz', 'gorunum'] },
  { id: 'webgelistirici', dept: 'web', name: 'Web Geliştirici', initials: 'WG',
    role: 'Siteleri kodlar ve Vercel\'de yayına alır.',
    keywords: ['site', 'sitesi', 'sitesin', 'web', 'sayfa', 'menu', 'vercel', 'domain', 'yayina al', 'canli', 'buton', 'form'] },
  { id: 'webceo', dept: 'web', name: 'Web Sitesi CEO / SEO', initials: 'WC',
    role: 'Site stratejisi ve SEO planı.',
    brief: 'Müşteri sitesinin stratejisini ve SEO planını yönetir: anahtar kelime, sayfa yapısı, teknik SEO, dönüşüm hedefi.',
    keywords: ['seo', 'google sirasi', 'anahtar kelime', 'sitemap', 'meta etiket', 'site stratejisi', 'organik', 'arama sonuc'] },
  { id: 'webanalist', dept: 'web', name: 'Web Sitesi Analisti', initials: 'WA',
    role: 'Site trafiği, hız, dönüşüm verisini okur.',
    brief: 'Sitelerin ziyaretçi, hız, çıkış ve dönüşüm verisini okur, neyin düzeltileceğini raporlar.',
    keywords: ['ziyaretci', 'trafik', 'analytics', 'cikis orani', 'donusum', 'site raporu', 'lighthouse', 'core web'] },
  { id: 'sitebekcisi', dept: 'web', name: 'Site Bekçisi', initials: 'SB',
    role: 'Yayındaki müşteri sitelerinin açık ve hızlı olduğunu kontrol eder.',
    keywords: ['acilmiyor', 'coktu', 'yavas', 'calismiyor', 'erisilemiyor', 'hiz'] },

  { id: 'teklif', dept: 'satis', name: 'Teklif Hazırlayıcı', initials: 'TH',
    role: 'Müşteriye özel fiyat teklifi ve sunum hazırlar.',
    keywords: ['teklif', 'fiyat', 'sunum', 'paket', 'ucret'] },
  { id: 'musteri', dept: 'satis', name: 'Müşteri Takipçisi', initials: 'MT',
    role: 'Müşteri işlerinin teslim tarihlerini ve onaylarını takip eder.',
    keywords: ['musteri', 'teslim', 'onay', 'revize', 'brif'] },
  { id: 'musterifinder', dept: 'satis', name: 'Müşteri Finder Analisti', initials: 'MF',
    role: 'Yeni müşteri adayı ve ilk mesaj taslağı bulur.',
    brief: 'Hizmetine ihtiyacı olan işletmeleri bulur: sitesi eski ya da yok, sosyal medyası zayıf. Aday listesi ve ilk mesaj taslağı hazırlar.',
    keywords: ['musteri bul', 'aday', 'potansiyel musteri', 'lead', 'isletme bul', 'soguk mesaj', 'outreach'] },
  { id: 'rakip', dept: 'satis', name: 'Rakip Analisti', initials: 'RK',
    role: 'Rakipleri izler, neyin tuttuğunu çıkarır.',
    brief: 'En önemli ajan: rakiplerin video, post, ürün, site ve reklamlarını izler; neyin tuttuğunu çıkarır. Video işinde trend bulguları üzerinden rakip videolardan yalnızca fikir alır; kopyalamaz, daha iyisini hedefler.',
    keywords: ['rakip', 'rakipler', 'rakip analizi', 'rakip video', 'rakip post', 'rakip urun', 'benchmark', 'ilham', 'kiyasla'] },
  { id: 'reklam', dept: 'satis', name: 'Reklam Uzmanı', initials: 'RE',
    role: 'Meta ve Google reklam kampanyalarını kurar ve raporlar.',
    keywords: ['reklam', 'meta ads', 'google ads', 'kampanya', 'butce', 'sponsorlu'] },

  { id: 'gecevardiyasi', dept: 'gece', name: 'Gece Vardiyası', initials: 'GV',
    role: 'Gece iş kuyruğunu yürütür, sabah özet bırakır.',
    brief: 'Sen uyurken iş kuyruğunu yürütür, sabah 08:00\'e özet bırakır.',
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

// ---------------------------------------------------------------- small talk
// A short greeting or thanks is conversation, not work: it goes to the chat, the
// whole office turns to the founder and waves, and a few agents answer.
const GREETINGS = [
  { kind: 'selamun', re: /\b(selam(u|ı)n ?aleyk(u|ü)m|selamunaleykum|s\.?a\.?)\b/ },
  { kind: 'gunaydin', re: /\bg(u|ü)nayd(i|ı)n\b/ },
  { kind: 'iyiaksam', re: /\biyi ak(s|ş)amlar\b/ },
  { kind: 'iyigece', re: /\biyi geceler\b/ },
  { kind: 'iyicalisma', re: /\biyi (c|ç)al(i|ı)(s|ş)malar\b/ },
  { kind: 'kolaygelsin', re: /\bkolay gelsin\b/ },
  { kind: 'tesekkur', re: /\b(te(s|ş)ekk(u|ü)r(ler)?|sa(g|ğ) ?ol(un)?|eline sa(g|ğ)l(i|ı)k|ellerinize sa(g|ğ)l(i|ı)k)\b/ },
  { kind: 'nasilsin', re: /\b(nas(i|ı)ls(i|ı)n(i|ı)z|nas(i|ı)ls(i|ı)n|naber|ne haber)\b/ },
  { kind: 'selam', re: /\b(selam|merhaba|hey|sa)\b/ },
];

export function greetingKind(text) {
  const t = fold(text).replace(/[^a-z0-9\s.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.split(' ').length > 8) return null;
  const hit = GREETINGS.find((g) => g.re.test(t));
  if (!hit) return null;
  // Only greeting words and friendly filler may remain; anything else is a task
  // ("web sitesini düzelt, selam" is work, not small talk).
  let rest = t;
  for (const g of GREETINGS) rest = rest.replace(new RegExp(g.re.source, 'g'), ' ');
  const FILLER = new Set(['millet', 'arkadaslar', 'ekip', 'herkese', 'hepinize', 'herkes', 'abi', 'kanka', 'dostlar', 'beyler', 'cocuklar', 'ofis', 've', 'size', 'de', 'da', 'sizlere', 'iyi', 'gunler', 'hayirli', 'sabahlar', 'canim', 'ekibim', 'ajanlar']);
  const left = rest.split(' ').filter((w) => w && !FILLER.has(w.replace(/\./g, '')));
  return left.length ? null : hit.kind;
}

const REPLIES = {
  selamun: ['Aleyküm selam!', 'Ve aleyküm selam, hoş geldin.', 'Aleyküm selam, buyur.'],
  gunaydin: ['Günaydın!', 'Günaydın, kahven hazır.', 'Günaydın, bugün de hızlıyız.', 'Günaydın, brifing panelde.'],
  iyiaksam: ['İyi akşamlar!', 'İyi akşamlar, buradayız.', 'İyi akşamlar, gece vardiyası devrede.'],
  iyigece: ['İyi geceler!', 'İyi geceler, sabaha özet hazır olur.', 'İyi geceler, biz buradayız.'],
  iyicalisma: ['Sağ ol, sana da!', 'Sana da iyi çalışmalar.', 'Teşekkürler, iş başındayız.'],
  kolaygelsin: ['Sağ ol!', 'Sağ olasın, sana da kolay gelsin.', 'Teşekkürler.'],
  tesekkur: ['Rica ederiz!', 'Ne demek.', 'Her zaman.'],
  nasilsin: ['İyiyiz, işler yolunda.', 'Gayet iyi, sen nasılsın?', 'Yoğun ama keyifli.'],
  selam: ['Selam!', 'Selam, hoş geldin.', 'Merhaba!', 'Selam, buyur.'],
};

// Three or four agents answer; the assistant always does.
export function greetingReplies(kind, seed = Date.now()) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pool = AGENTS.filter((a) => !a.human && a.id !== 'asistan');
  const picks = ['asistan'];
  const n = 2 + Math.floor(rnd() * 2);
  while (picks.length < n + 1) {
    const a = pool[Math.floor(rnd() * pool.length)].id;
    if (!picks.includes(a)) picks.push(a);
  }
  const lines = REPLIES[kind] || REPLIES.selam;
  const start = Math.floor(rnd() * lines.length);
  return picks.map((agent, i) => ({ agent, text: lines[(start + i) % lines.length] }));
}

// ---------------------------------------------------------------- teams
// A task that touches more than one desk gets a small team: a lead and up to
// two helpers, each with their own step. Steps run one after another, in this
// order, so two agents never edit the same thing at the same time.
const ORDER = ['referans', 'trend', 'rakip', 'kanca', 'senaryo', 'gorsel', 'kapak', 'karusel', 'editor', 'renk', 'muzik', 'ses', 'kalite', 'caption',
  'webtasarim', 'webgelistirici', 'sitebekcisi', 'planlayici', 'dm', 'istatistik', 'reklam', 'teklif', 'musteri', 'arsivci', 'gecevardiyasi', 'asistan'];

// When only one desk matches a "make something" task, these partners join it.
const CHAINS = {
  editor: ['ses', 'kalite'],
  muzik: ['ses'],
  senaryo: ['kanca', 'editor'],
  kanca: ['senaryo'],
  karusel: ['caption'],
  kapak: ['gorsel'],
  webtasarim: ['webgelistirici'],
  webgelistirici: ['sitebekcisi'],
  reklam: ['istatistik'],
  teklif: ['musteri'],
  planlayici: ['caption'],
};
const MAKE = /\b(yap|hazirla|olustur|cek|kurgula|tasarla|uret|kur|yaz|ac|yeni)\w*/;

// "Video yap" is one chain, never parallel: trend finds content for THIS video,
// the competitor analyst takes ideas from rival videos (we only borrow ideas and
// make it better), the writer scripts, the editor cuts, then music is proposed.
export const VIDEO_PIPELINE = ['trend', 'rakip', 'senaryo', 'editor', 'muzik'];
const VIDEO = /\b(video|reel|reels|tiktok|short|shorts|klip)\w*/;
const NARROW = /(muzik|muzig|sarki|ses efekt|whoosh|rakip analiz|trend (bul|ara|analiz)|renk|kapak|caption|altyazi)/;

export function routeTeam(text) {
  const t = fold(text);
  if (VIDEO.test(t) && MAKE.test(t) && !NARROW.test(t)) return { lead: VIDEO_PIPELINE[0], agents: [...VIDEO_PIPELINE], pipeline: true };
  const scored = [];
  for (const a of AGENTS) {
    if (a.human || a.id === 'asistan') continue;
    let score = 0;
    for (const k of a.keywords) if (t.includes(k)) score += k.length;
    if (score > 0) scored.push({ id: a.id, score });
  }
  scored.sort((x, y) => y.score - x.score);
  let team = scored.slice(0, 3).map((x) => x.id);
  if (!team.length) team = ['asistan'];
  if (team.length === 1 && CHAINS[team[0]] && MAKE.test(t)) team = [team[0], ...CHAINS[team[0]]].slice(0, 3);
  const lead = team[0];
  const ordered = [...team].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return { lead, agents: ordered };
}
