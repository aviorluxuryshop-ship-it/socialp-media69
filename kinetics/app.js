/* Kinetics Türkiye — demo mağaza (bağımlılıksız, statik)
   Rotalar: #/  #/kategori/:slug  #/urun/:slug  #/koleksiyonlar  #/koleksiyon/:slug
            #/kampanyalar  #/egitimler  #/ara/:q  #/sepet  #/odeme  #/siparis/:no */
'use strict';

// Demo ayarları: gerçek mağaza kuralları netleşince güncellenecek yer tutucular.
const DEMO = { freeShip: 3000, shipFee: 89.9, codFee: 39.9 };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const norm = s => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel pencere */ } },
};

const I = {
  check: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
  truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>',
  chev: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  minus: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
};

let D = null;           // data.json
let P = new Map();      // id -> ürün
let S = new Map();      // slug -> ürün
let C = new Map();      // iç kategori (ürün türü) slug -> kategori
let TM = new Map();     // ana kategori slug -> ana kategori (Kinetics_Kategoriler.xlsx)
const POLISH = new Set(['kalici-oje', 'gunluk-oje', 'biobased']);
const SYN = {
  'kalici-oje': 'kalici oje shield gel polish kalici',
  'gunluk-oje': 'gunluk oje solargel nail polish lambasiz',
  'base-top-coat': 'base coat top coat taban ust kat rubber fiber ceramic max',
  'jeller': 'jel gel protez jelly gel in bottle classic gel',
  'tirnak-bakimi': 'tirnak bakimi sertlestirici hardener tirnak eti yagi cuticle serum kurutucu',
  'el-ve-ayak-bakimi': 'el ayak krem losyon pedikur manikur spa peeling nemlendirici',
  'ekipmanlar': 'ekipman lamba uv led torpu firca kartela',
  'biobased': 'biobased bitki kaynakli vegan',
};

