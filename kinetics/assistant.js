/* Kinetics Asistan
   Sağ altta küçük bir baloncuk. Hazır cevaplarla yönlendirir: renk önerir, ürün bulur, kargo, ödeme ve iade sorularını yanıtlar.
   Kural tabanlı demo asistandır; yapay zekâ değildir. Önerileri sitedeki gerçek ürün ve popülerlik sıralamasından alır. */
'use strict';

function initAssistant() {
  if (document.getElementById('asst')) return;

  const ICON_CHAT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/></svg>';
  const ICON_SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  const root = document.createElement('div');
  root.id = 'asst';
  root.innerHTML = `
    <button class="asst__fab" id="asst-fab" type="button" aria-label="Kinetics Asistan'ı aç" aria-expanded="false" aria-controls="asst-panel">${ICON_CHAT}<span class="asst__fab-t">Asistan</span></button>
    <div class="asst__hint" id="asst-hint" hidden><p>Merhaba! Renk seçmene yardım edebilirim.</p><button type="button" id="asst-hint-x" aria-label="Mesajı kapat">${ICON_X}</button></div>
    <section class="asst__panel" id="asst-panel" role="dialog" aria-label="Kinetics Asistan" hidden>
      <header class="asst__head"><div><strong>Kinetics Asistan</strong><span>Renk, ürün ve sipariş soruları</span></div><button type="button" id="asst-close" aria-label="Asistanı kapat">${ICON_X}</button></header>
      <div class="asst__log" id="asst-log" role="log" aria-live="polite" aria-label="Sohbet" tabindex="0"></div>
      <div class="asst__chips" id="asst-chips" aria-label="Önerilen sorular"></div>
      <form class="asst__form" id="asst-form" autocomplete="off">
        <label class="sr-only" for="asst-in">Sorunuzu yazın</label>
        <input id="asst-in" type="text" maxlength="160" placeholder="Örn. en popüler kırmızı hangisi?" enterkeyhint="send">
        <button type="submit" aria-label="Gönder">${ICON_SEND}</button>
      </form>
      <p class="asst__note">Hazır cevaplarla yönlendirir, yapay zekâ değildir.</p>
    </section>`;
  document.body.appendChild(root);

  const $a = s => root.querySelector(s);
  const fab = $a('#asst-fab'), panel = $a('#asst-panel'), log = $a('#asst-log'), chipsBox = $a('#asst-chips'), form = $a('#asst-form'), input = $a('#asst-in'), hint = $a('#asst-hint');
  const isMobile = () => matchMedia('(max-width: 640px)').matches;
  let greeted = false, busy = false;

  /* ---------- yardımcılar ---------- */
  const words = q => norm(q).split(/[^a-z0-9#]+/).filter(Boolean);
  const rank = id => { const i = (D.pop || []).indexOf(id); return i < 0 ? 9999 : i; };
  const byPop = list => [...list].sort((a, b) => rank(a.id) - rank(b.id));
  const polishName = p => (POLISH.has(p.cat) && p.code) ? `${shadeName(p)} #${p.code}` : p.name;
  const pcard = p => `<div class="asst__p">
      <a class="asst__p-img" href="#/urun/${p.slug}" tabindex="-1" aria-hidden="true">${img(p.img[0], '')}</a>
      <div class="asst__p-t"><a class="asst__p-n" href="#/urun/${p.slug}">${esc(polishName(p))}</a><span>${esc(lineOf(p))} · ${money(p.price)}${isSale(p) ? ` <s>${money(p.reg)}</s>` : ''}</span></div>
      <button class="asst__add" type="button" data-add="${p.id}" ${p.stock ? '' : 'disabled'}>${p.stock ? 'Sepete ekle' : 'Stokta yok'}</button>
    </div>`;
  const link = (href, t) => `<a class="asst__l" href="${href}">${esc(t)}</a>`;
  const para = t => `<p>${t}</p>`;

  const COLORS = [
    [['kirmizi', 'bordo', 'red'], 'Kırmızı'], [['pembe', 'pink', 'gul'], 'Pembe'], [['nude', 'bej', 'krem', 'ten'], 'Nude'],
    [['yesil', 'zumrut'], 'Yeşil'], [['beyaz', 'sut'], 'Beyaz'], [['kahve', 'kahverengi', 'cikolata', 'espresso'], 'Kahverengi'],
    [['mor', 'lila', 'murdum'], 'Mor'], [['sari', 'hardal'], 'Sarı'], [['mavi', 'lacivert'], 'Mavi'], [['siyah', 'koyu', 'black'], 'Koyu'],
  ];
  const findColor = ws => { for (const [keys, fam] of COLORS) if (ws.some(w => keys.some(k => w === k || (k.length >= 4 && w.startsWith(k))))) return fam; return null; };

  const FAQ_CHIPS = ['En popüler kırmızı hangisi?', 'Kargo ücretsiz mi?', 'Kalıcı ve günlük oje farkı', 'Kampanyalar', 'Ödeme seçenekleri'];

  /* ---------- cevap üretimi ---------- */
  function answer(q) {
    const n = norm(q), ws = words(q);
    const has = (...keys) => keys.some(k => k.includes(' ') ? n.includes(k) : ws.some(w => w === k || (k.length >= 5 && w.startsWith(k))));
    const out = (html, chips) => ({ html, chips: chips || FAQ_CHIPS });

    if (ws.length <= 3 && has('merhaba', 'selam', 'gunaydin', 'hey', 'slm')) return out(para('Merhaba! Renk önerebilir, ürün bulabilir, kargo ve ödeme sorularını yanıtlayabilirim. Ne arıyorsun?'));
    if (has('tesekkur', 'sagol', 'eyvallah') && ws.length <= 4) return out(para('Rica ederim. Başka bir şey sormak istersen buradayım.'));

    const fam = findColor(ws);
    const wantsPop = has('populer', 'favori', 'cok satan', 'en cok', 'en iyi', 'tavsiye', 'oner', 'oneri', 'onerir', 'hangisi', 'trend');
    const wantsDaily = has('gunluk', 'solargel') && !has('kalici');

    if (fam) {
      const polish = D.products.filter(p => p.attrs['Ana Renk'] === fam && p.stock && ['kalici-oje', 'gunluk-oje', 'biobased'].includes(p.cat));
      const line = wantsDaily ? 'gunluk-oje' : 'kalici-oje';
      let pool = polish.filter(p => p.cat === line);
      if (!pool.length) pool = polish;
      const top = byPop(pool).slice(0, 3);
      if (top.length) {
        const lineTxt = pool[0].cat === 'gunluk-oje' ? 'SolarGel günlük oje' : pool[0].cat === 'kalici-oje' ? 'Shield kalıcı oje' : 'seçili';
        return out(para(`${wantsPop ? `${fam} tonlarda en çok tercih edilenler` : `${fam} için önerebileceğim ${lineTxt} renkleri`}:`) + top.map(pcard).join('') +
          para('Aynı renk numarası hem kalıcı hem günlük ojede bulunur.'),
          [wantsDaily ? 'Kalıcı ojede göster' : 'Günlük ojede göster', 'Başka bir renk öner', 'Kampanyalar']);
      }
      return out(para(`${fam} tonunda stokta ürün bulamadım. Tüm renkleri kategori sayfasında görebilirsin.`) + link('#/kategori/kalici-oje', 'Kalıcı oje renkleri'));
    }
    if (wantsDaily && has('goster', 'ojede')) {
      const top = byPop(D.products.filter(p => p.cat === 'gunluk-oje' && p.stock && !p.hidden)).slice(0, 3);
      return out(para('Günlük ojede öne çıkanlar:') + top.map(pcard).join('') + link('#/kategori/gunluk-oje', 'Tüm günlük oje renkleri'));
    }
    if (has('kalici') && has('goster', 'ojede')) {
      const top = byPop(D.products.filter(p => p.cat === 'kalici-oje' && p.stock && !p.hidden)).slice(0, 3);
      return out(para('Kalıcı ojede öne çıkanlar:') + top.map(pcard).join('') + link('#/kategori/kalici-oje', 'Tüm kalıcı oje renkleri'));
    }
    if (has('baska renk', 'baska bir renk', 'rastgele')) {
      const names = ['Kırmızı', 'Pembe', 'Nude', 'Kahverengi', 'Mor', 'Yeşil'];
      return out(para('Hangi renk ailesine bakalım?'), names.map(c => `En popüler ${c.toLocaleLowerCase('tr')} hangisi?`).slice(0, 5));
    }
    if (wantsPop && !has('kargo')) {
      const top = D.pop.map(id => P.get(id)).filter(p => p && !p.hidden && p.stock).slice(0, 4);
      return out(para('Şu an en çok tercih edilen ürünler:') + top.map(pcard).join('') + link('#/urunler', 'Tüm ürünleri gör'));
    }
    if (has('kargo', 'teslimat', 'gonderim', 'gonderi', 'kac gun', 'ne zaman gelir', 'ulasir')) {
      return out(para(`${money(DEMO.freeShip)} ve üzeri siparişlerde kargo ücretsiz. Altındaki siparişlerde kargo ücreti ${money(DEMO.shipFee)}.`) +
        para('Stokta olan ürünler hemen kargoya hazırlanır. Sepetinde ücretsiz kargo için kalan tutarı da görebilirsin.') + link('#/sepet', 'Sepetime git'), ['Ödeme seçenekleri', 'İade koşulları', 'Kampanyalar']);
    }
    if (has('odeme', 'kart', 'taksit', 'kapida', 'havale', 'eft', 'banka')) {
      return out(para(`Kredi veya banka kartıyla tek çekim ödeyebilirsin. Kapıda ödeme de var, ${money(DEMO.codFee)} hizmet bedeli eklenir.`) + para('Taksit ve havale seçeneği şu an yok.'), ['Kargo ücretsiz mi?', 'İade koşulları']);
    }
    if (has('iade', 'degisim', 'iptal', 'geri gonder')) {
      return out(para('Satın aldığın ürünleri 14 gün içinde koşulsuz iade edebilirsin.') + para('Ayrıntılar için müşteri hizmetlerimize yazabilirsin: info@kinetics.com.tr'), ['İletişim bilgileri', 'Kargo ücretsiz mi?']);
    }
    if (has('iletisim', 'telefon', 'numara', 'whatsapp', 'mail', 'eposta', 'e-posta', 'musteri hizmet', 'ulasmak', 'adres')) {
      return out(para('Bize şuradan ulaşabilirsin:') + para('Telefon: <a href="tel:+905415788667">+90 541 578 86 67</a><br>E-posta: <a href="mailto:info@kinetics.com.tr">info@kinetics.com.tr</a>'));
    }
    if (has('koleksiyon', 'slow', 'botanica', 'sensory', 'yeni sezon', 'yeni renk')) {
      return out(para('Her sezon sekiz yeni ton çıkıyor. Şu an üç koleksiyon var:') + D.cols.map(c => link('#/koleksiyon/' + c.slug, `${c.name} · ${c.season}`)).join(''), ['En popüler kırmızı hangisi?', 'Kampanyalar']);
    }
    if (has('kampanya', 'indirim', 'firsat', 'hediye', 'yilbasi', 'yeni yil', 'set')) {
      const sale = byPop(D.products.filter(p => isSale(p) && p.stock && !p.hidden)).slice(0, 3);
      return out(para('Güncel fırsatlar:') + (sale.length ? sale.map(pcard).join('') : '') + link('#/kampanyalar', 'Tüm kampanyalar'), ['Kargo ücretsiz mi?', 'Ödeme seçenekleri']);
    }
    if (has('egitim', 'kurs', 'sertifika', 'masterday', 'ogretmen', 'egitmen')) {
      return out(para('Kinetics eğitimleri temelden ustalığa kadar beş program sunuyor. Programları ve eğitmenleri eğitimler sayfasında görebilirsin.') + link('#/egitimler', 'Eğitimleri incele'));
    }
    if (has('dijital')) {
      return out(para('Kinetics Dijital, Kinetics müşterilerini bekleyen avantajlar için hazırlanan yeni bir dijital alan. Detaylar çok yakında.') + link('#/dijital', 'Kinetics Dijital'));
    }
    if (has('fark', 'farki', 'farklari', 'farkli', 'nedir', 'ne demek', 'shield', 'solargel', 'lambasiz', 'lamba')) {
      return out(para('<strong>Shield kalıcı oje</strong> UV/LED lamba altında kürlenir, uzun süre dayanır. <strong>SolarGel günlük oje</strong> lamba gerektirmez, evde kolayca uygulanır.') +
        para('İkisinde de aynı renk aynı numarayı taşır; rengi bir kez seçip iki formülde kullanabilirsin.') + link('#/kategori/kalici-oje', 'Kalıcı ojeler') + link('#/kategori/gunluk-oje', 'Günlük ojeler'), ['En popüler kırmızı hangisi?', 'Kargo ücretsiz mi?']);
    }
    if (has('sepet')) return out(para('Sepetindeki ürünleri görmek ve ödemeye geçmek için:') + link('#/sepet', 'Sepetime git'));

    // ürün adı, renk kodu ya da kategori araması
    const r = search(q);
    if (r.prods.length) {
      const top = r.prods.filter(p => !p.hidden || r.prods.length < 3).slice(0, 3);
      return out(para(r.prods.length > 3 ? `“${esc(q)}” için ${r.prods.length} ürün buldum, ilk üçü:` : 'Bunları buldum:') + top.map(pcard).join('') + (r.prods.length > 3 ? link('#/ara/' + encodeURIComponent(q), 'Tüm sonuçları gör') : ''));
    }
    if (r.cats.length) return out(para('Bu kategorilere göz atabilirsin:') + r.cats.slice(0, 3).map(c => link('#/kategori/' + c.slug, `${c.name} (${visibleIn(c.slug).length} ürün)`)).join(''));
    if (r.cols.length) return out(para('Bu koleksiyona bakabilirsin:') + r.cols.map(c => link('#/koleksiyon/' + c.slug, c.name)).join(''));
    return out(para('Bunu tam anlayamadım. Renk, ürün adı, kargo, ödeme ya da iade hakkında sorabilirsin.') + link('#/ara/' + encodeURIComponent(q), `“${q}” için sitede ara`));
  }

  /* ---------- arayüz ---------- */
  const scrollEnd = () => { log.scrollTop = log.scrollHeight; };
  const addMsg = (who, html, asText) => {
    const d = document.createElement('div');
    d.className = 'asst__m asst__m--' + who;
    if (asText) d.textContent = html; else d.innerHTML = html;
    log.appendChild(d); scrollEnd();
    return d;
  };
  const setChips = list => {
    chipsBox.innerHTML = (list || []).slice(0, 5).map(t => `<button type="button" class="asst__chip">${esc(t)}</button>`).join('');
  };
  const ask = q => {
    q = q.trim(); if (!q || busy) return;
    addMsg('me', q, true); setChips([]); busy = true;
    const typing = addMsg('bot', '<span class="asst__dots" aria-label="Yazıyor"><i></i><i></i><i></i></span>');
    setTimeout(() => {
      let res;
      try { res = answer(q); } catch (e) { res = { html: '<p>Bir sorun oluştu. Birazdan tekrar dener misin?</p>', chips: FAQ_CHIPS }; }
      typing.remove(); addMsg('bot', res.html); setChips(res.chips); busy = false;
    }, reduceMotion ? 0 : 450);
  };
  const open = () => {
    panel.hidden = false; fab.setAttribute('aria-expanded', 'true'); root.classList.add('is-open'); hint.hidden = true;
    try { sessionStorage.setItem('k_asst_hint', '1'); } catch (e) { /* özel pencere */ }
    if (!greeted) { greeted = true; addMsg('bot', para('Merhaba! Ben Kinetics Asistan. Renk önerebilir, ürün bulabilir, kargo ve ödeme sorularını yanıtlayabilirim.')); setChips(FAQ_CHIPS); }
    if (isMobile()) document.body.classList.add('asst-open');
    setTimeout(() => input.focus({ preventScroll: true }), 30);
  };
  const close = () => {
    panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); root.classList.remove('is-open'); document.body.classList.remove('asst-open');
    fab.focus({ preventScroll: true });
  };
  fab.addEventListener('click', () => (panel.hidden ? open() : close()));
  $a('#asst-close').addEventListener('click', close);
  $a('#asst-hint-x').addEventListener('click', () => { hint.hidden = true; try { sessionStorage.setItem('k_asst_hint', '1'); } catch (e) { /* özel pencere */ } });
  hint.querySelector('p').addEventListener('click', open);
  form.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; ask(v); });
  chipsBox.addEventListener('click', e => { const c = e.target.closest('.asst__chip'); if (c) ask(c.textContent); });
  panel.addEventListener('click', e => { if (isMobile() && e.target.closest('a[href^="#/"]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });

  /* ilk ziyarette kısa bir karşılama; kapatılırsa ya da açılırsa bir daha çıkmaz */
  let seen = false;
  try { seen = sessionStorage.getItem('k_asst_hint') === '1'; } catch (e) { /* özel pencere */ }
  if (!seen) setTimeout(() => { if (panel.hidden) { hint.hidden = false; setTimeout(() => { hint.hidden = true; }, 9000); } }, 5000);
}
window.initAssistant = initAssistant;
