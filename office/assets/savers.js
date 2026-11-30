// Tools that cut Claude token use. Stars read from GitHub on 2026-11-30.
// `how` is what each one saves; nothing here is installed by the office itself.
export const SAVERS_DATE = '30 Kasım 2026';

export const SAVERS = [
  { name: 'caveman', repo: 'JuliusBrussee/caveman', stars: 123953, kind: 'Cevap kısaltma', how: 'Cevapları kısaltır, gereksiz araç çıktısını küçültür. Bu ofisin sohbetlerinde kurulu.', state: 'kurulu' },
  { name: 'claude-mem', repo: 'thedotmack/claude-mem', stars: 120874, kind: 'Hafıza', how: 'Oturumda olanları sıkıştırıp saklar; yeni sohbette aynı şeyi baştan anlatmak gerekmez.' },
  { name: 'rtk', repo: 'rtk-ai/rtk', stars: 88327, kind: 'Komut çıktısı', how: 'git, test, ls gibi komut çıktılarını modele gitmeden süzer (%60-90 daha az token). Tek dosyalık program.' },
  { name: 'Context7', repo: 'upstash/context7', stars: 65698, kind: 'Güncel belge', how: 'Kütüphanenin güncel belgesini getirir; eski bilgiyle yanlış kod yazıp tekrar denemeyi önler.' },
  { name: 'context-mode', repo: 'mksglu/context-mode', stars: 34629, kind: 'Bağlam koruma', how: 'Büyük araç çıktısını bağlama koymaz, yerelde arar. Uzun oturumda limit yakmayı azaltır.' },
  { name: 'Serena', repo: 'oraios/serena', stars: 31855, kind: 'Kod arama', how: 'Dosyayı baştan sona okumak yerine yalnızca ilgili fonksiyonu bulur ve düzenler.' },
  { name: 'Repomix', repo: 'yamadashy/repomix', stars: 29534, kind: 'Depo paketi', how: 'Depoyu tek, sıkıştırılmış dosyaya çevirir; ayrı ayrı dosya okuma turlarını azaltır.' },
  { name: 'ccusage', repo: 'ccusage/ccusage', stars: 19681, kind: 'Ölçüm', how: 'Günlük, oturum ve model bazında token harcamasını gösterir. Çalıştır: npx ccusage', cmd: 'npx ccusage' },
  { name: 'claude-context', repo: 'zilliztech/claude-context', stars: 12747, kind: 'Kod arama', how: 'Depoyu anlamla arar; tüm klasörü okutmak yerine ilgili parçaları getirir.' },
  { name: 'Claude Code Usage Monitor', repo: 'Maciek-roboblog/Claude-Code-Usage-Monitor', stars: 8822, kind: 'Limit takibi', how: 'Limitin ne zaman dolacağını tahmin eder ve uyarır.' },
];

// Claude Code's own switches: no install, work today.
export const HABITS = [
  ['/compact', 'Sohbet uzayınca özetler. Her mesajda eski yazışma yeniden okunduğu için en büyük tasarruf budur.'],
  ['/clear', 'Konu değişince yeni sohbet aç. Alakasız geçmişi taşıma.'],
  ['/model sonnet', 'Rutin iş (rapor, metin, ofis kontrolü) için hafif model. Opus yalnızca zor işte.'],
  ['/context', 'Bağlamı ne dolduruyor göster: araçlar, CLAUDE.md, dosyalar.'],
  ['Az MCP', 'Kullanmadığın bağlayıcıyı kapat. Her biri her mesaja araç listesi ekler.'],
  ['Kısa CLAUDE.md', 'Her sohbet baştan okur; şişkinse her seferinde limit yer.'],
  ['Tek iş, tek sohbet', 'Postacı her iş için ayrı oturum açmasın; bilgisayar oturumu bir tur içinde hepsini yapsın.'],
];