/* ---------------- yardımcılar ---------------- */
const isSale = p => p.reg > p.price;
const pct = p => Math.round((1 - p.price / p.reg) * 100);
const shadeName = p => (p.name.match(/[–-]\s*([^–#]+?)\s*,?\s*#\d{3}/) || [])[1] || p.name;
const lineOf = p => p.cat === 'kalici-oje' ? 'Shield kalıcı oje' : p.cat === 'gunluk-oje' ? (p.camp ? 'SolarGel set' : 'SolarGel günlük oje') : (mainOf(p)?.sub || mainOf(p)?.m)?.name || C.get(p.cat)?.name || '';
/* Eski iç kategori adresleri yeni ana/alt kategoriye yönlenir */
const LEGACY = { 'kalici-oje': ['shield-kalici-oje', 'renkler'], 'gunluk-oje': ['solargel-gunluk-oje', 'renkler'], 'base-top-coat': ['shield-kalici-oje', 'baz-katlar'], 'jeller': ['gel-sistem'], 'biobased': ['shield-kalici-oje', 'biobased-serisi'], 'oje-ve-tirnak-bakimi': ['solargel-gunluk-oje'], 'protez-sistemler': ['gel-sistem'], 'cilt-bakimi': ['el-ve-ayak-bakimi'], 'yardimci-araclar': ['ekipmanlar'], 'deneme-kitleri': ['solargel-gunluk-oje', 'gunluk-oje-deneme-setleri'] };
const placesOf = p => p.places || (TM.has(p.cat) ? [p.cat] : LEGACY[p.cat] ? [LEGACY[p.cat].join('/')] : []);
const resolveCat = (m, sub) => TM.has(m) ? [m, sub] : (LEGACY[m] ? [LEGACY[m][0], LEGACY[m][1]] : [m, sub]);
const inMain = (p, m) => placesOf(p).some(x => x === m || x.startsWith(m + '/'));
const inSub = (p, m, sub) => placesOf(p).includes(m + '/' + sub);
const visibleIn = (slug, sub) => { const [m, sb] = resolveCat(slug, sub); return D.products.filter(p => (!p.hidden || p.camp) && (sb ? inSub(p, m, sb) : inMain(p, m))); };
const mainOf = p => { const [m, sb] = (placesOf(p)[0] || '').split('/'); const mm = TM.get(m); return mm ? { m: mm, sub: mm.subs.find(x => x.slug === sb) || null } : null; };
const proTag = '<i class="pro">Pro</i>';
const imgUrl = s => /^(data:|https?:|blob:)/.test(s) ? s : 'img/' + s;
const img = (src, alt, cls = '', eager = false, w = 600) =>
  `<img src="${imgUrl(src)}" alt="${esc(alt)}" width="${w}" height="${w}" ${cls ? `class="${cls}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;

function priceHTML(p, cls = 'card__price') {
  if (p.variants) return `<p class="${cls} price"><span>${money(p.fromPrice)}'den</span></p>`;
  return isSale(p)
    ? `<p class="${cls} price"><span class="sale">${money(p.price)}</span><s>${money(p.reg)}</s></p>`
    : `<p class="${cls} price"><span>${money(p.price)}</span></p>`;
}

function card(p) {
  const polish = POLISH.has(p.cat) && p.code;
  const badge = !p.stock ? '<span class="badge badge--out">Tükendi</span>' : isSale(p) ? `<span class="badge badge--sale">%${pct(p)} indirim</span>` : p.col ? '<span class="badge">Yeni</span>' : '';
  const meta = polish ? `<span class="dot" style="background:${p.hex}"></span>#${p.code} ${esc(p.attrs['Ana Renk'] || '')}` : esc(lineOf(p));
  const low = !p.variants && p.stock && p.qty > 0 && p.qty <= 10 && isSale(p) ? `<p class="card__low">Son ${p.qty} adet</p>` : '';
  return `<article class="card">
    <div class="card__media">${badge}${img(p.img[0], nm(p))}${p.img[1] ? img(p.img[1], '', 'alt') : ''}</div>
    <p class="card__meta">${meta}</p>
    <h3 class="card__name"><a href="#/urun/${p.slug}">${esc(nm(p))}</a></h3>
    ${priceHTML(p)}${low}
    ${p.variants ? `<a class="card__add card__add--link" href="#/urun/${p.slug}">${p.stock ? p.variants.map(v => v.ml + ' ml').join(' / ') + ' seç' : 'Stokta yok'}</a>` : `<button class="card__add" data-add="${p.id}" ${p.stock ? '' : 'disabled'}>${p.stock ? 'Sepete ekle' : 'Stokta yok'}</button>`}
  </article>`;
}
const grid = (list, cls = 'grid') => `<div class="${cls}">${list.map(card).join('')}</div>`;
const PAGE = 48;
const listHTML = (l, st) => { const n = Math.min(l.length, st.n || PAGE); return grid(l.slice(0, n)) + (n < l.length ? `<div class="more"><button class="btn btn--ghost" type="button" data-more>Daha fazla göster (${l.length - n} ürün)</button></div>` : ''); };
const paged = (l, st, sig, draw) => { if (st.sig !== sig) { st.sig = sig; st.n = PAGE; } const html = listHTML(l, st); return { html, bind: () => $('[data-more]')?.addEventListener('click', () => { st.n = (st.n || PAGE) + PAGE; draw(); }) }; };
const recSort = l => [...l].sort((a, b) => (a.places ? 1 : 0) - (b.places ? 1 : 0) || (b.stock ? 1 : 0) - (a.stock ? 1 : 0));

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ---------------- sepet ---------------- */
const Cart = {
  items: store.get('k_cart', []),
  save() { store.set('k_cart', this.items); this.render(); },
  add(id, qty = 1) {
    const p = P.get(+id); if (!p || !p.stock) return;
    const it = this.items.find(i => i.id === p.id);
    if (p.qty != null && (it ? it.qty : 0) + qty > p.qty) { toast(`Bu üründen stokta yalnızca ${p.qty} adet var.`); return; }
    if (it) it.qty = Math.min(99, it.qty + qty); else this.items.push({ id: p.id, qty });
    this.save();
    const b = $('#cart-btn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    showAddbar(p, qty);
  },
  set(id, qty) { const it = this.items.find(i => i.id === +id); if (!it) return; const p = P.get(+id); const cap = p && p.qty != null ? Math.max(1, p.qty) : 99; if (p && p.qty != null && qty > cap) toast(`Bu üründen stokta yalnızca ${p.qty} adet var.`); it.qty = Math.max(1, Math.min(99, cap, qty)); this.save(); },
  remove(id) { this.items = this.items.filter(i => i.id !== +id); this.save(); },
  clear() { this.items = []; this.save(); },
  lines() { return this.items.map(i => ({ ...i, p: P.get(i.id) })).filter(l => l.p); },
  count() { return this.lines().reduce((a, l) => a + l.qty, 0); },
  subtotal() { return this.lines().reduce((a, l) => a + l.qty * l.p.price, 0); },
  savings() { return this.lines().reduce((a, l) => a + l.qty * (l.p.reg - l.p.price), 0); },
  shipping() { const s = this.subtotal(); return s === 0 || s >= DEMO.freeShip ? 0 : DEMO.shipFee; },
  render() {
    const n = this.count();
    const c = $('#cart-count'); c.textContent = n; c.dataset.n = n;
    $('#cart-btn').setAttribute('aria-label', `Sepet, ${n} ürün`);
    if (location.hash.startsWith('#/sepet')) renderRoute(false);
  },
};

function lineHTML(l, editable = true) {
  return `<div class="line">
    ${img(l.p.img[0], l.p.name)}
    <div><p class="line__name"><a href="#/urun/${l.p.slug}">${esc(l.p.name)}</a></p>
      <p class="line__meta">${l.qty} adet × ${money(l.p.price)}</p>
      ${editable ? `<button class="rm" data-rm="${l.id}">Kaldır</button>` : ''}</div>
    <p class="price"><strong>${money(l.qty * l.p.price)}</strong></p>
  </div>`;
}
function freeShipHTML() {
  const sub = Cart.subtotal(); const left = DEMO.freeShip - sub;
  const w = Math.min(100, (sub / DEMO.freeShip) * 100);
  const done = left <= 0;
  return `<div class="freeship ${done ? 'is-done' : ''}" role="status">
    <div class="freeship__row">${I.truck}<p>${done ? '<strong>Kargo ücretsiz!</strong> Siparişin ücretsiz gönderilecek.' : `Ücretsiz kargo için <strong class="freeship__amt">${money(left)}</strong> daha ekle`}</p></div>
    <div class="freeship__bar" aria-hidden="true"><i style="width:${w}%"></i></div>
    ${done ? '' : `<p class="freeship__sub">${money(DEMO.freeShip)} ve üzeri siparişlerde kargo bedava.</p>`}
  </div>`;
}
// Sepete eklenince sepet açılmaz: altta bildirim çıkar, müşteri isterse sepete gider.
// Sepetten geri dönünce eklediği ürünün sayfasına döner.
let returnTo = store.get('k_return', '');
let addbarTimer = null;
function showAddbar(p, qty) {
  const bar = $('#addbar');
  $('#addbar-img').src = imgUrl(p.img[0]);
  $('#addbar-title').textContent = qty > 1 ? `${qty} adet sepete eklendi` : 'Ürün sepete eklendi';
  $('#addbar-name').textContent = p.name;
  const left = DEMO.freeShip - Cart.subtotal();
  $('#addbar-ship').textContent = left > 0 ? `Ücretsiz kargoya ${money(left)} kaldı` : 'Kargo ücretsiz';
  bar.hidden = false;
  requestAnimationFrame(() => bar.classList.add('show'));
  clearTimeout(addbarTimer);
  addbarTimer = setTimeout(hideAddbar, 9000);
}
function flashAdded(btn) {
  if (!btn || btn.classList.contains('is-added')) return;
  const txt = btn.textContent;
  btn.classList.add('is-added'); btn.textContent = 'Eklendi ✓';
  setTimeout(() => { btn.classList.remove('is-added'); btn.textContent = txt; }, 1600);
}
function hideAddbar() {
  const bar = $('#addbar');
  if (bar.matches(':hover') || bar.contains(document.activeElement)) { addbarTimer = setTimeout(hideAddbar, 3000); return; }
  bar.classList.remove('show');
  setTimeout(() => { if (!bar.classList.contains('show')) bar.hidden = true; }, 300);
}
function goBackFromCart() {
  const target = returnTo || '#/urunler';
  if (prevHash === target) history.back(); else location.hash = target;
}

/* ---------------- arama ---------------- */
let IDX = [];
function buildIndex() {
  IDX = D.products.map(p => ({
    p, name: norm(p.name),
    hay: norm([p.name, C.get(p.cat)?.name, SYN[p.cat], lineOf(p), Object.values(p.attrs).join(' '), p.code && '#' + p.code, p.col, p.short].join(' ')),
  }));
}
function search(q) {
  const toks = norm(q).replace(/#/g, ' #').split(/\s+/).filter(Boolean).map(t => t.replace(/^#/, ''));
  if (!toks.length) return { cats: [], cols: [], prods: [] };
  const cats = D.cats.filter(c => toks.some(t => t.length > 1 && norm(c.name + ' ' + SYN[c.slug]).includes(t)));
  const cols = D.cols.filter(c => toks.some(t => t.length > 1 && norm(c.name + ' ' + c.season).includes(t)));
  const prods = IDX.filter(r => toks.every(t => r.hay.includes(t)))
    .map(r => ({ p: r.p, s: toks.reduce((a, t) => a + (r.name.includes(t) ? 3 : 1) + (r.p.code === t ? 10 : 0), 0) + (r.p.hidden ? 0 : 1) + (r.p.stock ? 1 : 0) }))
    .sort((a, b) => b.s - a.s).map(r => r.p);
  return { cats, cols, prods };
}
function hl(text, q) {
  let out = esc(text);
  norm(q).split(/\s+/).filter(t => t.length > 1).forEach(t => {
    const n = norm(text); const i = n.indexOf(t.replace(/^#/, ''));
    if (i >= 0) { const raw = text.slice(i, i + t.replace(/^#/, '').length); out = out.replace(esc(raw), `<mark>${esc(raw)}</mark>`); }
  });
  return out;
}
function setupSearch() {
  const input = $('#q'), box = $('#suggest'), form = $('#search-form');
  let active = -1;
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
  const opts = () => $$('[role=option]', box);
  const move = d => {
    const o = opts(); if (!o.length) return;
    active = (active + d + o.length) % o.length;
    o.forEach((el, i) => el.setAttribute('aria-selected', i === active));
    o[active].scrollIntoView({ block: 'nearest' });
  };
  const show = () => {
    const q = input.value.trim();
    if (q.length < 2) { close(); return; }
    const r = search(q);
    let h = '';
    if (r.cats.length || r.cols.length) h += `<div class="suggest__group"><p class="suggest__h">Kategoriler ve koleksiyonlar</p>${
      r.cats.map(c => `<a role="option" class="suggest__item" href="#/kategori/${c.slug}"><span class="s-name">${hl(c.name, q)}</span><span class="s-meta">${visibleIn(c.slug).length} ürün</span></a>`).join('')}${
      r.cols.map(c => `<a role="option" class="suggest__item" href="#/koleksiyon/${c.slug}"><span class="s-name">${esc(c.name)} koleksiyonu</span><span class="s-meta">${esc(c.season)}</span></a>`).join('')}</div>`;
    if (r.prods.length) h += `<div class="suggest__group"><p class="suggest__h">Ürünler</p>${r.prods.slice(0, 6).map(p =>
      `<a role="option" class="suggest__item" href="#/urun/${p.slug}">${img(p.img[0], '')}<span class="s-name">${hl(p.name, q)}<br><span class="s-meta">${esc(lineOf(p))}</span></span><span class="price">${money(p.price)}</span></a>`).join('')}</div>
      <a role="option" class="suggest__all" href="#/ara/${encodeURIComponent(q)}">Tüm sonuçları gör (${r.prods.length})</a>`;
    if (!h) h = `<p class="suggest__empty">"${esc(q)}" için sonuç yok. Renk kodunu (#689) ya da ürün adını deneyin.</p>`;
    box.innerHTML = h; box.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1;
  };
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(show, 90); });
  input.addEventListener('focus', show);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); opts()[active].click(); }
  });
  form.addEventListener('submit', e => { e.preventDefault(); const q = input.value.trim(); if (q) { location.hash = '#/ara/' + encodeURIComponent(q); close(); input.blur(); } });
  box.addEventListener('click', e => { if (e.target.closest('a')) { close(); input.blur(); } });
  document.addEventListener('click', e => { if (!form.contains(e.target)) close(); });
}

/* ---------------- menü ---------------- */
const CARET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const SEARCH_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
/* Fırsat Reyonu: panelden seçilen (p.deal) ve stokta olan ürünler; en az kalan başta. Demoda data.json'da 10 ürün işaretli */
function dealsOf() { return D.products.filter(p => p.deal && !p.hidden && p.stock && !p.camp).sort((x, y) => (x.qty > 0 ? x.qty : 1e9) - (y.qty > 0 ? y.qty : 1e9) || pct(y) - pct(x)); }
function menuDef() {
  return [
    ...D.tree.map(m => {
      const subs = m.subs.map(x => [x.name, `#/kategori/${m.slug}/${x.slug}`, `${visibleIn(m.slug, x.slug).length} ürün`, x.pro, visibleIn(m.slug, x.slug).length]).filter(x => x[4]);
      return { t: m.name, h: '#/kategori/' + m.slug, sub: subs.length ? subs : null };
    }),
    { t: 'Koleksiyonlar', h: '#/koleksiyonlar', sub: [...D.cols.map(c => [c.name, '#/koleksiyon/' + c.slug, c.season]), ['Tüm koleksiyonlar', '#/koleksiyonlar']] },
    { t: 'Fırsat Reyonu', h: '#/firsat-reyonu', sale: true, sub: [['Tüm fırsatlar', '#/firsat-reyonu', dealsOf().length + ' ürün'], ['Kampanyalar ve setler', '#/kampanyalar']] },
  ];
}
const subMeta = x => x[2] || '';
function setupNav() {
  const items = menuDef();
  $('#nav-list').innerHTML = items.map((m, i) => m.sub
    ? `<li class="nav__item has-sub"><a href="${m.h}">${esc(m.t)}</a><button type="button" class="nav__caret" aria-expanded="false" aria-controls="sub-${i}" aria-label="${esc(m.t)} alt menüsü">${CARET}</button>
        <ul class="nav__sub" id="sub-${i}">${m.sub.map(x => `<li><a href="${x[1]}"><span>${esc(x[0])}</span><span class="pro-col">${x[3] ? proTag : ''}</span><small>${esc(subMeta(x))}</small></a></li>`).join('')}</ul></li>`
    : `<li class="nav__item${m.sale ? ' nav__item--sale' : ''}"><a href="${m.h}">${esc(m.t)}</a></li>`).join('');
  const closeAll = () => $$('.nav__item.open').forEach(li => { li.classList.remove('open'); li.querySelector('.nav__caret').setAttribute('aria-expanded', 'false'); });
  $('#nav-list').addEventListener('click', e => {
    const c = e.target.closest('.nav__caret');
    if (c) { const li = c.parentElement, o = !li.classList.contains('open'); closeAll(); li.classList.toggle('open', o); c.setAttribute('aria-expanded', o); return; }
    if (e.target.closest('.nav__sub a')) { closeAll(); const li = e.target.closest('.nav__item'); li.classList.add('closing'); setTimeout(() => li.classList.remove('closing'), 400); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
  document.addEventListener('click', e => { if (!e.target.closest('.nav__item')) closeAll(); });

  $('#mobile-list').innerHTML = items.map((m, i) => m.sub
    ? `<li class="mnav__grp"><button type="button" class="mnav__top mnav__btn" aria-expanded="false" aria-controls="msub-${i}"><span>${esc(m.t)}</span>${CARET}</button><ul id="msub-${i}" hidden><li><a href="${m.h}" class="mnav__all">Tümünü gör</a></li>${m.sub.map(x => `<li><a href="${x[1]}"><span>${esc(x[0])}</span><span class="pro-col">${x[3] ? proTag : ''}</span><small>${esc(subMeta(x))}</small></a></li>`).join('')}</ul></li>`
    : `<li class="mnav__grp"><a class="mnav__top" href="${m.h}">${esc(m.t)}</a></li>`).join('') +
    `<li class="mnav__grp"><a class="mnav__top" href="#/dijital">Kinetics Dijital <small>Yakında</small></a></li><li class="mnav__grp"><a class="mnav__top" href="#/egitimler">Eğitimler</a></li><li class="mnav__grp"><a class="mnav__top" href="#/hakkinda">Kinetics Hakkında</a></li><li class="mnav__grp"><a class="mnav__top" href="#/sepet">Sepetim</a></li>`;
  $('#mobile-list').addEventListener('click', e => {
    const b = e.target.closest('.mnav__btn'); if (!b) return;
    const open = b.getAttribute('aria-expanded') !== 'true';
    $$('.mnav__btn').forEach(x => { x.setAttribute('aria-expanded', 'false'); $('#' + x.getAttribute('aria-controls')).hidden = true; });
    b.setAttribute('aria-expanded', open); $('#' + b.getAttribute('aria-controls')).hidden = !open;
  });

  // üst menü sayfayla birlikte iner; yükseklik, sayfa içi yapışkan çubuklar için CSS değişkeni olur
  const hdr = $('#header');
  const setH = () => document.documentElement.style.setProperty('--hdr-h', hdr.offsetHeight + 'px');
  setH(); if ('ResizeObserver' in window) new ResizeObserver(setH).observe(hdr);
  // telefonda kaydırınca arama satırı gizlenir; büyüteç düğmesi geri açar
  const sb = document.createElement('button');
  sb.type = 'button'; sb.className = 'icon-btn header__search-btn'; sb.setAttribute('aria-label', 'Ara'); sb.innerHTML = SEARCH_ICO;
  $('.header__actions').insertBefore(sb, $('#account-btn'));
  sb.addEventListener('click', () => { hdr.classList.toggle('search-open'); if (hdr.classList.contains('search-open')) $('#q').focus(); });
  window.addEventListener('scroll', () => { if (scrollY < 8) hdr.classList.remove('search-open'); }, { passive: true });

  const mn = $('#mobile-nav'), mb = $('#menu-btn');
  const setMn = o => { mn.hidden = !o; mb.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; if (o) $('#menu-close').focus(); else mb.focus(); };
  mb.addEventListener('click', () => setMn(true));
  $('#menu-close').addEventListener('click', () => setMn(false));
  mn.addEventListener('click', e => { if (e.target.closest('a')) { mn.hidden = true; mb.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; } });
  $('#footer-cats').innerHTML = D.tree.map(c => `<li><a href="#/kategori/${c.slug}">${esc(c.name)}</a></li>`).join('');
}

/* ---------------- ton gezgini (imza bileşen) ---------------- */
function explorerHTML(col, id, opt = {}) {
  return `<section class="explorer" id="${id}" aria-label="${esc(col.name)} koleksiyonu ton seçici">
    <div class="explorer__media"><img alt="" width="900" height="900"></div>
    <div class="explorer__body">
      <p class="explorer__col"><b>${esc(col.name.toUpperCase())}</b>${esc(col.season)}</p>
      <h2 class="explorer__name"><span data-x="name"></span><span class="explorer__code" data-x="code"></span></h2>
      <div class="chips" role="group" aria-label="Ton seç">${col.shades.map((s, i) => {
        const p = P.get(s.shield || s.solargel);
        return `<button class="chip-swatch" style="background:${p.hex}" data-i="${i}" aria-pressed="false" aria-label="${esc(shadeName(p))} #${s.code}"></button>`;
      }).join('')}</div>
      ${opt.shieldOnly ? '' : `<div class="formula" role="group" aria-label="Formül seç">
        <button data-f="shield" aria-pressed="true"><small>Kalıcı oje</small><strong>Shield</strong></button>
        <button data-f="solargel" aria-pressed="false"><small>Günlük oje</small><strong>SolarGel</strong></button>
      </div>`}
      <div class="explorer__buy"><span class="explorer__price price" data-x="price"></span>
        <button class="btn btn--light" data-x="add">Sepete ekle</button>
        <a class="link" data-x="link">Ürün detayı</a></div>
      <p class="explorer__note">${opt.shieldOnly ? 'Shield kalıcı oje renkleri: HEMA ve TPO içermez, yüksek pigmentlidir ve UV/LED lambada kürlenir.' : 'Aynı renk iki formülde: Shield kalıcı oje ve SolarGel günlük oje aynı isim ve numarayı taşır. Salonda kalıcı, evde günlük; ton değişmez.'}</p>
    </div>
  </section>`;
}
function mountExplorer(root, col) {
  const st = { i: 0, f: 'shield' };
  const im = $('.explorer__media img', root);
  const draw = (first) => {
    const s = col.shades[st.i];
    const p = P.get(s[st.f] || s.shield || s.solargel);
    const nm = $('[data-x=name]', root); nm.textContent = shadeName(p);
    if (!first) { nm.classList.remove('swap'); void nm.offsetWidth; nm.classList.add('swap'); }
    $('[data-x=code]', root).textContent = `#${s.code} ${p.attrs['Ana Renk'] || ''} ${p.attrs['Bitiş'] ? '/ ' + p.attrs['Bitiş'] : ''}`;
    $('[data-x=price]', root).textContent = money(p.price);
    const add = $('[data-x=add]', root); add.dataset.add = p.id; add.disabled = !p.stock; add.textContent = p.stock ? 'Sepete ekle' : 'Stokta yok';
    $('[data-x=link]', root).href = '#/urun/' + p.slug;
    root.style.setProperty('--accent', p.hex);
    $$('.chip-swatch', root).forEach((b, i) => b.setAttribute('aria-pressed', i === st.i));
    $$('.formula button', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.f === st.f));
    const src = imgUrl(p.img[1] || p.img[0]);
    if (first || reduceMotion) { im.src = src; im.alt = `${shadeName(p)} manikür görünümü`; return; }
    im.classList.add('out');
    const pre = new Image(); pre.src = src;
    pre.onload = () => { im.src = src; im.alt = `${shadeName(p)} manikür görünümü`; requestAnimationFrame(() => im.classList.remove('out')); };
  };
  root.addEventListener('click', e => {
    const c = e.target.closest('.chip-swatch'); if (c) { st.i = +c.dataset.i; draw(); }
    const f = e.target.closest('.formula button'); if (f) { st.f = f.dataset.f; draw(); }
  });
  // koleksiyon görsellerini arka planda hazırla
  setTimeout(() => col.shades.forEach(s => { const p = P.get(s.shield); if (p?.img[1]) new Image().src = 'img/' + p.img[1]; }), 1500);
  draw(true);
}

/* ---------------- sayfalar ---------------- */
/* Geri dön: site içinde gelinen sayfaya döner; sayfa doğrudan açıldıysa bir üst sayfaya gider */
const NAVSTACK = [];
function trackNav() {
  const h = location.hash || '#/';
  if (NAVSTACK.length > 1 && NAVSTACK[NAVSTACK.length - 2] === h) NAVSTACK.pop();
  else if (NAVSTACK[NAVSTACK.length - 1] !== h) NAVSTACK.push(h);
}
function goBack(fallback) {
  if (NAVSTACK.length > 1) history.back();
  else location.hash = fallback || '#/';
}
const backBtn = href => `<button type="button" class="back-btn" data-back="${href}">${I.chev}Geri dön</button>`;
function crumbBar(withBack, items) {
  const parent = [...items].reverse().find(([h]) => h);
  return `<div class="crumbs wrap">${withBack ? backBtn(parent ? parent[0] : '#/') : ''}<nav class="crumbs__path" aria-label="Sayfa yolu"><a href="#/">Ana sayfa</a>${items.map(([h, t]) => `<span aria-hidden="true">/</span>${h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}`).join('')}</nav></div>`;
}
const crumbs = (...items) => crumbBar(true, items);

const CAT_PHOTO = {
  'solargel-gunluk-oje': ['m/cat-gunluk.webp', 'SolarGel günlük oje şişeleri beyaz zemin üzerinde'],
  'tirnak-bakimi': ['m/cat-tirnak.webp', 'Grapeseed Nail Serum kutusu ve şişesi'],
  'shield-kalici-oje': ['m/cat-kalici.webp', 'Shield kalıcı oje şişeleri krem zemin üzerinde'],
  'gel-sistem': ['m/cat-jeller.webp', 'Üst üste dizilmiş Jelly Gel kavanozları'],
  'el-ve-ayak-bakimi': ['m/cat-el-ayak.webp', 'Pedicure SPA Pro topuk kremi'],
  'ekipmanlar': ['m/cat-ekipman.webp', 'Kinetics UV LED lamba'],
};
const DIGITAL_ITEMS = [
  ['Müşterilere özel avantajlar', 'Kayıtlı Kinetics müşterileri için hazırlanıyor.'],
  ['Kampanyalardan ilk haberdar ol', 'Yeni koleksiyon ve fırsatlar için erken erişim planlanıyor.'],
  ['Salon ve uzman içerikleri', 'Kinetics ürünlerini en iyi kullanmak için rehberler hazırlanıyor.'],
];
function pageHome() {
  const slow = D.cols.find(c => c.slug === 'slow');
  const bot = D.cols.find(c => c.slug === 'botanica');
  const botHex = bot.shades.map(s => P.get(s.shield).hex);
  const slowHex = slow.shades.map(s => P.get(s.shield).hex);
  const deals = dealsOf(), maxPct = Math.max(...deals.map(pct), 0), dealLow = deals.filter(p => p.qty > 0 && p.qty <= 10).length;
  const best = (D.pop || D.products.map(p => p.id)).map(id => P.get(id)).filter(p => p && !p.hidden && p.stock).slice(0, 8);

  return `
  <section class="hero" aria-roledescription="carousel" aria-label="Kampanyalar ve koleksiyonlar" data-tone="light">
    <div class="hero__track">
      <article class="slide slide--botanica slide--bleed" aria-roledescription="slide" aria-label="1 / 3" data-tone="light">
        <div class="slide__text">
          <p class="slide__kicker">${esc(bot.season)} koleksiyonu</p>
          <h1 class="slide__title slide__title--tracked" lang="en">Botanica</h1>
          <p class="slide__lead">${esc(bot.desc)}</p>
          <div class="swatch-row" aria-hidden="true">${botHex.map(h => `<span style="background:${h}"></span>`).join('')}</div>
          <div><a class="btn btn--light" href="#/koleksiyon/botanica">Koleksiyonu keşfet</a></div>
        </div>
        <div class="slide__media" style="background:#011616"><picture><source media="(max-width: 760px)" srcset="img/m/kv-botanica.webp"><img src="img/m/banner-botanica.webp" alt="Kırmızı elbiseli model tropik yapraklar arasında Kinetics oje tutuyor" width="1600" height="567" fetchpriority="high" decoding="async"></picture></div>
      </article>
      <article class="slide slide--dark" aria-roledescription="slide" aria-label="2 / 3" data-tone="light">
        <div class="slide__text">
          <p class="slide__kicker">Sonbahar 2026 koleksiyonu</p>
          <h2 class="slide__title slide__title--tracked" lang="en">Slow</h2>
          <p class="slide__lead">Sekiz sakin ton. Kalıcı ve günlük ojede aynı renk.</p>
          <div class="swatch-row" aria-hidden="true">${slowHex.map(h => `<span style="background:${h}"></span>`).join('')}</div>
          <div><a class="btn btn--light" href="#/koleksiyon/slow">Koleksiyonu keşfet</a></div>
        </div>
        <div class="slide__media" style="background:#fff">${img('m/hero-slow.webp', 'Slow tonunda manikür ve SolarGel şişesi', '', false, 1400)}</div>
      </article>
      <article class="slide slide--deals" aria-roledescription="slide" aria-label="3 / 3" data-tone="light">
        <div class="slide__text">
          <p class="slide__kicker">Sınırlı stok</p>
          <h2 class="slide__title">Fırsat<br>Reyonu</h2>
          <p class="slide__lead">Seçili ürünlerde %${maxPct}'e varan indirim. Adetler sınırlı, biten ürün geri gelmeyebilir.</p>
          <div><a class="btn btn--light" href="#/firsat-reyonu">Fırsat Reyonu'na git</a></div>
        </div>
        <div class="slide__media deals-art" aria-hidden="true"><span class="deals-art__pct">%</span><span class="deals-art__txt">Stoklarla sınırlı</span></div>
      </article>
    </div>
    <div class="hero__ui">
      <button class="hero__pause" aria-label="Otomatik geçişi durdur">${I.pause}</button>
      <div class="hero__dots" role="group" aria-label="Slayt seç">${[1, 2, 3].map(n => `<button class="hero__dot" aria-label="${n}. slayt" ${n === 1 ? 'aria-current="true"' : ''}><i></i></button>`).join('')}</div>
    </div>
  </section>

  <section class="section section--best" id="best" aria-labelledby="best-t">
    <div class="wrap">
      <div class="section__head"><div><h2 class="section__title" id="best-t">Çok satanlar</h2><p class="section__sub">Müşterilerimizin en çok tercih ettiği ürünler.</p></div><a class="link" href="#/urunler">Tüm ürünleri gör</a></div>
      ${grid(best)}
    </div>
  </section>

  ${explorerHTML(slow, 'home-explorer', { shieldOnly: true })}

  <section class="samecolor" aria-label="Origin koleksiyon filmi">
    <video muted loop playsinline autoplay preload="metadata" poster="video/origin.webp" aria-hidden="true"><source src="video/origin.mp4" type="video/mp4"></video>
    <div class="samecolor__text"><h2>Same Color</h2><p>Shield kalıcı oje ile SolarGel günlük oje aynı tonu, aynı numarayla taşır. Rengini bir kez seç, iki formülde kullan.</p></div>
  </section>

  <section class="section" id="discover" aria-labelledby="discover-t">
    <div class="wrap">
      <div class="section__head"><div><h2 class="section__title" id="discover-t">Ürünleri keşfet</h2><p class="section__sub">Aradığın kategoriyi seç.</p></div></div>
      <div class="cats cats--big">${D.tree.map(c => { const sl = c.slug, ph = CAT_PHOTO[sl];
        return `<a class="cat-tile cat-tile--photo${ph[2] === 'dark' ? ' cat-tile--dark' : ''}" href="#/kategori/${sl}"><div class="cat-tile__img">${img(ph[0], ph[1], '', false, 800)}</div><div class="cat-tile__cap"><div><strong>${esc(c.name)}</strong><small>${visibleIn(sl).length} ürün</small></div><span class="cat-tile__arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div></a>`; }).join('')}</div>
    </div>
  </section>

  <section class="section section--ink" id="digital" aria-labelledby="digital-t">
    <div class="wrap digital">
      <div class="digital__text">
        <p class="digital__tag">Yakında</p>
        <h2 class="section__title" id="digital-t">Kinetics Dijital</h2>
        <p class="section__sub">Kinetics müşterilerini bekleyen avantajlar için yeni bir dijital alan hazırlıyoruz. Detaylar çok yakında burada.</p>
        <a class="btn btn--light" href="#/dijital" style="margin-top:28px">Kinetics Dijital'i incele</a>
      </div>
      <ul class="digital__list">${DIGITAL_ITEMS.map(x => `<li><strong>${esc(x[0])}</strong><span>${esc(x[1])}</span><em>Hazırlanıyor</em></li>`).join('')}</ul>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section__head"><div><h2 class="section__title">Koleksiyonlar</h2><p class="section__sub">Her sezon sekiz yeni ton; her ton hem kalıcı hem günlük ojede.</p></div><a class="link" href="#/koleksiyonlar">Tüm koleksiyonlar</a></div>
      <div class="cols">${D.cols.map(colCard).join('')}</div>
    </div>
  </section>`;
}

function mountHome() {
  // slayt
  const hero = $('.hero'), slides = $$('.slide', hero), dots = $$('.hero__dot', hero), pb = $('.hero__pause', hero);
  let i = 0, paused = reduceMotion;
  const go = n => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('is-active', k === i); s.setAttribute('aria-hidden', k !== i); s.inert = k !== i; });
    dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    hero.dataset.tone = slides[i].dataset.tone;
  };
  const setPaused = v => { paused = v; hero.classList.toggle('is-paused', v); pb.innerHTML = v ? I.play : I.pause; pb.setAttribute('aria-label', v ? 'Otomatik geçişi başlat' : 'Otomatik geçişi durdur'); };
  // aktif noktadaki çizgi dolunca sonraki slayta geç; üzerine gelince ya da odakta durur (CSS)
  hero.addEventListener('animationend', e => { if (e.animationName === 'dotfill') go(i + 1); });
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  pb.addEventListener('click', () => setPaused(!paused));
  // elle kaydırma: parmak ya da fare ile sola/sağa sürükle; ok tuşları da çalışır
  const track = $('.hero__track', hero);
  let sx = 0, sy = 0, sid = null, moved = false;
  track.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; sx = e.clientX; sy = e.clientY; sid = e.pointerId; moved = false; });
  const end = e => {
    if (sid !== e.pointerId) return; sid = null;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { moved = true; go(i + (dx < 0 ? 1 : -1)); }
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', () => { sid = null; });
  track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  track.addEventListener('dragstart', e => e.preventDefault());
  hero.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { go(i + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { go(i - 1); e.preventDefault(); } });
  void hero.offsetWidth; // ilk slayt da sırayla belirsin
  go(0); setPaused(paused);
  // ton gezgini
  mountExplorer($('#home-explorer'), D.cols.find(c => c.slug === 'slow'));
}

function mountVideo(box) {
  if (!box) return;
  const v = $('video', box), b = $('.vid-toggle', box);
  const set = playing => { b.innerHTML = playing ? I.pause : I.play; b.setAttribute('aria-label', playing ? 'Videoyu durdur' : 'Videoyu oynat'); };
  b.addEventListener('click', () => { if (v.paused) { v.play(); set(true); } else { v.pause(); set(false); } });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { v.play().then(() => set(true)).catch(() => {}); } else { v.pause(); set(false); } }, { threshold: .4 });
    io.observe(box);
  }
}

/* kategori */
const CAT_BAN = {
  'solargel-gunluk-oje': ['Lamba gerektirmeyen jel parlaklığı', 'SolarGel günlük ojeler kuruyunca jel gibi parlar ve lambasız çıkar. Renkler, baz kat ve top kat tek yerde.'],
  'tirnak-bakimi': ['Sağlıklı tırnak, güçlü başlangıç', 'Tırnak eti yağları ve tırnak sertleştiriciler, tırnağı hem manikürden önce hem sonra korur.'],
  'shield-kalici-oje': ['Yüksek pigmentli kalıcı oje', 'HEMA ve TPO içermeyen Shield formülü, lambada kuruyan yoğun renkler verir. Baz ve top katlarıyla tam sistem.'],
  'gel-sistem': ['Dolgu ve uzatma için jel sistemleri', 'Gel in Bottle, Classic Gel ve Jelly Gel ile tırnağı güçlendir, şekillendir ve uzat. Boyut seçeneği ürün sayfasında.'],
  'el-ve-ayak-bakimi': ['El ve ayak için nemlendirici bakım', 'Parfümlü losyonlar, el ve ayak kremleri ve SPA serileri cildi yumuşatır, manikür ve pedikürü tamamlar.'],
  'ekipmanlar': ['Salon ve evde profesyonel ekipman', 'Törpüler, fırçalar, UV LED lambalar ve salon materyalleri. Düzgün bir uygulama için doğru araç.'],
};
const catBanner = (c, sub) => { const b = CAT_BAN[c.slug] || [c.name, c.desc], ph = CAT_PHOTO[c.slug];
  return `<section class="cban" aria-label="${esc(c.name)} tanıtımı"><div class="cban__txt"><h2>${esc(sub ? sub.name : b[0])}</h2><p>${esc(sub ? c.name + ' içinde ' + visibleIn(c.slug, sub.slug).length + ' ürün. ' + b[1].split('. ')[0] + '.' : b[1])}</p></div>${ph ? `<div class="cban__img">${img(ph[0], ph[1], '', false, 600)}</div>` : ''}</section>`; };
const LST = { stock: false, sale: false, colors: new Set(), sort: 'rec' };
function pageCategory(slug, subSlug) {
  const c = TM.get(slug); if (!c) return pageNotFound();
  const sub = subSlug ? c.subs.find(x => x.slug === subSlug) : null; if (subSlug && !sub) return pageNotFound();
  Object.assign(LST, { stock: false, sale: false, colors: new Set(), sort: 'rec' });
  const items = visibleIn(slug, subSlug);
  const colors = [...new Map(items.filter(p => p.attrs['Ana Renk']).map(p => [p.attrs['Ana Renk'], p.hex])).entries()];
  return `${crumbs(...[['#/urunler', 'Ürünler'], sub ? ['#/kategori/' + slug, c.name] : null, [null, sub ? sub.name : c.name]].filter(Boolean))}
  <div class="wrap">${catBanner(c, sub)}
    <header class="page-head"><div><h1>${esc(sub ? c.name + ': ' + sub.name : c.name)}</h1><p>${esc(c.desc)}</p></div><p class="count" id="count"></p></header>
    <div class="listbar">
    <div class="subcats" aria-label="Kategoriler">${D.tree.map(x => `<a class="pill ${x.slug === slug ? 'is-active' : ''}" href="#/kategori/${x.slug}" ${x.slug === slug ? 'aria-current="page"' : ''}>${esc(x.name)}</a>`).join('')}</div>
    ${c.subs.some(x => visibleIn(slug, x.slug).length) ? `<div class="subcats subcats--sub" aria-label="${esc(c.name)} alt kategorileri"><a class="pill pill--sub ${sub ? '' : 'is-active'}" href="#/kategori/${slug}">Tümü <small>${visibleIn(slug).length}</small></a>${c.subs.filter(x => visibleIn(slug, x.slug).length).map(x => `<a class="pill pill--sub ${sub && sub.slug === x.slug ? 'is-active' : ''}" href="#/kategori/${slug}/${x.slug}" ${sub && sub.slug === x.slug ? 'aria-current="page"' : ''}>${esc(x.name)}${x.pro ? proTag : ''} <small>${visibleIn(slug, x.slug).length}</small></a>`).join('')}</div>` : ''}
    <div class="toolbar">
      <div class="toolbar__filters" role="group" aria-label="Filtreler">
        <button class="pill" data-flt="stock" aria-pressed="false">Stokta olanlar</button>
        <button class="pill" data-flt="sale" aria-pressed="false">İndirimli</button>
        ${colors.length > 1 ? colors.map(([n, h]) => `<button class="pill" data-color="${esc(n)}" aria-pressed="false"><span class="dot" style="background:${h}"></span>${esc(n)}</button>`).join('') : ''}
        ${colors.length > 1 ? '<button class="link clear-colors" id="clear-colors" type="button" hidden></button>' : ''}
      </div>
      <div class="select"><label for="sort" class="sr-only">Sırala</label><select id="sort">
        <option value="rec">Önerilen sıralama</option><option value="asc">Fiyat: düşükten yükseğe</option><option value="desc">Fiyat: yüksekten düşüğe</option><option value="az">İsim: A-Z</option></select></div>
    </div>
    </div>
    <div id="list"></div>
    <div style="height:80px"></div>
  </div>`;
}
function mountCategory(slug, subSlug) {
  if (!$('#sort')) return;
  const draw = () => {
    let l = visibleIn(slug, subSlug).filter(p => (!LST.stock || p.stock) && (!LST.sale || isSale(p)) && (!LST.colors.size || LST.colors.has(p.attrs['Ana Renk'])));
    if (LST.sort === 'rec') l = recSort(l);
    if (LST.sort === 'asc') l = [...l].sort((a, b) => a.price - b.price);
    if (LST.sort === 'desc') l = [...l].sort((a, b) => b.price - a.price);
    if (LST.sort === 'az') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    $('#count').textContent = `${l.length} ürün`;
    const cc = $('#clear-colors'); if (cc) { cc.hidden = !LST.colors.size; cc.textContent = `Renk seçimini temizle (${LST.colors.size})`; }
    const pg = paged(l, LST, [slug, subSlug, LST.stock, LST.sale, [...LST.colors].join(), LST.sort].join('|'), draw);
    $('#list').innerHTML = l.length ? pg.html : `<div class="empty"><h2>Bu filtrelerle ürün yok</h2><p>Bir filtreyi kaldırarak tekrar deneyin.</p><button class="btn btn--ghost" id="reset">Filtreleri temizle</button></div>`;
    pg.bind();
    $('#reset')?.addEventListener('click', () => { Object.assign(LST, { stock: false, sale: false }); LST.colors.clear(); $$('[data-flt],[data-color]').forEach(b => b.setAttribute('aria-pressed', 'false')); draw(); });
  };
  $$('[data-flt]').forEach(b => b.addEventListener('click', () => { LST[b.dataset.flt] = !LST[b.dataset.flt]; b.setAttribute('aria-pressed', LST[b.dataset.flt]); draw(); }));
  $$('[data-color]').forEach(b => b.addEventListener('click', () => { const c = b.dataset.color; LST.colors.has(c) ? LST.colors.delete(c) : LST.colors.add(c); b.setAttribute('aria-pressed', LST.colors.has(c)); draw(); }));
  $('#clear-colors')?.addEventListener('click', () => { LST.colors.clear(); $$('[data-color]').forEach(x => x.setAttribute('aria-pressed', 'false')); draw(); });
  $('#sort').addEventListener('change', e => { LST.sort = e.target.value; draw(); });
  draw();
}

/* tüm ürünler */
const ALL = { cat: '', stock: false, sale: false, sort: 'rec' };
function pageAll() {
  Object.assign(ALL, { cat: '', stock: false, sale: false, sort: 'rec' });
  const vis = D.products.filter(p => !p.hidden);
  return `${crumbs([null, 'Tüm ürünler'])}
  <div class="wrap">
    <header class="page-head"><div><h1>Tüm ürünler</h1><p>Kalıcı ve günlük ojeden el ve ayak bakımına, tüm Kinetics serileri.</p></div><p class="count" id="count"></p></header>
    <div class="listbar">
    <div class="subcats" role="group" aria-label="Kategori">
      <button class="pill" data-acat="" aria-pressed="true">Tümü <small>${vis.length}</small></button>
      ${D.tree.map(c => `<button class="pill" data-acat="${c.slug}" aria-pressed="false">${esc(c.name)} <small>${visibleIn(c.slug).length}</small></button>`).join('')}
    </div>
    <div class="toolbar">
      <div class="toolbar__filters" role="group" aria-label="Filtreler">
        <button class="pill" data-aflt="stock" aria-pressed="false">Stokta olanlar</button>
        <button class="pill" data-aflt="sale" aria-pressed="false">İndirimli</button>
      </div>
      <div class="select"><label for="sort" class="sr-only">Sırala</label><select id="sort">
        <option value="rec">Önerilen sıralama</option><option value="asc">Fiyat: düşükten yükseğe</option><option value="desc">Fiyat: yüksekten düşüğe</option><option value="az">İsim: A-Z</option></select></div>
    </div>
    </div>
    <div id="list"></div>
    <div style="height:80px"></div>
  </div>`;
}
function mountAll() {
  const draw = () => {
    let l = D.products.filter(p => !p.hidden && (!ALL.cat || inMain(p, ALL.cat)) && (!ALL.stock || p.stock) && (!ALL.sale || isSale(p)));
    if (ALL.sort === 'rec') l = recSort(l);
    if (ALL.sort === 'asc') l = [...l].sort((a, b) => a.price - b.price);
    if (ALL.sort === 'desc') l = [...l].sort((a, b) => b.price - a.price);
    if (ALL.sort === 'az') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    $('#count').textContent = `${l.length} ürün`;
    const pg = paged(l, ALL, [ALL.cat, ALL.stock, ALL.sale, ALL.sort].join('|'), draw);
    $('#list').innerHTML = l.length ? pg.html : `<div class="empty"><h2>Bu filtrelerle ürün yok</h2><p>Bir filtreyi kaldırarak tekrar deneyin.</p></div>`;
    pg.bind();
  };
  $$('[data-acat]').forEach(b => b.addEventListener('click', () => { ALL.cat = b.dataset.acat; $$('[data-acat]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
  $$('[data-aflt]').forEach(b => b.addEventListener('click', () => { ALL[b.dataset.aflt] = !ALL[b.dataset.aflt]; b.setAttribute('aria-pressed', ALL[b.dataset.aflt]); draw(); }));
  $('#sort').addEventListener('change', e => { ALL.sort = e.target.value; draw(); });
  draw();
}

/* ürün */
const priceBlock = x => isSale(x) ? `<span class="sale">${money(x.price)}</span><s>${money(x.reg)}</s><small>%${pct(x)} indirim</small>` : money(x.price);
const stockText = x => !x.stock ? 'Şu an stokta yok' : x.qty > 0 && x.qty <= 10 ? `Son ${x.qty} adet, hemen kargoya hazır` : 'Stokta, hemen kargoya hazır';
/* ürüne göre tamamlayıcı öneri: oje alana aynı sistemin baz ve top katı */
function recsFor(p, mo) {
  const m = mo.m.slug, sb = mo.sub && mo.sub.slug;
  const shadeSpecific = x => /#\s*\d{3}|\b9\d\d\b/.test(x.name);
  const pick = (main, sub, n) => visibleIn(main, sub).filter(x => x.stock && !x.camp && x.id !== p.id && !shadeSpecific(x)).sort((x, y) => (y.pop || 0) - (x.pop || 0)).slice(0, n);
  if (m === 'shield-kalici-oje' && (sb === 'renkler' || sb === 'biobased-serisi')) {
    const items = [...pick('shield-kalici-oje', 'baz-katlar', 3), ...pick('shield-kalici-oje', 'top-katlar', 3)];
    return items.length ? { title: 'Kalıcı ojeni tamamla: baz ve top kat', sub: 'Dayanıklı ve parlak sonuç için kalıcı ojeyle birlikte kullanılır.', items } : null;
  }
  if (m === 'solargel-gunluk-oje' && sb === 'renkler') {
    const items = pick('solargel-gunluk-oje', 'baz-kat-ve-top-kat', 4);
    return items.length ? { title: 'Günlük ojeni tamamla: baz ve top kat', sub: 'SolarGel renkleri baz ve top katla daha uzun ömürlü olur.', items } : null;
  }
  if (m === 'gel-sistem' && ['gel-in-bottle', 'classic-gel', 'jelly-gel-medium', 'jelly-gel-strong', 'acrylic-gel'].includes(sb)) {
    const items = pick('gel-sistem', 'yardimci-sivilar', 4);
    return items.length ? { title: 'Gel sistem için yardımcı sıvılar', sub: 'Uygulama öncesi ve sonrası için tamamlayıcı ürünler.', items } : null;
  }
  return null;
}
function pageProduct(slug) {
  let p = S.get(slug); if (!p) return pageNotFound();
  let vSel = p.id; if (p.vOf) p = P.get(p.vOf);
  const V = p.variants ? (p.variants.find(v => v.id === vSel) || p.variants.find(v => v.stock) || p.variants[0]) : null;
  const pv = V ? { price: V.price, reg: V.reg, stock: V.stock, qty: V.qty } : p;
  const mo = mainOf(p) || { m: D.tree[0], sub: null };
  const c = mo.sub || mo.m;
  const cHref = '#/kategori/' + mo.m.slug + (mo.sub ? '/' + mo.sub.slug : '');
  const polish = POLISH.has(p.cat) && p.code;
  const twinCat = p.cat === 'gunluk-oje' ? 'kalici-oje' : 'gunluk-oje';
  const twin = polish && !p.camp ? D.products.find(x => x.code === p.code && x.cat === twinCat && x.id !== p.id) : null;
  const rel = visibleIn(mo.m.slug, mo.sub && mo.sub.slug).filter(x => x.id !== p.id).slice(0, 5);
  const rec = recsFor(p, mo);
  const specs = Object.entries(p.attrs).filter(([k]) => k !== 'Marka');
  if (p.sku) specs.push(['Stok kodu', p.sku]);
  const col = p.col ? D.cols.find(x => x.slug === p.col) : null;
  return `${crumbs(...[['#/kategori/' + mo.m.slug, mo.m.name], mo.sub ? [cHref, mo.sub.name] : null, [null, polish ? shadeName(p) : nm(p)]].filter(Boolean))}
  <div class="wrap pdp">
    <div class="gallery">
      <div class="gallery__thumbs" role="group" aria-label="Ürün görselleri">${p.img.map((s, i) => `<button aria-pressed="${i === 0}" data-g="${i}" aria-label="Görsel ${i + 1}">${img(s, '')}</button>`).join('')}</div>
      <div class="gallery__main">${img(p.img[0], p.name, '', true, 900)}</div>
    </div>
    <div class="pdp__info">
      <div><p class="pdp__line">${esc(lineOf(p))}${col ? ` / <a class="link" href="#/koleksiyon/${col.slug}">${esc(col.name)} koleksiyonu</a>` : ''}</p>
      <h1 class="pdp__name">${esc(nm(p))}</h1></div>
      ${polish ? `<p class="pdp__shade"><span class="dot" style="background:${p.hex}"></span><span><strong>#${p.code}</strong> ${esc([p.attrs['Ana Renk'], p.attrs['Bitiş'] && p.attrs['Bitiş'] + ' bitiş', p.attrs['Alt Ton'] && p.attrs['Alt Ton'].toLocaleLowerCase('tr') + ' alt ton'].filter(Boolean).join(', '))}</span></p>` : ''}
      <div class="pdp__price price" id="pdp-price">${priceBlock(pv)}</div>
      <p class="stock ${pv.stock ? '' : 'stock--out'}" id="pdp-stock">${stockText(pv)}</p>
      ${p.short ? `<p style="color:#33302d">${esc(p.short)}</p>` : ''}
      <div class="buy">
        <div class="qty"><button type="button" data-q="-1" aria-label="Adedi azalt">${I.minus}</button><input id="qty" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Adet"><button type="button" data-q="1" aria-label="Adedi artır">${I.plus}</button></div>
        <button class="btn" id="pdp-add" ${pv.stock ? '' : 'disabled'}>${pv.stock ? 'Sepete ekle' : 'Stokta yok'}</button>
      </div>
      ${V ? `<div class="sizes" role="radiogroup" aria-label="Boyut"><p class="sizes__label">Boyut</p><div class="sizes__opts">${p.variants.map(v => `<button type="button" class="size ${v.id === V.id ? 'is-on' : ''} ${v.stock ? '' : 'is-out'}" role="radio" aria-checked="${v.id === V.id}" data-v="${v.id}"><strong>${v.ml} ml</strong><small>${v.stock ? money(v.price) : 'Tükendi'}</small></button>`).join('')}</div></div>` : ''}
      ${twin ? `<div class="twin">${img(twin.img[0], '')}<p>Bu ton ${twin.cat === 'kalici-oje' ? 'kalıcı oje' : 'günlük oje'} olarak da var: <a class="link" href="#/urun/${twin.slug}">${esc(twin.name)}</a>, ${money(twin.price)}</p></div>` : ''}
      <div class="perks"><div>${I.shield}<span>Türkiye resmi Kinetics mağazası</span></div><div>${I.truck}<span>${money(DEMO.freeShip).replace(',00', '')} üzeri kargo ücretsiz</span></div><div>${I.back}<span>14 gün içinde koşulsuz iade</span></div></div>
      <div class="acc">${p.desc.map((s, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(s.t || 'Ürün hakkında')}</summary><div class="acc__body">${s.p.map(x => `<p>${esc(x)}</p>`).join('')}${s.l.length ? (/kullan/i.test(s.t) ? '<ol>' : '<ul>') + s.l.map(x => `<li>${esc(x)}</li>`).join('') + (/kullan/i.test(s.t) ? '</ol>' : '</ul>') : ''}</div></details>`).join('')}
        ${specs.length ? `<details><summary>Özellikler</summary><div class="acc__body"><dl class="specs">${specs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></details>` : ''}</div>
    </div>
  </div>
  ${rec ? `<section class="section recs"><div class="wrap"><div class="section__head"><div><h2 class="section__title">${esc(rec.title)}</h2><p class="section__sub">${esc(rec.sub)}</p></div></div>${grid(rec.items, 'grid grid--5')}</div></section>` : ''}
  <section class="section section--fog"><div class="wrap"><div class="section__head"><h2 class="section__title">${esc(c.name)} serisinden</h2><a class="link" href="${cHref}">Tümünü gör</a></div>${grid(rel, 'grid grid--5')}</div></section>`;
}
function mountProduct(slug) {
  let p = S.get(slug); if (!p) return;
  let cur = p; if (p.vOf) p = P.get(p.vOf);
  if (p.variants) cur = P.get(p.variants.find(v => v.id === cur.id)?.id || p.variants.find(v => v.stock)?.id || p.variants[0].id);
  else cur = p;
  const main = $('.gallery__main img');
  $$('[data-g]').forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.g; main.src = imgUrl(p.img[i]);
    main.classList.toggle('cover', POLISH.has(p.cat) && i > 0);
    $$('[data-g]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  const q = $('#qty');
  $$('[data-q]').forEach(b => b.addEventListener('click', () => { q.value = Math.max(1, Math.min(99, (+q.value || 1) + +b.dataset.q)); }));
  $('#pdp-add').addEventListener('click', e => { Cart.add(cur.id, Math.max(1, Math.min(99, +q.value || 1))); flashAdded(e.currentTarget); });
  $$('[data-v]').forEach(b => b.addEventListener('click', () => {
    const v = p.variants.find(x => x.id === +b.dataset.v); cur = P.get(v.id);
    $$('[data-v]').forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on); });
    $('#pdp-price').innerHTML = priceBlock(v); const st = $('#pdp-stock'); st.textContent = stockText(v); st.classList.toggle('stock--out', !v.stock);
    const ad = $('#pdp-add'); ad.disabled = !v.stock; ad.textContent = v.stock ? 'Sepete ekle' : 'Stokta yok';
    history.replaceState(null, '', '#/urun/' + v.slug);
  }));
}

/* koleksiyonlar */
const COL_COVER = { slow: ['m/col-slow.webp', '#aba9a3'], botanica: ['m/hero-botanica.webp', '#161e19'], sensory: ['m/col-sensory.webp', '#fff'] };
const COL_HERO = { slow: 'm/hero-slow.webp', botanica: 'm/kv-botanica.webp', sensory: 'm/col-sensory.webp' };
const COL_HERO_BG = { botanica: '#011616' };
const soonBands = c => `<div class="bands" aria-hidden="true">${c.shades.map(s => `<i style="background:${s.hex}"></i>`).join('')}</div>`;
const colCover = c => c.soon ? [c.cover || null, '#000'] : COL_COVER[c.slug] || [P.get(c.shades[0].shield).img[1], '#fff'];
const colCard = c => { const cv = colCover(c); return `<a class="col-card" href="#/koleksiyon/${c.slug}"><div class="col-card__img" style="background:${cv[1]}">${c.soon ? (cv[0] ? img(cv[0], `${c.name} koleksiyonu kapak görseli`, '', false, 900) : soonBands(c)) + '<span class="soon-tag">Yakında</span>' : img(cv[0], `${c.name} koleksiyonu kapak görseli`, '', false, 900)}</div>
  <div class="col-card__text"><span class="col-card__season">${esc(c.season)}</span><span class="col-card__name" lang="en">${esc(c.name)}</span>
  <span class="col-card__meta">${c.shades.length} ton${c.soon ? ', çok yakında satışta' : ', kalıcı ve günlük ojede'}</span><span class="link">Renkleri gör</span></div></a>`; };
function pageCollections() {
  return `${crumbs([null, 'Koleksiyonlar'])}<div class="wrap"><header class="page-head"><div><h1>Koleksiyonlar</h1><p>Kinetics her sezon sekiz yeni ton çıkarır. Her ton hem Shield kalıcı ojede hem SolarGel günlük ojede aynı numarayla bulunur.</p></div></header>
  <div class="cols" style="padding-block:40px 96px">${D.cols.map(colCard).join('')}</div></div>`;
}
/* koleksiyon sayfası: kineticsbeauty.com/shore düzeni (film bandı, başlık, renk kartları, ton hikâyeleri, sabit CTA) */
const hexRGB = h => { const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const mixRGB = (list, k = 1) => list.reduce((s, c) => s.map((v, i) => v + c[i] / list.length), [0, 0, 0]).map(v => Math.round(v * k));
function colShades(c) {
  if (c.soon) return c.shades.map(s => ({ code: s.code, sh: null, so: null, name: s.name, hex: s.hex, fam: s.fam, soon: true, img: s.img, text: s.text, insp: s.insp, photo: s.photo }));
  return c.shades.map(s => { const sh = P.get(s.shield), so = P.get(s.solargel); return { code: s.code, sh, so, name: shadeName(sh || so), hex: (sh || so).hex, fam: (sh || so).attrs['Ana Renk'] || '' }; }).filter(x => x.sh || x.so);
}
function colStories(shades) {
  const sorted = [...shades].sort((x, y) => lum(hexRGB(y.hex)) - lum(hexRGB(x.hex)));
  const n = sorted.length, a = Math.ceil(n / 3), b = Math.ceil((n - a) / 2);
  const groups = [['Açık tonlar', 'Aydınlık, yumuşak ve günlük kullanıma yakın.', sorted.slice(0, a)], ['Orta tonlar', 'Ne açık ne koyu: her tene yakışan dengeli tonlar.', sorted.slice(a, a + b)], ['Koyu tonlar', 'Derin, yoğun ve iddialı tonlar.', sorted.slice(a + b)]].filter(g => g[2].length);
  return groups.map(([title, lead, list]) => {
    const rgb = mixRGB(list.map(x => hexRGB(x.hex)), 1), l = lum(rgb);
    const bg = l > 0.55 ? `rgb(${rgb.map(v => Math.round(v + (255 - v) * 0.55)).join(',')})` : `rgb(${rgb.map(v => Math.round(v * 0.55)).join(',')})`;
    return { title, lead, list, bg, fg: l > 0.55 ? '#1a1a1a' : '#fff' };
  });
}
function pageCollection(slug) {
  const c = D.cols.find(x => x.slug === slug); if (!c) return pageNotFound();
  const sh = colShades(c), st = colStories(sh);
  const fam = x => `<p class="pfam"><i style="background:${x.hex}"></i>${esc(x.fam)}</p>`;
  const bg = COL_HERO_BG[c.slug] || '#fff', dark = lum(hexRGB(bg.length === 4 ? bg.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : bg)) < 0.5;
  return `${crumbs(['#/koleksiyonlar', 'Koleksiyonlar'], [null, c.name])}
  <section class="cfilm" style="background:${c.soon ? '#000' : bg}">${c.soon ? (c.hero || c.cover ? img(c.cover || c.hero, `${c.name} koleksiyonu`, '', true, 1400) : soonBands(c)) : img(COL_HERO[c.slug] || (sh[1] || sh[0]).sh.img[1], `${c.name} koleksiyonu`, '', true, 1400)}</section>
  <header class="chead"><h1 lang="en">${esc(c.name)}</h1><p class="chead__season">${esc(c.season.toLocaleUpperCase('tr'))}</p></header>
  <section class="cintro wrap"><p><strong>${sh.length} YENİ TON. TEK KOLEKSİYON.</strong></p><p>${esc(c.intro || c.desc)}</p>${c.lead ? `<p>${esc(c.lead)}</p>` : ''}</section>
  <section class="cshades wrap" id="renkler"><h2>Koleksiyon renkleri</h2>${c.soon ? '<p class="csoon">Bu koleksiyon çok yakında satışa çıkıyor. Renkler, ürünler stoğa girince bu sayfada alışverişe açılacak.</p>' : ''}<div class="cgrid">${sh.map(x => x.soon ? `<article class="ccard ccard--soon"><div class="ccard__img" style="background:${x.hex}">${x.img ? img(x.img, `${x.name} #${x.code} ton görseli`, '', false, 600) : ''}</div><div class="ccard__body"><p class="pnm">#${x.code} ${esc(x.name.toLocaleUpperCase('tr'))}</p>${fam(x)}${x.text ? `<p class="ptxt">${esc(x.text)}</p>` : ''}<div class="cta2"><span class="atc is-soon">Çok yakında</span></div></div></article>` : `<article class="ccard"><a class="ccard__img" href="#/urun/${(x.sh || x.so).slug}" aria-label="${esc(x.name)} #${x.code}">${img((x.sh || x.so).img[1] || (x.sh || x.so).img[0], `${x.name} #${x.code} ton görseli`, '', false, 600)}</a>
    <div class="ccard__body"><p class="pnm"><a href="#/urun/${(x.sh || x.so).slug}">#${x.code} ${esc(x.name.toLocaleUpperCase('tr'))}</a></p>${fam(x)}
    <div class="cta2">${x.sh ? `<a class="atc" href="#/urun/${x.sh.slug}">Shield kalıcı oje</a>` : ''}${x.so ? `<a class="atc alt" href="#/urun/${x.so.slug}">SolarGel günlük oje</a>` : ''}</div></div></article>`).join('')}</div></section>
  <section class="ctrend-intro"><div class="wrap"><h2>${esc(c.name)} renk hikâyesi</h2><p>${sh.length} ton, üç ruh hâli. Açıktan koyuya hangi tonla başlayacağını seç.</p></div></section>
  ${st.map(s => `<section class="ctrend" style="--bg:${s.bg};--fg:${s.fg}"><div class="wrap ctrend__in"><div class="ctrend__side"><h2>${esc(s.title)}</h2><p class="lead">${esc(s.lead)}</p><p>${s.list.map(x => esc(x.name)).join(', ')}.</p></div>
    <div class="cmosaic" tabindex="0" aria-label="${esc(s.title)} ürünleri, yatay kaydırılır">${s.list.map(x => x.soon ? `<div class="ctile"><span class="ctile__img" style="background:${x.hex}">${x.photo || x.img ? img(x.photo || x.img, `${x.name} #${x.code}`, '', false, 600) : ''}</span><span class="cap">#${x.code} ${esc(x.name.toLocaleUpperCase('tr'))}</span></div>` : `<a class="ctile" href="#/urun/${(x.sh || x.so).slug}"><span class="ctile__img">${img((x.sh || x.so).img[0], `${x.name} #${x.code}`, '', false, 600)}</span><span class="cap">#${x.code} ${esc(x.name.toLocaleUpperCase('tr'))}</span></a>`).join('')}</div></div>
    <p class="swipe" aria-hidden="true">Kaydır ››</p></section>`).join('')}
  ${c.gallery ? `<section class="clook"><div class="wrap"><h2>${esc(c.name)} lookbook</h2></div><div class="clook__row" tabindex="0" aria-label="${esc(c.name)} lookbook görselleri, yatay kaydırılır">${c.gallery.map(g => `<figure>${img(g, `${c.name} ${esc(c.season)} lookbook görseli`, '', false, 800)}</figure>`).join('')}</div></section>` : ''}
  <section class="cmore wrap"><h2>Diğer koleksiyonlar</h2><div class="cols" style="padding-block:0 8px">${D.cols.filter(x => x.slug !== slug).map(colCard).join('')}</div></section>
  <div class="cstick" id="cstick"><a href="#/koleksiyon/${slug}" data-jump="renkler">${esc(c.name.toLocaleUpperCase('tr'))} | ${esc(c.season.toLocaleUpperCase('tr'))} ALIŞVERİŞİ</a></div>`;
}
function mountCollection(slug) {
  const c = D.cols.find(x => x.slug === slug); if (!c) return;
  const jump = $('[data-jump]'), sec = $('#renkler'), stick = $('#cstick');
  if (jump) jump.addEventListener('click', e => { e.preventDefault(); sec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); });
  if (stick && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(en => stick.classList.toggle('is-off', en.isIntersecting)), { rootMargin: '0px 0px -30% 0px' }); io.observe(sec); }
}

/* fırsat reyonu */
let DL = { sort: 'az', n: PAGE, sig: '' };
function pageDeals() {
  const l = dealsOf(), mx = Math.max(...l.map(pct), 0), low = l.filter(p => p.qty > 0 && p.qty <= 10).length;
  return `${crumbs([null, 'Fırsat Reyonu'])}<div class="wrap"><header class="page-head deals-head"><div><p class="deals-head__tag">Sınırlı stok</p><h1>Fırsat Reyonu</h1><p>Stoklarımızı eritmek için seçtiğimiz ürünler. İndirimli fiyat yalnızca eldeki adetle geçerli, biten ürün yeniden gelmeyebilir.</p></div>
    <ul class="deals-stats"><li><strong>${l.length}</strong><span>fırsat ürünü</span></li><li><strong>%${mx}</strong><span>en yüksek indirim</span></li><li><strong>${low}</strong><span>üründe son 10 adet ve altı</span></li></ul></header>
    <div class="toolbar"><div class="toolbar__filters" role="group" aria-label="Sıralama"><button class="pill" data-ds="az" aria-pressed="true">En az kalan</button><button class="pill" data-ds="pct" aria-pressed="false">En yüksek indirim</button><button class="pill" data-ds="price" aria-pressed="false">Fiyat artan</button></div></div>
    <div id="deal-list" style="padding-block:24px 96px"></div></div>`;
}
function mountDeals() {
  DL = { sort: 'az', n: PAGE, sig: '' };
  const draw = () => {
    let l = dealsOf(); if (DL.sort === 'pct') l.sort((x, y) => pct(y) - pct(x)); else if (DL.sort === 'price') l.sort((x, y) => x.price - y.price);
    const pg = paged(l, DL, DL.sort, draw); $('#deal-list').innerHTML = pg.html; pg.bind();
  };
  $$('[data-ds]').forEach(b => b.addEventListener('click', () => { DL.sort = b.dataset.ds; $$('[data-ds]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
  draw();
}

/* kampanyalar */
function pageCampaigns() {
  const sets = D.products.filter(p => p.camp === 'yeni-yil');
  const sale = D.products.filter(p => isSale(p) && !p.camp);
  return `${crumbs([null, 'Kampanyalar'])}<div class="wrap"><header class="page-head"><div><h1>Kampanyalar</h1><p>Yeni yıl setleri, indirimli ürünler ve K-Club üyelerine özel fırsatlar.</p></div></header></div>
  <section class="section"><div class="wrap promos" style="align-items:stretch">
    <div class="set-visual">${img('m/yeni-yil.webp', 'SolarGel Yeni Yıl seti: Goldy, Iron Red, Verdict Green', '', true, 900)}</div>
    <div style="display:flex;flex-direction:column;justify-content:center;gap:18px">
      <p class="slide__kicker">Yeni yıl setleri</p><h2 class="section__title">Üç SolarGel tonu, tek kutuda ve %11 indirimli</h2>
      <p class="section__sub">Işıltılı yeni yıl üçlüsü, Barbie pembeleri ya da her güne nude ve süt beyazı. Her set 1.350 ₺ yerine 1.199 ₺.</p>
    </div></div>
    <div class="wrap" style="margin-top:40px">${grid(sets)}</div></section>
  <section class="section section--fog"><div class="wrap"><div class="section__head"><div><h2 class="section__title">İndirimdeki ürünler</h2><p class="section__sub">Seçili Shield renkleri, bakım ürünleri ve jellerde indirim. Stoklarla sınırlı.</p></div></div>${grid(sale)}</div></section>`;
}

/* eğitimler */
const EDU = [
  { id: 'manikur', title: 'Temel Eğitim: Manikür & Kalıcı Oje', days: '4 gün', short: 'Kombi manikür, doğru ürün kullanımı ve French.', text: 'Tırnak bakımında güçlü bir başlangıç yapmak isteyenler için. Manikür ve kalıcı oje uygulamalarında sağlam bir altyapı kurar; kombi manikür, doğru ürün kullanımı ve French uygulaması canlı model üzerinde birebir gösterilir.',
    learn: ['Tırnak ve deri anatomisi', 'Aletlerin doğru tanıtımı ve kullanımı', 'Hijyen, dezenfeksiyon ve sterilizasyon kuralları', 'Kombi manikür teknikleri (frezelerle detaylı çalışma)', 'Kalıcı oje sürme teknikleri', 'Kusursuz French çizimi'],
    who: ['Yeni başlayanlar', 'Profesyonelliğe adım atmak isteyenler', 'Kalıcı oje uygulamasını doğru öğrenmek isteyen güzellik uzmanları'] },
  { id: 'protez', title: 'Temel Eğitim: Protez Tırnak', days: '3 gün', short: 'Alt şablon tekniğiyle salon hızında protez tırnak.', text: 'Protez tırnak uygulamalarında en çok kullanılan alt şablon tekniği üzerine kurulu program. Şablon yerleştirme, kesim, yapı oluşturma ve törpüleme teknikleriyle salon hızında uygulama öğretilir.',
    learn: ['Şablon yapısı ve doğru yerleştirme teknikleri', 'Şablon kesme kuralları ve tırnak formuna göre uyarlama', 'Jel ile yapı kurma (oval, badem, küt şekil)', 'Doğru törpüleme, yüzey düzleştirme ve C kıvrımı', 'Ürün yapısına göre çalışma tekniği', 'Uygulamada hız ve simetri geliştirme'],
    who: ['Protez tırnak alanına ilk adımını atmak isteyenler', 'Müşteri çalışmasına başlamak isteyenler', 'Uygulama hızını artırmak isteyen güzellik uzmanları'] },
  { id: 'uzman', title: 'Uzman Geliştirme: Manikür, Protez, Üst Form', days: '2 gün', short: 'Deneyimli uzmanlar için hız ve detay programları.', text: 'Alanında deneyimli profesyonellerin seviyesini ileriye taşıyan programlar. Tekniğini geliştirmek, detaylı bilgi edinmek ve hız kazanmak isteyen uzmanlara özel.',
    learn: ['Manikür geliştirme: kusursuz cep açma, tek parça kütikül kesimi, frezelerin doğru kullanımı', 'Protez geliştirme: alt şablonla hızlı ve temiz uygulama, şekil verme ve törpüleme', 'Üst form geliştirme: ombre, C kıvrım ve gradyan geçişli temiz baskı'],
    who: ['Salonda aktif çalışan uzmanlar', 'Tekniğini bir üst seviyeye taşımak isteyenler'] },
  { id: 'nailart', title: 'Nail Art Eğitimi', days: '2 gün', short: 'Fırça kontrolü, geçişler ve satılabilir tasarımlar.', text: 'Sanat ve tekniğin birleştiği bu eğitim; detaylı fırça kontrolü, renk uyumu, geçiş teknikleri ve kreatif desen oluşturma becerilerini geliştirmek için tasarlandı.',
    learn: ['İnce fırçayla çizim teknikleri', 'Geçişli zeminler (ombre, gradyan)', 'Fransız art: tasarım bazlı French', 'Minimal, modern ve salon uygulamalarına uygun desenler', 'Renk kombinasyonları, kontrast ve gölge', 'Hızlı ve satılabilir nail art uygulamaları'],
    who: ['Hizmetlerine nail art eklemek isteyen profesyoneller'] },
  { id: 'pedikur', title: 'Pedikür Eğitimi', days: '', short: 'Sağlıklı ve estetik ayak bakımı, freze teknikleri.', text: 'Klasik bakımın ötesinde; ayak problemlerine profesyonel yaklaşım, freze teknikleri ve hijyen kurallarının bir araya geldiği kapsamlı program.',
    learn: ['Ayak anatomisi ve tırnak yapısı', 'Medikal ve klasik pedikür arasındaki farklar', 'Topuk çatlağı ve nasır bakımı için freze kullanımı', 'Batık tırnak bakımı ve rahatlatıcı teknikler', 'Hijyen, sterilizasyon ve tek kullanımlık malzeme', 'Kalıcı oje ile pedikür kombinasyonu'],
    who: ['Ayak sağlığına önem veren profesyoneller', 'Hizmet yelpazesini genişletmek isteyen manikür uzmanları', 'Salonunda VIP hizmet sunmak isteyen işletmeler'] },
];
const TRAINERS = [
  { n: 'Suray Halbayeva', r: 'Profesyonel eğitmen, İstanbul', t: '2018\'den bu yana İstanbul\'da; yüzlerce öğrencinin meslek sahibi olmasına katkı sağladı. Kombi manikür ve yapısal protez tırnak.', q: 'Disiplinli bir uygulama, her zaman başarıyı getirir.' },
  { n: 'Svetlana Bozan', r: 'Uluslararası nail eğitimcisi', t: '18 yıllık tecrübe, uluslararası jüri üyeliği. Kombine manikür, üst form, aquarelle nail art ve stamping.', q: 'Doğru bilgi, güvenle birleştiğinde en özel çalışmaları ortaya çıkarır.' },
  { n: 'Yelena Çetin', r: 'Manikür & podoloji uzmanı, İzmir', t: '10 yılı aşkın deneyim. Kalıcı oje, protez tırnak, podolojik ayak bakımı ve batık tırnak çözümleri.', q: 'Her tırnak sağlıklı olmalı, her bakım estetik olmalı.' },
  { n: 'Melek Erdoğan', r: 'Eğitmen, İzmir', t: 'Temiz ve simetrik üst form, hızlı manikür ve salon tipi günlük çalışma teknikleri. Staleks ile eğitim iş birliği.', q: 'Sadelik, ustalığın en net ifadesidir.' },
];
function pageDigital() {
  return `${crumbs([null, 'Kinetics Dijital'])}
  <section class="dg-hero"><div class="wrap dg-hero__in">
    <p class="digital__tag">Yakında</p>
    <h1>Kinetics<br>Dijital</h1>
    <p class="dg-hero__lead">Kinetics müşterilerini bekleyen avantajlar için yeni bir dijital alan hazırlıyoruz. Detaylar çok yakında.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section__head"><div><h2 class="section__title">Neler hazırlanıyor?</h2><p class="section__sub">Aşağıdaki başlıklar üzerinde çalışıyoruz. İçerik netleştikçe bu sayfaya eklenecek.</p></div></div>
    <ul class="dg-cards">${DIGITAL_ITEMS.map(x => `<li class="dg-card"><span class="dg-card__tag">Hazırlanıyor</span><h3>${esc(x[0])}</h3><p>${esc(x[1])}</p></li>`).join('')}</ul>
    <form class="dg-notify" id="dg-form" novalidate>
      <div><h2>Yayına girince haber verelim</h2><p>E-posta adresini bırak, Kinetics Dijital açıldığında ilk sen duy.</p></div>
      <div class="dg-notify__row"><label class="sr-only" for="dg-mail">E-posta adresin</label><input id="dg-mail" type="email" autocomplete="email" placeholder="E-posta adresin" required><button class="btn" type="submit">Haber ver</button></div>
      <p class="dg-notify__msg" id="dg-msg" role="status"></p>
    </form>
  </div></section>`;
}
function mountDigital() {
  $('#dg-form').addEventListener('submit', e => {
    e.preventDefault(); const v = $('#dg-mail').value.trim();
    $('#dg-msg').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Kaydın alındı. Kinetics Dijital açıldığında e-posta göndereceğiz.' : 'Geçerli bir e-posta adresi girin.';
  });
}
/* kinetics hakkında: kineticsbeauty.com/about-us içeriği ve düzeni */
function pageAbout() {
  const steps = [['Renk laboratuvarı', 'Podyumdaki trendler tırnağa uygun tonlara çevrilir. Her ton küçük ayarlarla kusursuz olana kadar rafine edilir.'], ['Formül', 'Her yeni formül şu soruyla başlar: bunu nasıl daha güvenli yapabiliriz? Formüller en güvenli hammaddelerle kurulur.'], ['Güvenlik', 'HEMA, TPO\'dan yıllar önce çıkarıldı. Her formül daha parlaklık, daha güçlü tutunma ve daha düşük ısı için sürekli geliştirilir.'], ['Koleksiyon', 'Yılda dört sezonluk koleksiyon çıkar. Her ton hem Shield kalıcı hem SolarGel günlük ojede aynı numarayla gelir.']];
  return `${crumbs([null, 'Kinetics Hakkında'])}
  <section class="abt-hero"><div class="abt-hero__img">${img('shore/water.jpg', 'Kinetics modeli ışıklı yüzeyde oje şişesi tutuyor', '', true, 1000)}</div>
    <div class="abt-hero__txt"><h1>Kinetics. Modern tırnak markası.</h1><p>Güzel tasarım. Güvenli formüller. Riga'daki laboratuvarımızda geliştirildi.</p></div></section>
  <section class="abt-sec wrap abt-sec--text"><h2>Önce güvenli formül</h2><p class="abt-big">En büyük zorluğumuz ve gururumuz, dünyanın en güvenli tırnak formüllerinden bazılarını geliştirmek.</p>
    <p>Ürünlerimizi mevcut en güvenli hammaddelerle üretiyoruz. HEMA'yı moda olmadan çok önce tüm ürünlerimizden çıkaran ilk markalardan biriyiz. TPO'yu da yasal bir zorunluluk gelmeden çıkardık. Yeni bir formüle başlarken kendimize tek soru soruyoruz: bunu nasıl daha güvenli yapabiliriz?</p></section>
  <section class="abt-split wrap"><div class="abt-split__img">${img('shore/steel.jpg', 'Metal yüzeyde Kinetics SolarGel ve Shield oje şişeleri', '', false, 900)}</div>
    <div class="abt-split__txt"><h2>Yenilik laboratuvarımızda başlıyor</h2><p>Riga'daki laboratuvarımızın kalbi, 17 kimyagerden oluşan güçlü bir Ar-Ge ekibi. 15 yılı aşkın deneyimle her yıl 500'den fazla formül geliştiriyorlar ve tek bir hedefleri var: her yeni formülü bir öncekinden daha iyi yapmak.</p><p>Daha iyi parlaklık, daha güçlü tutunma, daha düşük ısı ve daha güvenli formüller için bitmeyen bir arayış.</p>
    <ul class="abt-facts"><li><strong>17</strong><span>kimyager Ar-Ge ekibinde</span></li><li><strong>15+</strong><span>yıl deneyim</span></li><li><strong>500+</strong><span>formül her yıl</span></li></ul></div></section>
  <section class="abt-split abt-split--rev wrap"><div class="abt-split__img">${img('shore/face.jpg', 'Kinetics Shore koleksiyonu, siyah zeminde nude tırnaklı model', '', false, 900)}</div>
    <div class="abt-split__txt"><h2>Modadan ilham alan renkler</h2><p>Yılda dört sezonluk koleksiyon çıkarıyoruz ve moda renklerini tırnak dünyasına taşıyoruz. En yeni podyum trendlerini tırnağa uygun tonlara çevirmekte uzmanız.</p><p>Her ton kendi renk laboratuvarımızda üretilir ve kusursuz olana kadar sayısız küçük ayarla rafine edilir. Her tonun kendi karakteri ve hikâyesi var: modanın bir anı, renkte yakalanmış.</p><a class="link" href="#/koleksiyonlar">Koleksiyonları gör</a></div></section>
  <section class="abt-split wrap"><div class="abt-split__img">${img('shore/veil.jpg', 'Kinetics modeli şeffaf tül arkasında, nude tırnaklar', '', false, 900)}</div>
    <div class="abt-split__txt"><h2>Modern tırnaklar</h2><p>Sade, minimal bir tırnak estetiğine inanıyoruz. Ürünlerimiz dünyadaki tırnak uzmanlarına jel in bottle uygulamalarından sade manikürlere kadar modern teknikler kullanma ilhamı veriyor.</p><p>Kinetics ürünlerinin Dua Lipa, Naomi Campbell ve Bobby Brown gibi moda ikonları tarafından kullanılmasından büyük gurur duyuyoruz.</p></div></section>
  <section class="abt-split abt-split--rev wrap"><div class="abt-split__img">${img('m/cat-gunluk.webp', 'Beyaz zeminde SolarGel günlük oje şişeleri', '', false, 800)}</div>
    <div class="abt-split__txt"><h2>Minimal tasarım</h2><p>Tasarımımız sade, zamansız ve modern. İyi tasarımın kısa vadeli trendleri izlemediğine inanıyoruz ve yıllarca dayanacak ambalajlar üretiyoruz.</p><p>SolarGel şişesi ve Parfümlü Losyon, minimal tasarım hikâyemizi anlatan iki Kinetics ikonu.</p><a class="link" href="#/kategori/solargel-gunluk-oje">SolarGel'i incele</a></div></section>
  <section class="abt-proc"><div class="wrap"><h2>Bir tonun yolculuğu</h2><ol>${steps.map(x => `<li><h3>${x[0]}</h3><p>${x[1]}</p></li>`).join('')}</ol></div></section>
  <section class="abt-mission"><div class="wrap"><p class="abt-mission__k">Misyonumuz</p><p class="abt-mission__t">Kinetics'in misyonu, modern tırnak ürünlerini dünyanın her yerindeki tırnak sevenlerle buluşturmak.</p>
    <div class="abt-cta"><a class="btn" href="#/urunler">Ürünleri keşfet</a><a class="btn btn--ghost" href="#/egitimler">Eğitimlere göz at</a></div></div></section>`;
}
function pageEducation() {
  return `${crumbs([null, 'Eğitimler'])}
  <div class="wrap edu-hero">
    <div><h1>Kinetics<br>eğitimleri</h1><p>Teori ve canlı model üzerinde uygulama. Manikürden nail art'a, temelden uzmanlığa beş program ve dört eğitmen.</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:28px"><a class="btn" href="#/egitimler#kayit">Ön kayıt bırak</a><a class="btn btn--ghost" href="#/egitimler#egitmenler">Eğitmenleri tanı</a></div></div>
    <div class="edu-hero__vid edu__video" style="background-image:url(video/nailart.webp)"><video muted loop playsinline preload="none" poster="video/nailart.webp" aria-label="Adım adım nail art uygulaması"><source src="video/nailart.mp4" type="video/mp4"></video><button class="vid-toggle" aria-label="Videoyu oynat">${I.play}</button></div>
  </div>
  <div class="wrap">${EDU.map(e => `<article class="prog" id="${e.id}">
      <div class="prog__meta">${e.days ? `<strong>${esc(e.days)}</strong>` : ''}<span>Teori + canlı model</span><a class="link" href="#/egitimler#kayit" data-pick="${e.id}">Bilgi al</a></div>
      <div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p></div>
      <div><h3>Neler öğreneceksiniz</h3><ul>${e.learn.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3 style="margin-top:20px">Kimler katılmalı</h3><ul>${e.who.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    </article>`).join('')}</div>
  <section class="section section--fog" id="egitmenler" style="scroll-margin-top:120px"><div class="wrap">
    <div class="section__head"><div><h2 class="section__title">Eğitmenlerimiz</h2><p class="section__sub">Salon tecrübesini eğitime taşıyan dört uzman.</p></div></div>
    <div class="trainers">${TRAINERS.map(t => `<article class="trainer"><span class="trainer__mono" aria-hidden="true">${t.n.split(' ').map(w => w[0]).join('')}</span><h3>${esc(t.n)}</h3><p><strong>${esc(t.r)}</strong></p><p>${esc(t.t)}</p><blockquote>${esc(t.q)}</blockquote></article>`).join('')}</div>
  </div></section>
  <section class="section"><div class="wrap"><div class="section__head"><div><h2 class="section__title">Etkinlikler</h2><p class="section__sub">Master Day ve teori + model workshop'larından afişler.</p></div></div>
    <div class="posters">${img('m/edu-masterday.webp', 'Master Day: 3 uzman, 5 workshop, İzmir Hyatt Regency', '', false, 900)}${img('m/edu-teori.webp', 'Teori ve model üzerinde uygulama: Suray Halbayeva ve Anna Mryasova', '', false, 900)}</div></div></section>
  <section class="section section--fog" id="kayit" style="scroll-margin-top:120px"><div class="wrap" style="max-width:820px">
    <h2 class="section__title">Ön kayıt formu</h2><p class="section__sub" style="margin-bottom:28px">Ekibimiz eğitim tarihleri ve ücretler hakkında bilgi vermek için sizinle iletişime geçer.</p>
    <form id="edu-form" class="form-grid" novalidate>
      <div class="field"><label for="e-name">Ad soyad <span class="req" aria-hidden="true">*</span></label><input id="e-name" autocomplete="name" required></div>
      <div class="field"><label for="e-tel">Telefon <span class="req" aria-hidden="true">*</span></label><input id="e-tel" type="tel" autocomplete="tel" inputmode="tel" placeholder="05xx xxx xx xx" required></div>
      <div class="field"><label for="e-mail">E-posta</label><input id="e-mail" type="email" autocomplete="email"></div>
      <div class="field"><label for="e-prog">Eğitim <span class="req" aria-hidden="true">*</span></label><select id="e-prog" required><option value="">Seçin</option>${EDU.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('')}</select></div>
      <div class="field field--full"><label for="e-msg">Mesajınız</label><textarea id="e-msg"></textarea></div>
      <div class="field--full"><button class="btn" type="submit">Ön kaydı gönder</button> <p class="field__hint" style="margin-top:10px">Demo: form hiçbir yere gönderilmez.</p><p role="status" id="edu-msg" style="margin-top:12px;font-weight:600"></p></div>
    </form></div></section>`;
}
function mountEducation(anchor) {
  mountVideo($('.edu-hero__vid'));
  $$('[data-pick]').forEach(a => a.addEventListener('click', () => { $('#e-prog').value = a.dataset.pick; }));
  const f = $('#edu-form');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const ok = validate(f, [['e-name', v => v.length > 2, 'Ad soyad girin.'], ['e-tel', v => v.replace(/\D/g, '').length >= 10, 'Telefon numarası en az 10 hane olmalı.'], ['e-prog', v => !!v, 'Bir eğitim seçin.']]);
    if (ok) { $('#edu-msg').textContent = 'Ön kaydınız alındı. Eğitim ekibimiz sizinle iletişime geçecek.'; f.reset(); }
  });
  if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }), 60);
}

/* arama sonuçları */
function pageSearch(q) {
  const r = search(q);
  return `${crumbs([null, 'Arama'])}<div class="wrap"><header class="page-head"><div><h1>"${esc(q)}"</h1><p>${r.prods.length} ürün bulundu</p></div></header>
  <div style="padding:28px 0 96px">${r.cats.length || r.cols.length ? `<div class="res-cats">${r.cats.map(c => `<a class="pill" href="#/kategori/${c.slug}">${esc(c.name)} kategorisi</a>`).join('')}${r.cols.map(c => `<a class="pill" href="#/koleksiyon/${c.slug}">${esc(c.name)} koleksiyonu</a>`).join('')}</div>` : ''}
  ${r.prods.length ? grid(r.prods) : `<div class="empty"><h2>Sonuç bulunamadı</h2><p>Renk kodunu (#689), ürün adını ya da "kalıcı oje", "lamba", "krem" gibi kategori adlarını deneyin.</p><a class="btn" href="#/kategori/kalici-oje">Kalıcı ojelere göz at</a></div>`}</div></div>`;
}

/* sepet sayfası */
function pageCart() {
  const lines = Cart.lines();
  if (!lines.length) return `${crumbBar(true, [[null, 'Sepet']])}<div class="wrap"><div class="empty" style="padding-block:96px 120px"><h2>Sepetin boş</h2><p>Kalıcı oje renklerinden ya da yeni yıl setlerinden başlayabilirsin.</p><a class="btn" href="#/kampanyalar">Kampanyalara bak</a></div></div>`;
  const back = returnTo && returnTo.startsWith('#/urun/') ? S.get(returnTo.slice(7)) : null;
  return `${crumbBar(false, [[null, 'Sepet']])}<div class="wrap"><button type="button" class="back-btn" id="cart-back" ${back ? `aria-label="${esc(back.name)} sayfasına geri dön"` : ''}>${I.chev}Geri dön</button><header class="page-head"><div><h1>Sepetin</h1><p>${Cart.count()} ürün</p></div></header></div>
  <div class="wrap" style="padding-top:24px">${freeShipHTML()}</div>
  <div class="wrap cart-page" style="padding-top:28px">
    <div class="cart-rows">${lines.map(l => `<div class="cart-row">${img(l.p.img[0], l.p.name)}
      <div class="cart-row__info"><a class="cart-row__name" href="#/urun/${l.p.slug}">${esc(l.p.name)}</a><span class="line__meta">${esc(lineOf(l.p))}</span>
        <div class="qty qty--sm"><button data-dec="${l.id}" aria-label="Azalt">${I.minus}</button><input value="${l.qty}" data-set="${l.id}" inputmode="numeric" aria-label="Adet"><button data-inc="${l.id}" aria-label="Artır">${I.plus}</button></div></div>
      <div class="cart-row__price price">${money(l.qty * l.p.price)}<button class="rm" data-rm="${l.id}">Kaldır</button></div></div>`).join('')}</div>
    ${summaryHTML(false)}
  </div>`;
}
function summaryHTML(checkout, pay = 'card') {
  const sub = Cart.subtotal(), ship = Cart.shipping(), cod = checkout && pay === 'cod' ? DEMO.codFee : 0, sv = Cart.savings();
  return `<aside class="summary" aria-label="Sipariş özeti"><h2>Sipariş özeti</h2>
    ${checkout ? Cart.lines().map(l => lineHTML(l, false)).join('') : ''}
    ${checkout ? freeShipHTML() : ''}
    <div class="totals price"><div><span>Ara toplam</span><span>${money(sub)}</span></div>
      ${sv > 0 ? `<div><span>İndirim kazancın</span><span style="color:var(--copper)">−${money(sv)}</span></div>` : ''}
      <div><span>Kargo</span><span>${ship ? money(ship) : 'Ücretsiz'}</span></div>
      ${cod ? `<div><span>Kapıda ödeme hizmet bedeli</span><span>${money(cod)}</span></div>` : ''}
      <div class="grand"><span>Toplam</span><span>${money(sub + ship + cod)}</span></div></div>
    ${checkout ? '' : `<a class="btn btn--block" href="#/odeme">Ödemeye geç</a><a class="link" href="${returnTo || '#/urunler'}" style="text-align:center">Alışverişe devam et</a>`}
  </aside>`;
}

/* ödeme */
const CITIES = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kilis,Kırıkkale,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Şanlıurfa,Siirt,Sinop,Şırnak,Sivas,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',');
function pageCheckout() {
  if (!Cart.lines().length) return pageCart();
  const f = (id, label, attrs = '', full = false, hint = '') => `<div class="field ${full ? 'field--full' : ''}"><label for="${id}">${label} <span class="req" aria-hidden="true">*</span></label><input id="${id}" ${attrs} required aria-describedby="${id}-err${hint ? ` ${id}-hint` : ''}">${hint ? `<p class="field__hint" id="${id}-hint">${hint}</p>` : ''}<p class="field__err" id="${id}-err"></p></div>`;
  return `${crumbs(['#/sepet', 'Sepet'], [null, 'Ödeme'])}<div class="wrap checkout">
  <form id="co-form" novalidate>
    <div id="err-box"></div>
    <section class="co-step"><h2><span>1</span>İletişim ve teslimat</h2><div class="form-grid">
      ${f('c-name', 'Ad', 'autocomplete="given-name"')}${f('c-surname', 'Soyad', 'autocomplete="family-name"')}
      ${f('c-tel', 'Cep telefonu', 'type="tel" autocomplete="tel" inputmode="tel" placeholder="05xx xxx xx xx"')}${f('c-mail', 'E-posta', 'type="email" autocomplete="email" inputmode="email"', false, 'Sipariş onayı bu adrese gider.')}
      <div class="field"><label for="c-city">İl <span class="req" aria-hidden="true">*</span></label><select id="c-city" required aria-describedby="c-city-err" autocomplete="address-level1"><option value="">İl seçin</option>${CITIES.map(c => `<option>${c}</option>`).join('')}</select><p class="field__err" id="c-city-err"></p></div>
      ${f('c-district', 'İlçe', 'autocomplete="address-level2"')}
      <div class="field field--full"><label for="c-addr">Açık adres <span class="req" aria-hidden="true">*</span></label><textarea id="c-addr" required autocomplete="street-address" aria-describedby="c-addr-err" placeholder="Mahalle, sokak, bina ve daire no"></textarea><p class="field__err" id="c-addr-err"></p></div>
      <label class="check field--full"><input type="checkbox" id="c-invoice" aria-controls="inv-box" aria-expanded="false"> Kurumsal fatura istiyorum (salon / işletme)</label>
      <div class="inv field--full" id="inv-box" hidden><h3>Fatura bilgileri</h3><div class="form-grid">
        <div class="field field--full"><label for="i-name">Fatura ismi (firma unvanı) <span class="req" aria-hidden="true">*</span></label><input id="i-name" autocomplete="organization" aria-describedby="i-name-err"><p class="field__err" id="i-name-err"></p></div>
        <div class="field field--full"><label for="i-addr">Fatura adresi <span class="req" aria-hidden="true">*</span></label><textarea id="i-addr" autocomplete="off" aria-describedby="i-addr-err" placeholder="Mahalle, sokak, bina no, ilçe / il"></textarea><p class="field__err" id="i-addr-err"></p></div>
        <div class="field field--full"><label for="i-tax">Vergi no <span class="req" aria-hidden="true">*</span></label><input id="i-tax" inputmode="numeric" maxlength="11" autocomplete="off" aria-describedby="i-tax-err i-tax-hint"><p class="field__hint" id="i-tax-hint">10 haneli vergi numarası ya da 11 haneli T.C. kimlik numarası.</p><p class="field__err" id="i-tax-err"></p></div>
        <label class="check field--full"><input type="checkbox" id="i-same"> Fatura adresi teslimat adresiyle aynı</label>
      </div></div>
    </div></section>
    <section class="co-step"><h2><span>2</span>Ödeme yöntemi</h2>
      <div class="demo-note">Demo ödeme adımı: kart bilgisi hiçbir yere gönderilmez ve saklanmaz. Gerçek kart bilgisi girmeyin.</div>
      <div class="pay-opts" role="radiogroup" aria-label="Ödeme yöntemi">
        <div class="pay-opt"><label class="pay-opt__head"><input type="radio" name="pay" value="card" checked> Kredi / banka kartı <small>Tek çekim</small></label>
          <div class="pay-opt__body"><div class="form-grid">
            ${f('k-name', 'Kart üzerindeki isim', 'autocomplete="cc-name"', true)}
            ${f('k-num', 'Kart numarası', 'inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19"', true)}
            ${f('k-exp', 'Son kullanma', 'inputmode="numeric" autocomplete="cc-exp" placeholder="AA/YY" maxlength="5"')}
            ${f('k-cvc', 'Güvenlik kodu', 'inputmode="numeric" autocomplete="cc-csc" placeholder="CVC" maxlength="4"')}
          </div></div></div>
        <div class="pay-opt"><label class="pay-opt__head"><input type="radio" name="pay" value="cod"> Kapıda ödeme <small>+${money(DEMO.codFee)} hizmet bedeli</small></label>
          <div class="pay-opt__body"><p style="font-size:var(--fs-sm)">Kargo görevlisine nakit veya kartla ödeme yapabilirsiniz.</p></div></div>
      </div>
    </section>
    <section class="co-step"><h2><span>3</span>Onay</h2>
      <label class="check"><input type="checkbox" id="c-terms" aria-describedby="c-terms-err"> Ön bilgilendirme formunu ve mesafeli satış sözleşmesini okudum, onaylıyorum.</label>
      <p class="field__err" id="c-terms-err"></p>
      <button class="btn btn--block" type="submit" style="margin-top:20px" id="co-submit">Siparişi tamamla</button>
    </section>
  </form>
  <div id="co-summary">${summaryHTML(true, 'card')}</div>
  </div>`;
}
function focusEl(el) { el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }); el.focus({ preventScroll: true }); }
function validate(form, rules) {
  let errs = [];
  rules.forEach(([id, test, msg]) => {
    const el = document.getElementById(id); const v = el.type === 'checkbox' ? el.checked : el.value.trim();
    const ok = test(v);
    el.setAttribute('aria-invalid', !ok);
    const e = document.getElementById(id + '-err'); if (e) e.textContent = ok ? '' : msg;
    if (!ok) errs.push([id, msg]);
  });
  if (errs.length) focusEl(document.getElementById(errs[0][0]));
  return errs.length ? errs : true;
}
function mountCheckout() {
  const form = $('#co-form'); if (!form) return;
  const pay = () => $('input[name=pay]:checked').value;
  const inv = $('#c-invoice'), box = $('#inv-box');
  inv.addEventListener('change', () => { box.hidden = !inv.checked; inv.setAttribute('aria-expanded', inv.checked); if (inv.checked) $('#i-name').focus({ preventScroll: true }); });
  $('#i-tax').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); });
  const same = $('#i-same'), syncAddr = () => { if (same.checked) $('#i-addr').value = [$('#c-addr').value.trim(), $('#c-district').value.trim(), $('#c-city').value].filter(Boolean).join(', '); $('#i-addr').readOnly = same.checked; };
  same.addEventListener('change', syncAddr); ['c-addr', 'c-district', 'c-city'].forEach(id => $('#' + id).addEventListener('input', syncAddr));
  $$('input[name=pay]').forEach(r => r.addEventListener('change', () => { $('#co-summary').innerHTML = summaryHTML(true, pay()); }));
  $('#k-num').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); });
  $('#k-exp').addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
  $('#k-cvc').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const rules = [
      ['c-name', v => v.length > 1, 'Adınızı girin.'], ['c-surname', v => v.length > 1, 'Soyadınızı girin.'],
      ['c-tel', v => v.replace(/\D/g, '').length >= 10, 'Telefon numarası en az 10 hane olmalı.'],
      ['c-mail', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Geçerli bir e-posta adresi girin (ornek@mail.com).'],
      ['c-city', v => !!v, 'İl seçin.'], ['c-district', v => v.length > 1, 'İlçe girin.'], ['c-addr', v => v.length > 9, 'Açık adresi en az 10 karakter olarak yazın.'],
    ];
    if (inv.checked) rules.push(
      ['i-name', v => v.length > 2, 'Fatura ismini (firma unvanı) girin.'], ['i-addr', v => v.length > 9, 'Fatura adresini en az 10 karakter olarak yazın.'],
      ['i-tax', v => /^(\d{10}|\d{11})$/.test(v), 'Vergi no 10 haneli (ya da 11 haneli T.C. kimlik no) olmalı.']);
    if (pay() === 'card') rules.push(
      ['k-name', v => v.length > 3, 'Kart üzerindeki ismi yazın.'], ['k-num', v => v.replace(/\D/g, '').length >= 15, 'Kart numarası 15-16 hane olmalı.'],
      ['k-exp', v => /^(0[1-9]|1[0-2])\/\d\d$/.test(v), 'Son kullanma tarihini AA/YY biçiminde girin.'], ['k-cvc', v => /^\d{3,4}$/.test(v), 'Güvenlik kodu 3 veya 4 hane olmalı.']);
    rules.push(['c-terms', v => v === true, 'Devam etmek için sözleşmeyi onaylayın.']);
    const r = validate(form, rules);
    const box = $('#err-box');
    if (r !== true) {
      box.innerHTML = `<div class="err-summary" tabindex="-1" role="alert"><h2>${r.length} alanı düzeltin</h2><ul>${r.map(([id, m]) => `<li><a href="#" data-goto="${id}">${esc(m)}</a></li>`).join('')}</ul></div>`;
      $$('[data-goto]', box).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); focusEl(document.getElementById(a.dataset.goto)); }));
      focusEl($('.err-summary', box));
      return;
    }
    box.innerHTML = '';
    const btn = $('#co-submit'); btn.disabled = true; btn.textContent = 'Sipariş oluşturuluyor…';
    const no = 'KNT-' + String(Date.now()).slice(-6);
    const order = { no, total: Cart.subtotal() + Cart.shipping() + (pay() === 'cod' ? DEMO.codFee : 0), pay: pay(), mail: $('#c-mail').value.trim(), n: Cart.count() };
    store.set('k_last_order', order);
    siteOrderLog({ no, at: Date.now(), name: $('#c-name').value.trim(), surname: $('#c-surname').value.trim(), tel: $('#c-tel').value.trim(), email: $('#c-mail').value.trim(), city: $('#c-city').value, district: $('#c-district').value.trim(), addr: $('#c-addr').value.trim(), invoice: inv.checked, invName: inv.checked ? $('#i-name').value.trim() : '', invAddr: inv.checked ? $('#i-addr').value.trim() : '', invTax: inv.checked ? $('#i-tax').value.trim() : '', pay: pay(), items: Cart.lines().map(l => ({ id: l.id, qty: l.qty, price: l.p.price })), subtotal: Cart.subtotal(), shipping: Cart.shipping() + (pay() === 'cod' ? DEMO.codFee : 0), total: order.total });
    setTimeout(() => { Cart.clear(); location.hash = '#/siparis/' + no; }, 700);
  });
}
function pageOrder(no) {
  const o = store.get('k_last_order', null);
  const payTxt = { card: 'Kredi / banka kartı', eft: 'Havale / EFT', cod: 'Kapıda ödeme' };
  return `<div class="wrap confirm"><div class="confirm__mark">${I.check}</div><h1>Siparişin alındı</h1>
    <p>Sipariş numaran <strong style="color:var(--ink)">${esc(no)}</strong>${o && o.no === no ? `. ${o.n} ürün, toplam ${money(o.total)}, ödeme: ${payTxt[o.pay]}. Onay e-postası ${esc(o.mail)} adresine gönderilecek.` : '.'}</p>
    <p class="field__hint">Demo: gerçek bir sipariş oluşturulmadı.</p>
    <a class="btn" href="#/">Alışverişe devam et</a></div>`;
}
function pageNotFound() {
  return `${crumbs([null, 'Sayfa bulunamadı'])}<div class="wrap empty" style="padding-block:96px 120px"><h2>Sayfa bulunamadı</h2><p>Aradığın sayfa taşınmış olabilir. Arama kutusunu kullanabilir ya da ana sayfaya dönebilirsin.</p><a class="btn" href="#/">Ana sayfaya dön</a></div>`;
}

