// Music & Sound Director: doğrulanmış müzik kataloğu ve araştırma takvimi.
// Amaç: aynı parçayı tekrar araştırmamak. Ajan önce buraya bakar, yetmezse
// yeni parça araştırır ve doğruladıktan sonra buraya ekler (commit ile).
// Kural: yalnızca gerçekten doğrulanmış parça girer. Uydurma kayıt yok.

// Trend araştırması sürekli değil, bu aralıklarla yapılır (gün).
export const TREND_REFRESH_DAYS = 7;
export const LAST_TREND_REFRESH = null; // 'YYYY-MM-DD', ajan her yenilemede günceller

export const VIBES = [
  'luxury-premium', 'cinematic', 'minimal-clean', 'modern-futuristic',
  'energetic-dynamic', 'elegant', 'emotional', 'dark-mysterious',
  'trendy-viral', 'corporate-professional', 'fashion-editorial', 'satisfying-smooth',
];

// Her kayıt:
// { title, artist, vibes: [VIBES...], tempo: 'yavaş|orta|hızlı', bpm?,
//   bestFor: ['web-showcase','reels','reklam',...], clip: '0:12-0:27',
//   platforms: { instagram: 'link/arama', tiktok: 'link/arama' },
//   license: 'ticari kullanım durumu ya da "doğrulanmadı"',
//   popularity: 'bilinen / aşina / niş', verifiedAt: 'YYYY-MM-DD', source: 'kaynak' }
export const CATALOG = [];

// Videonun vibe'ına, platformuna ve temposuna göre katalogdan en çok 5 parça.
export function pick({ vibes = [], platform = '', bestFor = '', limit = 5 } = {}) {
  const score = (t) =>
    t.vibes.filter((v) => vibes.includes(v)).length * 3 +
    (bestFor && t.bestFor?.includes(bestFor) ? 2 : 0) +
    (platform && t.platforms?.[platform] ? 1 : 0);
  return CATALOG.map((t) => ({ t, s: score(t) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, Math.min(limit, 5))
    .map((x) => x.t);
}

// Katalog eskiyse (trend yenileme günü geçtiyse) true.
export function needsTrendRefresh(today = new Date().toISOString().slice(0, 10)) {
  if (!LAST_TREND_REFRESH) return true;
  return (Date.parse(today) - Date.parse(LAST_TREND_REFRESH)) / 864e5 >= TREND_REFRESH_DAYS;
}
