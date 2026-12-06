import { init, db, subscribe, activeProducts, stockState, cashTotals, customerById, plateIndex } from './store.js';
import { html, esc, money, includesTr, fmtPlate, normPlate, debounce, raw } from './util.js';
import { actions, binds, icon, logoMark, mount } from './ui.js';
import * as dashboard from './views/dashboard.js';
import * as products from './views/products.js';
import * as sales from './views/sales.js';
import * as customers from './views/customers.js';
import * as suppliers from './views/suppliers.js';
import * as cash from './views/cash.js';
import * as settings from './views/settings.js';

init();

const ROUTES = {
  '': { v: dashboard, nav: 'ozet' }, urunler: { v: products, nav: 'urunler' }, satislar: { v: sales, nav: 'satislar' },
  musteriler: { v: customers, nav: 'musteriler' }, toptancilar: { v: suppliers, nav: 'toptancilar' }, kasa: { v: cash, nav: 'kasa' }, ayarlar: { v: settings, nav: 'ayarlar' },
};
const NAV = [
  ['ozet', '#/', 'Genel bakış', 'dashboard'], ['satislar', '#/satislar', 'Satışlar', 'receipt'], ['urunler', '#/urunler', 'Ürünler', 'box'],
  ['musteriler', '#/musteriler', 'Müşteriler', 'users'], ['toptancilar', '#/toptancilar', 'Toptancılar', 'truck'], ['kasa', '#/kasa', 'Kasa', 'wallet'],
];

function shell() {
  document.getElementById('app').innerHTML = `
    <a class="skip" href="#main">İçeriğe geç</a>
    <aside class="side" id="side" aria-label="Ana menü">
      <a class="brand" href="#/" aria-label="CabalTire ana sayfa">${logoMark().s}<span class="brand-name" id="brand-name"></span></a>
      <nav class="nav" id="nav" aria-label="Bölümler">
        ${NAV.map(([k, href, label, ic]) => `<a class="nav-a" data-nav="${k}" href="${href}">${icon(ic).s}<span>${label}</span><em class="nav-n" id="nav-n-${k}" hidden></em></a>`).join('')}
      </nav>
      <div class="side-foot">
        <a class="side-cash" href="#/kasa"><span>Kasa toplamı</span><b id="side-cash"></b></a>
        <a class="nav-a" data-nav="ayarlar" href="#/ayarlar">${icon('settings').s}<span>Ayarlar</span></a>
      </div>
    </aside>
    <div class="scrim" id="scrim" hidden></div>
    <div class="main-col">
      <header class="top">
        <button class="icon-btn menu-btn" id="menu-btn" aria-label="Menüyü aç" aria-expanded="false" aria-controls="side">${icon('menu').s}</button>
        <div class="gsearch" role="search">
          ${icon('search').s}<label class="sr-only" for="gs">Ürün, müşteri veya plaka ara</label>
          <input id="gs" type="search" placeholder="Ürün, müşteri veya plaka ara  ( / )" autocomplete="off" aria-controls="gs-pop" aria-expanded="false">
          <div class="gs-pop" id="gs-pop" hidden></div>
        </div>
        <button class="btn primary top-new" data-act="sale.new">${icon('plus').s}<span>Yeni satış</span></button>
      </header>
      <div class="demo-bar" id="demo-bar" hidden><span><b>Demo veri.</b> Gördüğünüz ürün, müşteri ve satışlar örnektir, gerçek değildir.</span><a href="#/ayarlar">Gerçek kayıtlara geç</a></div>
      <main id="main" tabindex="-1"><div id="view"></div></main>
    </div>`;
}

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = h.split('?');
  return { segments: path.split('/').filter(Boolean).map(decodeURIComponent), query: Object.fromEntries(new URLSearchParams(qs)) };
}

let lastPath = null;
function route(fromRoute = true) {
  const { segments, query } = parse();
  const r = ROUTES[segments[0] || ''] || ROUTES[''];
  const root = document.getElementById('view');
  const y = window.scrollY;
  mount(root, r.v.render({ segments, query }));
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === r.nav;
    a.classList.toggle('on', on);
    on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  const path = segments.join('/');
  document.title = `${r.v.title} · ${db.meta.company}`;
  if (fromRoute && path !== lastPath) { window.scrollTo(0, 0); closeMenu(); document.getElementById('main').focus({ preventScroll: true }); }
  else window.scrollTo(0, y);
  lastPath = path;
  chrome();
}

function chrome() {
  document.getElementById('brand-name').textContent = db.meta.company;
  document.getElementById('side-cash').textContent = money(cashTotals().toplam);
  document.getElementById('demo-bar').hidden = !db.meta.demo;
  const crit = activeProducts().filter((p) => stockState(p) !== 'ok').length;
  const n = document.getElementById('nav-n-urunler');
  n.hidden = !crit;
  n.textContent = crit;
  n.setAttribute('aria-label', `${crit} kritik ürün`);
}