/* ---------------- yönlendirici ---------------- */
let firstRoute = true;
let prevHash = '', curHash = location.hash;
function renderRoute(scroll = true) {
  const raw = location.hash.slice(1) || '/';
  const [path, anchor] = raw.split('#');
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  const main = $('#main');
  trackNav();
  let html, mount = () => {}, title = 'Kinetics Türkiye — Profesyonel Tırnak Bakımı';
  switch (seg[0]) {
    case undefined: html = pageHome(); mount = mountHome; break;
    case 'urunler': html = pageAll(); mount = mountAll; title = 'Tüm ürünler | Kinetics'; break;
    case 'kategori': { const [cm, cs] = resolveCat(seg[1], seg[2]); html = pageCategory(cm, cs); mount = () => mountCategory(cm, cs); title = (TM.get(cm)?.name || 'Kategori') + ' | Kinetics'; break; }
    case 'urun': html = pageProduct(seg[1]); mount = () => mountProduct(seg[1]); title = (S.get(seg[1])?.name || 'Ürün') + ' | Kinetics'; break;
    case 'koleksiyonlar': html = pageCollections(); title = 'Koleksiyonlar | Kinetics'; break;
    case 'koleksiyon': html = pageCollection(seg[1]); mount = () => mountCollection(seg[1]); title = 'Koleksiyon | Kinetics'; break;
    case 'firsat-reyonu': html = pageDeals(); mount = mountDeals; title = 'Fırsat Reyonu | Kinetics'; break;
    case 'kampanyalar': html = pageCampaigns(); title = 'Kampanyalar | Kinetics'; break;
    case 'dijital': html = pageDigital(); mount = mountDigital; title = 'Kinetics Dijital | Kinetics'; break;
    case 'hakkinda': html = pageAbout(); title = 'Kinetics Hakkında | Kinetics'; break;
    case 'egitimler': html = pageEducation(); mount = () => mountEducation(anchor); title = 'Eğitimler | Kinetics'; break;
    case 'ara': html = pageSearch(seg.slice(1).join('/')); title = 'Arama | Kinetics'; break;
    case 'sepet': html = pageCart(); mount = () => $('#cart-back')?.addEventListener('click', goBackFromCart); title = 'Sepet | Kinetics'; break;
    case 'odeme': html = pageCheckout(); mount = mountCheckout; title = 'Ödeme | Kinetics'; break;
    case 'siparis': html = pageOrder(seg[1]); title = 'Sipariş alındı | Kinetics'; break;
    default: html = pageNotFound();
  }
  main.innerHTML = html;
  if (!reduceMotion) { main.classList.remove('page-in'); void main.offsetWidth; main.classList.add('page-in'); }
  document.title = title;
  mount();
  $$('#nav-list a').forEach(a => { if (a.getAttribute('href') === '#' + path) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (scroll && !anchor) { window.scrollTo(0, 0); if (!firstRoute) main.focus({ preventScroll: true }); }
  firstRoute = false;
}

/* ---------------- hareket: kaydırınca beliren öğeler ---------------- */
const REVEAL = '.section__head, .cat-tile, .card, .promo, .col-card, .programs li, .trainer, .prog, .explorer__body > *, .page-head, .edu-hero > *, .posters img, .samecolor__text > *, .footer__grid > div, .cart-row, .co-step, .summary';
const revealIO = !reduceMotion && 'IntersectionObserver' in window
  ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 })
  : null;
