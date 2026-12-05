// Which Claude model and effort each agent works with. Edit here; the postman
// (cloud routine) reads the result through /api/inbox (`run`) and starts a
// subagent with exactly this model and effort for the task.
//   model:  haiku | sonnet | opus   (always the newest 5.x of that family, i.e. 5.5 today)
//   effort: low | medium | high | xhigh
// `rule` is added to the subagent's brief.
export const MODEL_LABEL = { haiku: 'Haiku 5.5', sonnet: 'Sonnet 5.5', opus: 'Opus 5.5' };
export const EFFORT_LABEL = { low: 'düşük', medium: 'orta', high: 'yüksek', xhigh: 'ekstra yüksek' };

// The postman itself only reads the inbox and hands work out.
// Dengeli: yaratıcı ve analiz işleri (tasarım, kurgu, senaryo, marka analizi, kalite) yüksek çaba, özenle yapılır;
// mekanik işler (arşiv, plan, istatistik, DM, takip) haiku/düşük. xhigh yalnızca `xhigh` yazan zor işte.
export const POSTMAN = { model: 'haiku', effort: 'low' };

export const AGENT_MODELS = {
  asistan: { model: 'haiku', effort: 'low' },
  referans: { model: 'sonnet', effort: 'high' },
  kanca: { model: 'sonnet', effort: 'high' },
  senaryo: { model: 'sonnet', effort: 'high' },
  caption: { model: 'sonnet', effort: 'medium' },
  editor: { model: 'opus', effort: 'high' },
  ses: { model: 'sonnet', effort: 'medium' },
  muzik: { model: 'sonnet', effort: 'medium', xhigh: 'Zor vibe eşleşmesi ya da çok platformlu kampanya', rule: 'Önce office/lib/music_catalog.js içindeki doğrulanmış kataloğa bak; yeterliyse yeni web araması yapma. Yeni parçayı kataloğa ancak gerçekten doğruladıktan sonra ekle (kaynak + tarih). En çok 5 öneri, ilk sıra en uygunu. Platform popülerliğini ticari lisans izniyle karıştırma, bilinmiyorsa "doğrulanmadı" yaz. Parça, sanatçı ya da sayı uydurma. Müziği kendin yayınlama ya da kurguya koyma; son seçim kurucuda (blocked: onay).' },
  renk: { model: 'sonnet', effort: 'medium' },
  kalite: { model: 'opus', effort: 'high' },
  karusel: { model: 'sonnet', effort: 'high' },
  kapak: { model: 'sonnet', effort: 'high' },
  gorsel: { model: 'opus', effort: 'high' },
  planlayici: { model: 'haiku', effort: 'low' },
  istatistik: { model: 'haiku', effort: 'low', rule: 'Sayıları yalnızca araçtan ya da ofis verisinden al. Veri yoksa söyle, sayı uydurma.' },
  trend: { model: 'sonnet', effort: 'medium', rule: 'Video işinde genel trend listesi verme: yalnızca bu videonun konusuna, sektörüne ve platformuna uyan güncel içerik, format ve sesleri bul (kaynak linkiyle). Çıktıyı sonraki adım (rakip analisti) kullanacak, kısa ve yapılandırılmış yaz.' },
  dm: { model: 'haiku', effort: 'low' },
  webtasarim: { model: 'opus', effort: 'high' },
  webgelistirici: { model: 'opus', effort: 'high', xhigh: 'Yeni site kurulumu ya da zor hata ayıklama' },
  sitebekcisi: { model: 'haiku', effort: 'low' },
  webceo: { model: 'sonnet', effort: 'high' },
  webanalist: { model: 'haiku', effort: 'low', rule: 'Sayıları yalnızca araçtan ya da ofis verisinden al. Veri yoksa söyle, sayı uydurma.' },
  musterifinder: { model: 'sonnet', effort: 'low', rule: 'Kimseye mesaj gönderme. Yalnızca aday listesi ve mesaj taslağı hazırla; gönderim için kurucunun onayını iste (blocked).' },
  rakip: { model: 'opus', effort: 'high', rule: 'Yalnızca herkese açık içeriği incele. Bulguları kaynak linkiyle yaz, sayı uydurma. Sonunda ekibe somut ilham maddeleri çıkar. Video işinde trend adımının bulgularından yola çık; rakip videolardan yalnızca fikir al, birebir kopyalama, bizimkini daha iyi yapacak somut farkları yaz.' },
  teklif: { model: 'sonnet', effort: 'low' },
  musteri: { model: 'haiku', effort: 'low' },
  reklam: { model: 'sonnet', effort: 'high', rule: 'Para harcama, kampanya yayınlama ya da bütçe değiştirme yok. Yalnızca plan ve rapor yaz; harcama için kurucunun onayını iste (blocked).' },
  gecevardiyasi: { model: 'haiku', effort: 'low' },
  arsivci: { model: 'haiku', effort: 'low' },
};

export function runFor(agentId) {
  return AGENT_MODELS[agentId] || { model: 'sonnet', effort: 'medium' };
}