/* Menü (mobil) */
const side = () => document.getElementById('side');
function openMenu() { side().classList.add('open'); document.getElementById('scrim').hidden = false; document.getElementById('menu-btn').setAttribute('aria-expanded', 'true'); }
function closeMenu() { side().classList.remove('open'); document.getElementById('scrim').hidden = true; document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false'); }

/* Genel arama: ürün, müşteri, plaka, toptancı */
function search(qRaw) {
  const q = qRaw.trim();
  if (q.length < 2) return [];
  const out = [];
  const qn = q.replace(/[^\d]/g, '');
  db.products.filter((p) => !p.archived && (includesTr(`${p.brand} ${p.model} ${p.size}`, q) || (qn.length >= 3 && p.size.replace(/\D/g, '').includes(qn)))).slice(0, 5)
    .forEach((p) => out.push({ g: 'Ürün', t: `${p.brand} ${p.model}`, s: `${p.size} · stok ${p.qty}`, href: `#/urunler?q=${encodeURIComponent(p.size)}` }));
  db.customers.filter((c) => includesTr(`${c.name} ${c.phone}`, q)).slice(0, 5).forEach((c) => out.push({ g: 'Müşteri', t: c.name, s: c.phone || '', href: `#/musteriler/${c.id}` }));
  const pn = normPlate(q);
  if (pn.length >= 2) plateIndex().filter((e) => e.plate.includes(pn)).slice(0, 5).forEach((e) => out.push({ g: 'Plaka', t: fmtPlate(e.plate), s: `${e.vehicle || 'Araç'} · ${e.customerId ? customerById(e.customerId)?.name : 'Peşin'} · ${e.qty} adet`, href: e.customerId ? `#/musteriler/${e.customerId}` : '#/musteriler?tab=plakalar' }));
  db.suppliers.filter((s) => includesTr(`${s.name} ${s.contact}`, q)).slice(0, 3).forEach((s) => out.push({ g: 'Toptancı', t: s.name, s: s.contact || '', href: `#/toptancilar/${s.id}` }));
  return out;
}
let gsItems = [];
let gsIdx = -1;
function renderSearch() {
  const input = document.getElementById('gs');
  const pop = document.getElementById('gs-pop');
  gsItems = search(input.value);
  gsIdx = -1;
  if (input.value.trim().length < 2) { pop.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
  pop.innerHTML = gsItems.length
    ? gsItems.map((r, i) => `<a class="gs-item" href="${esc(r.href)}" data-i="${i}" role="option"><span class="gs-g">${esc(r.g)}</span><span class="gs-t">${esc(r.t)}</span><span class="gs-s">${esc(r.s)}</span></a>`).join('')
    : '<p class="gs-none">Sonuç bulunamadı</p>';
  pop.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}
function hideSearch() { document.getElementById('gs-pop').hidden = true; document.getElementById('gs').setAttribute('aria-expanded', 'false'); }

function wire() {
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#menu-btn')) { side().classList.contains('open') ? closeMenu() : openMenu(); return; }
    if (t.id === 'scrim') { closeMenu(); return; }
    if (!t.closest('.gsearch')) hideSearch();
    if (t.closest('.gs-item')) { hideSearch(); document.getElementById('gs').value = ''; return; }
    const act = t.closest('[data-act]');
    if (act) {
      const fn = actions[act.dataset.act];
      if (fn) { if (act.tagName === 'A') e.preventDefault(); fn(act, e); return; }
    }
    const row = t.closest('tr[data-href]');
    if (row && !t.closest('a, button, input, select')) location.hash = row.dataset.href;
    if (t.closest('.nav-a')) closeMenu();
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-bind]');
    if (el && binds[el.dataset.bind]) binds[el.dataset.bind](el.type === 'checkbox' ? el.checked : el.value, el);
    if (e.target.id === 'gs') renderSearch();
  });
  document.addEventListener('keydown', (e) => {
    const gs = document.getElementById('gs');
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); gs.focus(); return; }
    if (e.target === gs) {
      const items = [...document.querySelectorAll('.gs-item')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        gsIdx = (gsIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((a, i) => a.classList.toggle('on', i === gsIdx));
        items[gsIdx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        const pick = items[Math.max(gsIdx, 0)];
        if (pick) { location.hash = pick.getAttribute('href'); gs.value = ''; hideSearch(); gs.blur(); }
      } else if (e.key === 'Escape') { gs.value = ''; hideSearch(); }
    }
    if (e.key === 'Escape') closeMenu();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-act][tabindex]')) { e.preventDefault(); e.target.click(); }
  });
  window.addEventListener('hashchange', () => route(true));
  window.addEventListener('app:rerender', () => route(false));
  const re = debounce(() => route(false), 30);
  subscribe(re);
  window.addEventListener('storage', (e) => { if (e.key === 'cabaltire.v1') location.reload(); });
}

shell();
wire();
route(true);