function reveal(root = document) {
  if (!revealIO) return;
  $$(REVEAL, root).forEach(el => {
    if (el.classList.contains('rv')) return;
    const sib = [...el.parentElement.children].filter(x => x.matches(REVEAL));
    el.style.setProperty('--d', Math.min(sib.indexOf(el), 7) * 70 + 'ms');
    el.classList.add('rv'); revealIO.observe(el);
  });
}
if (revealIO) {
  let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => reveal($('#main')), 16); }).observe(document.getElementById('main'), { childList: true, subtree: true });
}
window.addEventListener('scroll', () => $('#header').classList.toggle('is-scrolled', scrollY > 8), { passive: true });

/* ---------------- başlat ---------------- */
document.addEventListener('click', e => {
  const bk = e.target.closest('[data-back]'); if (bk) { goBack(bk.dataset.back); return; }
  const add = e.target.closest('[data-add]'); if (add && !add.disabled) { Cart.add(add.dataset.add); flashAdded(add); return; }
  const rm = e.target.closest('[data-rm]'); if (rm) { Cart.remove(rm.dataset.rm); return; }
  const inc = e.target.closest('[data-inc]'); if (inc) { const it = Cart.items.find(i => i.id === +inc.dataset.inc); Cart.set(inc.dataset.inc, it.qty + 1); return; }
  const dec = e.target.closest('[data-dec]'); if (dec) { const it = Cart.items.find(i => i.id === +dec.dataset.dec); Cart.set(dec.dataset.dec, it.qty - 1); return; }
});
document.addEventListener('change', e => { const s = e.target.closest('[data-set]'); if (s) Cart.set(s.dataset.set, +s.value || 1); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#addbar').hidden) $('#addbar-close').click(); });

/* Yönetim panelinden eklenen/değiştirilen ürünler ve stok (aynı adreste, /panel): localStorage 'kn_catalog' */
function applyCatalog(data) {
  let o = null;
  try { o = JSON.parse(localStorage.getItem('kn_catalog') || 'null'); } catch (e) { o = null; }
  if (!o || o.v !== 1) return;
  const have = new Set(data.products.map(p => p.id));
  (o.added || []).forEach(a => {
    if (have.has(a.id)) return;
    data.products.push({ slug: 'urun-' + a.id, short: '', desc: [], attrs: {}, sku: '', code: '', hex: null, hidden: false, reg: a.price, ...a, stock: (a.qty || 0) > 0 });
  });
  const by = new Map(data.products.map(p => [p.id, p]));
  Object.entries(o.edits || {}).forEach(([id, e]) => { const p = by.get(+id); if (p) Object.assign(p, e); });
  Object.entries(o.qty || {}).forEach(([id, q]) => { const p = by.get(+id); if (p) { p.qty = q; p.stock = q > 0; } });
}
/* Web siparişleri panel için kaydedilir: 'kn_site_orders' */
function siteOrderLog(o) {
  try {
    const l = JSON.parse(localStorage.getItem('kn_site_orders') || '[]');
    l.push(o);
    localStorage.setItem('kn_site_orders', JSON.stringify(l.slice(-200)));
  } catch (e) { /* depolama kapalıysa sipariş yine tamamlanır */ }
}

let RAW = '';
function loadData() {
  D = JSON.parse(RAW);
  applyCatalog(D);
  P.clear(); S.clear(); C.clear();
  TM = new Map((D.tree || []).map(m => [m.slug, m]));
  groupVariants(D);
  D.products.forEach(p => { P.set(p.id, p); S.set(p.slug, p); });
  (D.vSecondary || []).forEach(p => { P.set(p.id, p); S.set(p.slug, p); });
  D.cats.forEach(c => C.set(c.slug, c));
}
/* Aynı ürünün farklı hacimleri (15 ml / 50 ml) tek ürün olur: boyut ürün sayfasında seçilir */
const SIZE_RE = /[,\s]*(\d+(?:[.,]\d+)?)\s*ml\s*$/i;
function groupVariants(data) {
  const g = new Map();
  data.products.forEach(p => {
    const m = !p.hidden && p.name.match(SIZE_RE); if (!m || !p.places || !p.places.length) return;
    const key = p.name.replace(SIZE_RE, '').trim().toLowerCase() + '|' + p.places[0];
    if (!g.has(key)) g.set(key, []);
    g.get(key).push({ p, ml: parseFloat(m[1].replace(',', '.')) });
  });
  const drop = new Set(); data.vSecondary = [];
  g.forEach(list => {
    if (new Set(list.map(x => x.ml)).size < 2) return;
    list.sort((x, y) => x.ml - y.ml);
    const vs = list.map(({ p, ml }) => ({ id: p.id, slug: p.slug, ml, price: p.price, reg: p.reg, stock: !!p.stock, qty: p.qty, sku: p.sku }));
    const prim = (list.find(x => x.p.stock) || list[0]).p;
    prim.title = prim.name.replace(SIZE_RE, '').trim(); prim.variants = vs; prim.vOwn = { stock: !!prim.stock, price: prim.price, reg: prim.reg };
    prim.stock = vs.some(v => v.stock); prim.fromPrice = Math.min(...vs.filter(v => v.stock || !vs.some(x => x.stock)).map(v => v.price));
    list.forEach(({ p }) => { if (p !== prim) { p.vOf = prim.id; drop.add(p.id); data.vSecondary.push(p); } });
  });
  data.products = data.products.filter(p => !drop.has(p.id));
}
const nm = p => p.title || p.name;
/* Panelde ürün ya da stok değişince açık site sekmesi de güncellenir (ödeme ve sepet sayfaları hariç, yazılan bilgi kaybolmasın) */
window.addEventListener('storage', e => {
  if (e.key !== 'kn_catalog' || !RAW) return;
  loadData(); buildIndex(); Cart.render();
  if (!/^#\/(odeme|siparis)/.test(location.hash)) renderRoute(false);
});

async function init() {
  const res = await fetch('data.json?v=12');
  RAW = await res.text();
  loadData();
  buildIndex(); setupNav(); setupSearch();
  $('#cart-btn').addEventListener('click', () => { location.hash = '#/sepet'; });
  $('#addbar-close').addEventListener('click', () => { clearTimeout(addbarTimer); $('#addbar').classList.remove('show'); $('#addbar').hidden = true; });
  $('#account-btn').addEventListener('click', () => toast('Demo sürümde üyelik girişi kapalı.'));
  $('#kclub-form').addEventListener('submit', e => {
    e.preventDefault(); const v = $('#kclub-email').value.trim();
    $('#kclub-msg').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Kaydın alındı. İlk kampanya e-postası yakında gelecek.' : 'Geçerli bir e-posta adresi girin.';
  });
  Cart.render();
  reveal(document.querySelector('.footer'));
  window.addEventListener('hashchange', () => {
    prevHash = curHash; curHash = location.hash;
    // sepete hangi sayfadan gelindiyse geri dönüş orası olur
    if (curHash.startsWith('#/sepet') && prevHash && !prevHash.startsWith('#/sepet') && !prevHash.startsWith('#/odeme')) { returnTo = prevHash; store.set('k_return', returnTo); }
    if (!$('#addbar').hidden) { $('#addbar').classList.remove('show'); $('#addbar').hidden = true; }
    renderRoute();
  });
  renderRoute();
  if (window.initAssistant) initAssistant(); else window.addEventListener('load', () => window.initAssistant && window.initAssistant(), { once: true });
}
init().catch(err => { $('#main').innerHTML = `<div class="wrap empty"><h2>Mağaza yüklenemedi</h2><p>Sayfayı yenileyin. (${esc(err.message)})</p></div>`; });
