// Ajan -> Claude hesabındaki skill haritası. İşi yapan alt ajan işe başlamadan
// listedeki skill'leri Skill aracıyla yükler ve yönergelerini izler.
// Skill o hesapta yoksa atlanır (uydurma yok), `critique` satırına "skill yok: <ad>" yazılır.
export const SKILLS_BY_AGENT = {
  referans: ['instagram-agent:ig-viral', 'instagram-agent:ig-audit', 'watch:watch', 'brightdata-plugin:competitive-intel'],
  kanca: ['instagram-agent:ig-reel', 'instagram-agent:ig-viral', 'instagram-agent:ig-human'],
  senaryo: ['instagram-agent:ig-reel', 'instagram-agent:ig-story', 'instagram-agent:ig-human', 'marketing:content-creation'],
  caption: ['instagram-agent:ig-caption', 'instagram-agent:ig-human', 'design:ux-copy'],
  editor: ['hyperframes', 'hyperframes-cli', 'media-use', 'watch:watch'],
  ses: ['media-use', 'hyperframes'],
  muzik: ['media-use', 'watch:watch'],
  renk: ['media-use', 'hyperframes'],
  kalite: ['design:design-critique', 'design:accessibility-review', 'instagram-agent:ig-human'],
  karusel: ['instagram-agent:ig-carousel', 'instagram-agent:ig-human', 'frontend-design:frontend-design', 'banner-design', 'brand'],
  kapak: ['banner-design', 'design', 'brand', 'canva:canva-brand-check'],
  gorsel: ['design', 'banner-design', 'brand', 'ui-ux-pro-max'],
  planlayici: ['instagram-agent:ig-plan', 'instagram-agent:ig-story', 'marketing:campaign-plan'],
  istatistik: ['instagram-agent:ig-audit', 'data:analyze', 'marketing:performance-report'],
  trend: ['instagram-agent:ig-viral', 'instagram-agent:ig-audit', 'brightdata-plugin:live-research'],
  dm: ['instagram-agent:ig-dm', 'instagram-agent:ig-reply', 'instagram-agent:ig-comment', 'instagram-agent:ig-human'],
  webtasarim: ['frontend-design:frontend-design', 'ui-ux-pro-max', 'design', 'ui-styling', 'design-system', 'brightdata-plugin:design-mirror'],
  webgelistirici: ['frontend-design:frontend-design', 'ui-styling', 'ui-ux-pro-max', 'design:design-handoff'],
  webceo: ['marketing:seo-audit', 'brightdata-plugin:seo-audit', 'marketing:content-creation'],
  webanalist: ['marketing:seo-audit', 'data:analyze', 'marketing:performance-report'],
  sitebekcisi: ['design:accessibility-review', 'marketing:seo-audit'],
  teklif: ['marketing:draft-content', 'design:ux-copy'],
  musteri: ['marketing:email-sequence', 'instagram-agent:ig-dm', 'instagram-agent:ig-human'],
  musterifinder: ['brightdata-plugin:competitive-intel', 'brightdata-plugin:live-research', 'instagram-agent:ig-viral'],
  rakip: ['marketing:competitive-brief', 'brightdata-plugin:competitive-intel', 'instagram-agent:ig-audit', 'instagram-agent:ig-profile', 'brand', 'watch:watch'],
  reklam: ['marketing:campaign-plan', 'marketing:performance-report', 'banner-design'],
  gecevardiyasi: ['marketing:performance-report'],
  arsivci: [],
  asistan: ['marketing:performance-report'],
};

export function skillRule(agentId) {
  const list = SKILLS_BY_AGENT[agentId];
  if (!list || !list.length) return '';
  return 'SKILL KURALI: Claude hesabındaki skill\'ler hafızandır, kullanmak zorundasın. İşe başlamadan önce Skill aracıyla şunları yükle ve yönergelerini izle: ' + list.join(', ') +
    '. İşe uyanı seç, uymayanı atla. Hesapta olmayan skill\'i uydurma; `critique` satırına "skill yok: <ad>" yaz. Teslimde hangi skill\'leri kullandığını "yaptığım kontroller" satırına ekle. Işin dışında yeni bir skill görürsen ve rolüne uyuyorsa onu da kullan.';
}
