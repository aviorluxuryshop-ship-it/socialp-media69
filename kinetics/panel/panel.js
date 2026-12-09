/* Kinetics Yönetim Paneli (demo)
   Statik, derleme adımı yok. Veri ilk açılışta tohumlu rastgele üretilir ve tarayıcıda saklanır.
   Pazar yeri bağlantıları örnektir: "eşitle" düğmesi örnek sipariş üretir. */
'use strict';

/* ================= Yardımcılar ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const fmtTL = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtTL0 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
const fmtN = new Intl.NumberFormat('tr-TR');
const money = n => fmtTL.format(n || 0);
const money0 = n => fmtTL0.format(Math.round(n || 0));
const num = n => fmtN.format(n || 0);
const pct = n => (n * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + '%';
const round2 = n => Math.round(n * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const keyToTs = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const fDate = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
const fDateS = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const fDT = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const fTime = t => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const trLower = s => String(s || '').toLocaleLowerCase('tr-TR');
const norm = s => trLower(s).replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9#]+/g, ' ').trim();
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'az önce';
  if (m < 60) return m + ' dk önce';
  const h = Math.round(m / 60);
  if (h < 24) return h + ' sa önce';
  return Math.round(h / 24) + ' gün önce';
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* yok say */ } }
};

const I = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  orders: '<path d="M6 3h12l1 18H5z"/><path d="M9 7a3 3 0 0 0 6 0"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
  ledger: '<path d="M5 3h11l3 3v15H5z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  label: '<path d="M4 4h10l6 6-10 10-6-6z"/><circle cx="9" cy="9" r="1.5"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  note: '<path d="M4 4h16v12H8l-4 4z"/>'
};
const ico = (n, a = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${a}>${I[n]}</svg>`;
/* Panel /panel/ altında çalışırken site dosyaları bir üsttedir; önizlemede aynı klasördedir */
const ROOT = location.pathname.split('/').includes('panel') ? '../' : './';
const imgSrc = p => (!p || !p.img) ? 'data:,' : /^(data:|https?:|blob:)/.test(p.img) ? p.img : ROOT + 'img/' + p.img;

/* ================= Sabitler ================= */
const CH = {
  web: { name: 'Web sitesi', short: 'Web', mark: 'K', store: 'kinetics.com.tr', carrier: null },
  ty: { name: 'Trendyol', short: 'Trendyol', mark: 'TY', store: 'Kinetics Türkiye Resmi Mağaza', carrier: 'Trendyol Express', fee: .19 },
  hb: { name: 'Hepsiburada', short: 'Hepsiburada', mark: 'HB', store: 'Kinetics Official', carrier: 'Aras Kargo', fee: .17 },
  amz: { name: 'Amazon', short: 'Amazon', mark: 'A', store: 'Kinetics Beauty TR', carrier: 'Aras Kargo', fee: .15 },
  wa: { name: 'WhatsApp', short: 'WhatsApp', mark: 'WA', store: 'WhatsApp siparişleri', carrier: null, manual: true },
  shop: { name: 'Dükkan', short: 'Dükkan', mark: 'D', store: 'Mağaza satışı', carrier: null, manual: true }
};
const CH_KEYS = Object.keys(CH);
const MP_KEYS = ['web', 'ty', 'hb', 'amz'];
const chTag = c => `<span class="ch ch--${c}">${esc(CH[c].short)}</span>`;
const ST = {
  new: { t: 'Yeni', c: 'new' }, prep: { t: 'Hazırlanıyor', c: 'prep' }, ship: { t: 'Kargoda', c: 'ship' },
  done: { t: 'Teslim edildi', c: 'done' }, cancel: { t: 'İptal', c: 'cancel' }, return: { t: 'İade', c: 'return' }
};
const stTag = s => `<span class="pill pill--${ST[s].c}">${ST[s].t}</span>`;
const CARRIERS = ['Aras Kargo', 'Trendyol Express'];
const CARI_TYPES = { kurumsal: 'Kurumsal', bireysel: 'Bireysel', pazaryeri: 'Pazar yeri' };
const MOVE = {
  satis: { t: 'Satış faturası', sign: 1 }, odeme: { t: 'Ödeme', sign: 1 },
  tahsilat: { t: 'Tahsilat', sign: -1 }, iade: { t: 'İade faturası', sign: -1 }, komisyon: { t: 'Komisyon kesintisi', sign: -1 }
};
const CITIES = [['İstanbul', 30], ['Ankara', 12], ['İzmir', 10], ['Bursa', 6], ['Antalya', 6], ['Kocaeli', 4], ['Adana', 4], ['Konya', 4], ['Gaziantep', 3], ['Mersin', 3], ['Eskişehir', 3], ['Kayseri', 2], ['Samsun', 2], ['Trabzon', 2], ['Muğla', 2], ['Denizli', 2], ['Tekirdağ', 2]];
const CITY_NAMES = CITIES.map(c => c[0]).sort((a, b) => a.localeCompare(b, 'tr'));

/* ================= Veri üretimi ================= */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
let R = Math.random;
const rint = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = arr => arr[Math.floor(R() * arr.length)];
const wpick = pairs => { const tot = pairs.reduce((s, p) => s + p[1], 0); let x = R() * tot; for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; } return pairs[pairs.length - 1][0]; };
const digits = n => { let s = String(rint(1, 9)); while (s.length < n) s += rint(0, 9); return s; };

const FIRST = ['Ayşe', 'Fatma', 'Zeynep', 'Elif', 'Merve', 'Büşra', 'Esra', 'Seda', 'Derya', 'Gizem', 'Ece', 'Deniz', 'Selin', 'İrem', 'Melis', 'Pınar', 'Tuğba', 'Gamze', 'Cansu', 'Sibel', 'Ebru', 'Hande', 'Nazlı', 'Burcu', 'Duygu', 'Özge', 'Damla', 'Yasemin', 'Aslı', 'Ceren', 'Buse', 'Sevgi', 'Hatice', 'Emine', 'Kübra', 'Aylin', 'Dilara', 'Ezgi', 'Emre', 'Burak', 'Can', 'Mert'];
const LAST = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Güneş', 'Aksoy', 'Bulut', 'Korkmaz', 'Tekin', 'Ünal', 'Acar', 'Karaca', 'Erdem'];
const MAH = ['Cumhuriyet', 'Atatürk', 'Bahçelievler', 'Yenimahalle', 'Fatih', 'Kültür', 'Barbaros', 'Moda', 'Kızılay', 'Alsancak', 'Göztepe', 'Esentepe'];
const SOK = ['Lale', 'Gül', 'Menekşe', 'Papatya', 'Çınar', 'Ihlamur', 'Akasya', 'Manolya', 'Zambak', 'Defne'];
const NOTES = [
  'Shield renk kartelası istedi, siparişle birlikte gönderildi.',
  'Kapıda ödemeyi tercih ediyor; teslimatta nakit yerine kart kullanıyor.',
  'Salon için toplu alım indirimi sordu, %10 teklif edildi.',
  'Teslimatın 14.00 sonrasına planlanmasını rica etti.',
  'Masterday eğitimine katılmak istiyor, takvim gönderildi.',
  'Yeni sezon Botanica renklerini sordu, stok gelince haber verilecek.',
  'Faturanın şirket adına kesilmesi gerekiyor.',
  'Bir önceki siparişteki eksik ürün tamamlandı, memnun kaldı.',
  'SolarGel deneme seti için geri dönüş bekliyor.'
];
const SALON_A = ['Nail Bar', 'Güzellik Salonu', 'Nail Studio', 'Tırnak Atölyesi', 'Beauty Lounge', 'Manikür Evi'];
const SALON_B = ['Lotus', 'Mira', 'Pera', 'Ada', 'Vera', 'Luna', 'Nova', 'Bella', 'Sedef', 'İnci', 'Gül', 'Asya', 'Defne', 'Leyla', 'Mavi', 'Sahra'];

function slug(s) { return norm(s).replace(/ /g, '.'); }
function phone() { return '05' + pick(['32', '33', '35', '42', '44', '52', '54', '55']) + ' ' + rint(100, 999) + ' ' + pad(rint(10, 99)) + ' ' + pad(rint(10, 99)); }
function address(city) { return `${pick(MAH)} Mah. ${pick(SOK)} Sok. No: ${rint(1, 140)}/${rint(1, 18)}, ${city}`; }
function tracking(carrier) {
  const pre = { 'Aras Kargo': '3', 'Trendyol Express': 'TEX' }[carrier] || '9';
  return pre + digits(12 - pre.length);
}
function orderNo(ch) {
  if (ch === 'web') return 'KN' + digits(6);
  if (ch === 'ty') return digits(10);
  if (ch === 'hb') return digits(9);
  return '40' + rint(2, 8) + '-' + digits(7) + '-' + digits(7);
}

let CATS = {};
let db = null;

const DEMO_SALES = false;
function generate(products) {
  R = rngFrom(20261201);
  const now = Date.now();
  const today = startOfDay(now);
  const D = { v: 5, anchor: dayKey(now), seq: { o: 1, c: 1, k: 1001, m: 1, man: 0 }, siteSeen: [], products: [], customers: [], orders: [], caris: [], moves: [], stockMoves: [], syncs: [], intg: {} };

  /* Ürünler ve stok */
  for (const p of products) {
    const big = ['ekipmanlar'].includes(p.cat);
    const min = big ? 4 : 12;
    let stock = 0;
    if (p.qty != null) stock = p.inStock ? p.qty : 0;
    else if (p.inStock) { const roll = R(); stock = roll < .08 ? rint(1, min - 1) : rint(min + 2, big ? 40 : 220); }
    D.products.push({ id: p.id, slug: p.slug, sku: p.sku || 'KN-' + p.id, name: p.name, cat: p.cat, price: p.price, reg: p.reg, img: p.img, hidden: !!p.hidden, stock, min });
  }

  /* Örnek satış yok: müşteri, sipariş, cari ve hareketler gerçek kullanımla oluşur (demo üretimi için DEMO_SALES = true) */
  if (!DEMO_SALES) {
    for (const c of MP_KEYS) D.intg[c] = { on: true, orders: true, stock: true, price: c !== 'amz', lastSync: now };
    R = Math.random;
    return D;
  }

  /* Müşteriler */
  const mkCustomer = (kind, created) => {
    const city = wpick(CITIES);
    const fn = pick(FIRST), ln = pick(LAST);
    const salonName = kind === 'kurumsal' ? (R() < .5 ? `${pick(SALON_B)} ${pick(SALON_A)}` : `${ln} ${pick(SALON_A)}`) : null;
    const c = {
      id: 'c' + D.seq.c++, kind, name: salonName || `${fn} ${ln}`, contact: `${fn} ${ln}`,
      phone: phone(), email: `${slug(fn)}.${slug(ln)}${rint(1, 99)}@example.com`, city, address: address(city),
      source: kind === 'kurumsal' ? 'web' : wpick([['web', 40], ['ty', 30], ['hb', 18], ['amz', 12]]),
      taxNo: kind === 'kurumsal' ? digits(10) : '', createdAt: created, notes: []
    };
    if (R() < .35) {
      const n = rint(1, 2);
      for (let i = 0; i < n; i++) c.notes.push({ at: created + rint(1, 120) * DAY / 2, text: pick(NOTES), by: pick(['Selin (Müşteri hizmetleri)', 'Mert (Satış)', 'Yönetici']) });
    }
    D.customers.push(c);
    return c;
  };
  for (let i = 0; i < 150; i++) mkCustomer(R() < .17 ? 'kurumsal' : 'bireysel', today - rint(60, 420) * DAY);

  /* Siparişler: son 180 gün */
  const DAYS = 180;
  const byProduct = D.products.filter(p => p.stock > 0 || R() < .5);
  for (let d = DAYS; d >= 0; d--) {
    const dayTs = today - d * DAY;
    const wd = new Date(dayTs).getDay();
    const trend = 1 + (DAYS - d) / DAYS * .45;
    let n = Math.round((3.5 + R() * 4) * trend * (wd === 0 || wd === 6 ? 1.3 : 1));
    if (d === 0) n = Math.min(n, Math.max(2, Math.round(n * (new Date(now).getHours() / 24))));
    for (let i = 0; i < n; i++) {
      const ch = wpick([['web', 34], ['ty', 32], ['hb', 20], ['amz', 14]]);
      let cust;
      if (ch === 'web' && R() < .3) cust = pick(D.customers.filter(c => c.kind === 'kurumsal'));
      else {
        cust = R() < .55 ? pick(D.customers.filter(c => c.kind === 'bireysel' && c.source === ch)) : null;
        if (!cust) { cust = mkCustomer('bireysel', dayTs - rint(0, 2) * DAY); cust.source = ch; }
      }
      if (cust.createdAt > dayTs) cust.createdAt = dayTs - DAY;
      const salon = cust.kind === 'kurumsal';
      const lines = rint(1, salon ? 5 : 3);
      const items = [];
      const used = new Set();
      for (let j = 0; j < lines; j++) {
        const p = pick(byProduct);
        if (used.has(p.id)) continue;
        used.add(p.id);
        items.push({ pid: p.id, qty: salon ? rint(2, 6) : (R() < .8 ? 1 : 2), price: p.price });
      }
      let hour = rint(8, 23), min = rint(0, 59);
      let at = dayTs + hour * 3600000 + min * 60000;
      if (at > now) at = now - rint(5, 180) * 60000;
      makeOrder(D, { ch, cust, items, at });
    }
  }
  D.orders.sort((a, b) => b.at - a.at);

  /* Durumlar */
  for (const o of D.orders) {
    const age = (now - o.at) / DAY;
    let st;
    if (age < .35) st = R() < .8 ? 'new' : 'prep';
    else if (age < 1) st = wpick([['new', 30], ['prep', 45], ['ship', 25]]);
    else if (age < 2.2) st = wpick([['prep', 20], ['ship', 70], ['cancel', 4], ['done', 6]]);
    else if (age < 4.5) st = wpick([['ship', 45], ['done', 50], ['cancel', 5]]);
    else st = wpick([['done', 90], ['cancel', 5], ['return', 5]]);
    applyStatus(o, st, o.at);
  }

  /* Cari hesaplar */
  const mkCari = (o) => {
    const k = { id: 'k' + D.seq.k, code: 'C-' + D.seq.k++, kind: o.kind, title: o.title, customerId: o.customerId || null, channel: o.channel || null, taxOffice: o.taxOffice || '', taxNo: o.taxNo || '', phone: o.phone || '', city: o.city || '', createdAt: o.createdAt };
    D.caris.push(k);
    return k;
  };
  const mp = {};
  for (const c of ['ty', 'hb', 'amz']) mp[c] = mkCari({ kind: 'pazaryeri', title: { ty: 'DSM Grup (Trendyol)', hb: 'D-Market (Hepsiburada)', amz: 'Amazon Türkiye' }[c], channel: c, taxOffice: 'Büyük Mükellefler', taxNo: digits(10), city: 'İstanbul', createdAt: today - 400 * DAY });
  for (const c of D.customers.filter(c => c.kind === 'kurumsal')) mkCari({ kind: 'kurumsal', title: c.name, customerId: c.id, taxOffice: c.city + ' VD', taxNo: c.taxNo, phone: c.phone, city: c.city, createdAt: c.createdAt });
  for (const c of D.customers.filter(c => c.kind === 'bireysel').slice(0, 6)) mkCari({ kind: 'bireysel', title: c.name, customerId: c.id, phone: c.phone, city: c.city, createdAt: c.createdAt });
  const cariOf = custId => D.caris.find(k => k.customerId === custId);
  const addMove = (k, type, amount, at, desc, doc) => D.moves.push({ id: 'm' + D.seq.m++, cariId: k.id, type, amount: round2(amount), at, desc, doc: doc || '' });

  for (const o of [...D.orders].reverse()) {
    if (o.status === 'cancel') continue;
    if (o.ch !== 'web') {
      if (o.status === 'done' || o.status === 'return') {
        addMove(mp[o.ch], 'satis', o.total, o.at + DAY, `${CH[o.ch].name} siparişi ${o.no}`, o.no);
        o.cari = mp[o.ch].id;
        if (o.status === 'return') addMove(mp[o.ch], 'iade', o.total, o.at + 5 * DAY, `İade: ${o.no}`, o.no);
      }
      continue;
    }
    const k = cariOf(o.custId);
    if (k) {
      addMove(k, 'satis', o.total, o.at, `Web siparişi ${o.no}`, o.no);
      o.cari = k.id;
    }
  }
  /* Pazar yeri hakedişleri: her pazartesi 14 günü dolan satışlar ödenir */
  for (const c of ['ty', 'hb', 'amz']) {
    const k = mp[c];
    for (let d = DAYS; d >= 0; d -= 7) {
      const t = today - d * DAY;
      const due = D.moves.filter(m => m.cariId === k.id && m.type === 'satis' && !m.paid && m.at < t - 14 * DAY);
      if (!due.length) continue;
      const sum = due.reduce((s, m) => s + m.amount, 0);
      due.forEach(m => { m.paid = true; });
      addMove(k, 'komisyon', sum * CH[c].fee, t + 10 * 3600000, `${CH[c].name} komisyonu (%${Math.round(CH[c].fee * 100)})`, 'KMS-' + digits(6));
      addMove(k, 'tahsilat', sum * (1 - CH[c].fee), t + 11 * 3600000, `${CH[c].name} hakediş ödemesi`, 'HKD-' + digits(6));
    }
  }
  /* Kurumsal tahsilatlar */
  for (const k of D.caris.filter(k => k.kind !== 'pazaryeri')) {
    const sales = D.moves.filter(m => m.cariId === k.id && m.type === 'satis').sort((a, b) => a.at - b.at);
    let owed = 0;
    for (const m of sales) {
      owed += m.amount;
      if (m.at < now - 10 * DAY && R() < .7) {
        const amt = R() < .75 ? owed : Math.round(owed * .5);
        addMove(k, 'tahsilat', amt, m.at + rint(3, 9) * DAY, pick(['Havale/EFT tahsilatı', 'Kredi kartı tahsilatı', 'Elden tahsilat']), 'THS-' + digits(6));
        owed -= amt;
      }
    }
  }
  D.moves.forEach(m => { delete m.paid; });
  D.moves.sort((a, b) => b.at - a.at);

  /* Stok hareketleri (giriş) */
  for (const p of D.products) {
    const n = rint(1, 3);
    for (let i = 0; i < n; i++) D.stockMoves.push({ id: 's' + D.seq.m++, pid: p.id, type: 'giris', qty: rint(2, 8) * 12, at: today - rint(5, 170) * DAY + 10 * 3600000, note: 'Depo girişi, Kinetics Letonya sevkiyatı' });
  }
  D.stockMoves.sort((a, b) => b.at - a.at);

  /* Entegrasyonlar */
  for (const c of MP_KEYS) D.intg[c] = { on: true, orders: true, stock: true, price: c !== 'amz', lastSync: now - rint(3, 40) * 60000 };
  for (let i = 0; i < 6; i++) {
    const c = pick(MP_KEYS);
    D.syncs.push({ ch: c, at: now - (i * 47 + rint(5, 40)) * 60000, n: rint(0, 3), ok: true });
  }
  D.syncs.sort((a, b) => b.at - a.at);
  R = Math.random;
  return D;
}

function makeOrder(D, { ch, cust, items, at }) {
  const subtotal = round2(items.reduce((s, it) => s + it.qty * it.price, 0));
  const shipping = ch === 'web' ? (subtotal >= 3000 ? 0 : 89.9) : 0;
  const o = {
    id: 'o' + D.seq.o++, no: orderNo(ch), ch, custId: cust.id, at, items, subtotal, shipping, total: round2(subtotal + shipping),
    pay: ch === 'web' ? wpick([['Kredi kartı', 70], ['Havale/EFT', 18], ['Kapıda ödeme', 12]]) : CH[ch].name + ' ödemesi',
    status: 'new', cargo: null, cari: null, log: [{ at, t: `${CH[ch].name} üzerinden sipariş alındı` }]
  };
  D.orders.push(o);
  return o;
}

function applyStatus(o, st, base) {
  const t1 = base + (0.2 + R() * .5) * DAY;
  const t2 = t1 + (0.3 + R() * .6) * DAY;
  const t3 = t2 + (1 + R() * 1.5) * DAY;
  const now = Date.now();
  const clamp = t => Math.min(t, now - 60000);
  if (st === 'cancel') { o.status = 'cancel'; o.log.push({ at: clamp(base + 3 * 3600000), t: 'Sipariş iptal edildi' }); return; }
  if (st === 'new') return;
  const carrier = CH[o.ch].carrier || wpick([['Aras Kargo', 62], ['Trendyol Express', 38]]);
  o.cargo = { carrier, no: tracking(carrier), desi: Math.max(1, Math.ceil(o.items.reduce((s, i) => s + i.qty, 0) / 4)), labelAt: clamp(t1) };
  o.status = 'prep';
  o.log.push({ at: clamp(t1), t: `Kargo etiketi oluşturuldu (${carrier})` });
  if (st === 'prep') return;
  o.cargo.shipAt = clamp(t2); o.status = 'ship';
  o.log.push({ at: clamp(t2), t: 'Kargoya verildi' });
  if (st === 'ship') return;
  o.cargo.doneAt = clamp(t3); o.status = 'done';
  o.log.push({ at: clamp(t3), t: 'Teslim edildi' });
  if (st === 'return') { o.status = 'return'; o.log.push({ at: clamp(t3 + 3 * DAY), t: 'İade alındı, ürünler depoya döndü' }); }
}

/* Kayıtlı demo verisini bugüne kaydır: dün açıldıysa her tarih bir gün ileri gider */
function shiftDates(D) {
  const diff = keyToTs(dayKey(Date.now())) - keyToTs(D.anchor);
  if (diff <= 0) return;
  const sh = t => (typeof t === 'number' ? t + diff : t);
  for (const o of D.orders) {
    o.at = sh(o.at);
    o.log.forEach(l => { l.at = sh(l.at); });
    if (o.cargo) ['labelAt', 'shipAt', 'doneAt'].forEach(k => { if (o.cargo[k]) o.cargo[k] = sh(o.cargo[k]); });
  }
  D.customers.forEach(c => { c.createdAt = sh(c.createdAt); c.notes.forEach(n => { n.at = sh(n.at); }); });
  D.caris.forEach(k => { k.createdAt = sh(k.createdAt); });
  D.moves.forEach(m => { m.at = sh(m.at); });
  D.stockMoves.forEach(m => { m.at = sh(m.at); });
  D.syncs.forEach(s => { s.at = sh(s.at); });
  MP_KEYS.forEach(c => { D.intg[c].lastSync = sh(D.intg[c].lastSync); });
  D.anchor = dayKey(Date.now());
}

let saveT = 0;
/* Panelden eklenen ürünlerin görselleri yalnızca 'kn_catalog' içinde durur; böylece depolama iki kat dolmaz */
const dbReplacer = (k, v) => (k === 'imgs' || (k === 'img' && typeof v === 'string' && v.startsWith('data:'))) ? undefined : v;
let saveWarned = false;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem('kp_db', JSON.stringify(db, dbReplacer)); saveWarned = false; }
    catch (e) { if (!saveWarned) { saveWarned = true; toast('Tarayıcı depolaması dolu: değişiklikler kaydedilemedi.'); } }
  }, 150);
}

/* ================= Sorgular ================= */
const P = id => db.products.find(p => p.id === id);
const C = id => db.customers.find(c => c.id === id);
const K = id => db.caris.find(k => k.id === id);
const O = id => db.orders.find(o => o.id === id);
const cariOfCustomer = cid => db.caris.find(k => k.customerId === cid);
const cariMoves = kid => db.moves.filter(m => m.cariId === kid);
const balance = kid => round2(cariMoves(kid).reduce((s, m) => s + MOVE[m.type].sign * m.amount, 0));
const stockState = p => p.stock <= 0 ? 'out' : p.stock < p.min ? 'low' : 'ok';
const STOCK_ST = { out: ['Tükendi', 'bad'], low: ['Kritik', 'warn'], ok: ['Yeterli', 'ok'] };
const stockTag = p => { const s = STOCK_ST[stockState(p)]; return `<span class="pill pill--${s[1]}">${s[0]}</span>`; };
const isSale = o => o.status !== 'cancel' && o.status !== 'return';
const custOrders = cid => db.orders.filter(o => o.custId === cid);

/* Tarih aralığı */
const PRESETS = [['today', 'Bugün'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün'], ['month', 'Bu ay'], ['lastmonth', 'Geçen ay'], ['90', 'Son 90 gün'], ['180', 'Son 180 gün'], ['custom', 'Özel aralık']];
function presetRange(p) {
  const t = startOfDay(Date.now()), d = new Date(t);
  if (p === 'today') return [t, t];
  if (p === 'month') return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), t];
  if (p === 'lastmonth') return [new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 0).getTime()];
  const n = Number(p) || 30;
  return [t - (n - 1) * DAY, t];
}
let RANGE = (() => {
  const s = store.get('kp_range', null);
  if (s && s.p && s.p !== 'custom') { const [a, b] = presetRange(s.p); return { p: s.p, from: a, to: b }; }
  if (s && s.p === 'custom' && s.from && s.to) return s;
  const [a, b] = presetRange('30'); return { p: '30', from: a, to: b };
})();
const rangeEnd = () => RANGE.to + DAY - 1;
const inRange = (t, from = RANGE.from, to = rangeEnd()) => t >= from && t <= to;
function prevRange() { const len = RANGE.to - RANGE.from + DAY; return [RANGE.from - len, RANGE.from - 1]; }
const rangeLabel = () => RANGE.from === RANGE.to ? fDate(RANGE.from) : `${fDateS(RANGE.from)} – ${fDate(RANGE.to)}`;

function stats(from, to, chs) {
  const os = db.orders.filter(o => inRange(o.at, from, to) && (!chs || chs.includes(o.ch)));
  const sales = os.filter(isSale);
  const revenue = round2(sales.reduce((s, o) => s + o.total, 0));
  const units = sales.reduce((s, o) => s + o.items.reduce((a, i) => a + i.qty, 0), 0);
  const shipped = db.orders.filter(o => o.cargo && o.cargo.shipAt && inRange(o.cargo.shipAt, from, to) && (!chs || chs.includes(o.ch)));
  const bad = os.filter(o => o.status === 'cancel' || o.status === 'return').length;
  return { os, sales, revenue, units, shipped, orders: os.length, avg: sales.length ? revenue / sales.length : 0, badRate: os.length ? bad / os.length : 0, bad };
}
function delta(cur, prev, inverse) {
  if (!prev) return '<span class="delta delta--flat">yeni</span>';
  const d = (cur - prev) / prev;
  if (Math.abs(d) < .005) return '<span class="delta delta--flat">0%</span>';
  const up = d > 0, good = inverse ? !up : up;
  return `<span class="delta delta--${good ? 'up' : 'down'}">${up ? '+' : '−'}${pct(Math.abs(d))}</span>`;
}

/* ================= Arayüz parçaları ================= */
function toast(msg) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = ico('check') + `<span>${esc(msg)}</span>`;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 250); }, 3600);
}

let modalReturn = null;
function openModal(title, html, mount) {
  const m = $('#modal');
  modalReturn = document.activeElement;
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  m.hidden = false;
  document.body.style.overflow = 'hidden';
  if (mount) mount($('#modal-body'));
  const f = $('#modal-body').querySelector('[autofocus], input:not([type=hidden]):not([type=radio]), select, textarea, button');
  (f || $('#modal .modal__head .icon-btn')).focus({ preventScroll: true });
}
function closeModal() {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true;
  $('#modal-body').innerHTML = '';
  document.body.style.overflow = '';
  if (modalReturn && document.contains(modalReturn)) modalReturn.focus({ preventScroll: true });
}
$('#modal').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('#modal').hidden) { closeModal(); return; }
    if (document.documentElement.classList.contains('nav-open')) setNavOpen(false);
  }
  if (e.key === 'Tab' && !$('#modal').hidden) {
    const f = $$('#modal button, #modal input, #modal select, #modal textarea, #modal a[href]').filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

function setBusy(btn, on) { if (!btn) return; btn.disabled = on; btn.classList.toggle('is-busy', on); }

function copyText(text, btn) {
  const done = () => toast('Rapor panoya kopyalandı');
  try {
    navigator.clipboard.writeText(text).then(done, () => fallback());
  } catch (e) { fallback(); }
  function fallback() {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (ok) done(); else toast('Kopyalanamadı. Tabloyu seçip elle kopyalayın.');
    if (btn) btn.focus();
  }
}

function rangePicker(id = 'rp') {
  const fromK = dayKey(RANGE.from), toK = dayKey(RANGE.to), maxK = dayKey(Date.now());
  return `<div class="range" id="${id}">
    <label class="sr-only" for="${id}-p">Dönem</label>
    <select class="select" id="${id}-p">${PRESETS.map(([k, t]) => `<option value="${k}"${RANGE.p === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
    <div class="range__dates">
      <label class="sr-only" for="${id}-f">Başlangıç tarihi</label>
      <input class="input" type="date" id="${id}-f" value="${fromK}" max="${maxK}">
      <span aria-hidden="true">–</span>
      <label class="sr-only" for="${id}-t">Bitiş tarihi</label>
      <input class="input" type="date" id="${id}-t" value="${toK}" max="${maxK}">
    </div>
  </div>`;
}
function mountRange(root, id, onChange) {
  const sel = $('#' + id + '-p', root), f = $('#' + id + '-f', root), t = $('#' + id + '-t', root);
  if (!sel) return;
  sel.addEventListener('change', () => {
    if (sel.value === 'custom') { RANGE.p = 'custom'; store.set('kp_range', RANGE); f.focus(); return; }
    const [a, b] = presetRange(sel.value);
    RANGE = { p: sel.value, from: a, to: b };
    store.set('kp_range', RANGE);
    onChange();
  });
  const custom = () => {
    if (!f.value || !t.value) return;
    let a = keyToTs(f.value), b = keyToTs(t.value);
    if (a > b) [a, b] = [b, a];
    RANGE = { p: 'custom', from: a, to: b };
    store.set('kp_range', RANGE);
    onChange();
  };
  f.addEventListener('change', custom);
  t.addEventListener('change', custom);
}

function pager(total, page, size) {
  const pages = Math.max(1, Math.ceil(total / size));
  const a = total ? (page - 1) * size + 1 : 0, b = Math.min(total, page * size);
  return `<div class="pager"><span>${num(total)} kayıttan ${num(a)}–${num(b)} gösteriliyor</span>
    <div class="pager__btns"><button class="btn btn--ghost btn--sm" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Önceki</button>
    <button class="btn btn--ghost btn--sm" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>Sonraki</button></div></div>`;
}
const emptyBox = (title, text, action = '') => `<div class="empty">${ico('search')}<strong>${esc(title)}</strong><span>${esc(text)}</span>${action}</div>`;

/* ---- Grafik: kanal bazında yığılmış sütun ---- */
function bucketize(from, to, gran) {
  const out = [];
  if (gran === 'day') { for (let t = from; t <= to; t += DAY) { const s = startOfDay(t); out.push({ a: s, b: s + DAY - 1, label: fDateS(s) }); } }
  else if (gran === 'week') {
    let s = from;
    while (s <= to) { const e = Math.min(s + 7 * DAY - 1, to + DAY - 1); out.push({ a: s, b: e, label: fDateS(s) }); s += 7 * DAY; }
  } else {
    const d = new Date(from); let y = d.getFullYear(), m = d.getMonth();
    while (new Date(y, m, 1).getTime() <= to) {
      const a = Math.max(from, new Date(y, m, 1).getTime()), b = Math.min(to + DAY - 1, new Date(y, m + 1, 1).getTime() - 1);
      out.push({ a, b, label: new Date(y, m, 1).toLocaleDateString('tr-TR', { month: 'short', year: '2-digit' }) });
      m++; if (m > 11) { m = 0; y++; }
    }
  }
  return out;
}
const autoGran = () => { const days = (RANGE.to - RANGE.from) / DAY + 1; return days <= 45 ? 'day' : days <= 200 ? 'week' : 'month'; };
const GRAN_T = { day: 'Günlük', week: 'Haftalık', month: 'Aylık' };

function chartData(gran, chs, metric = 'rev') {
  const bs = bucketize(RANGE.from, RANGE.to, gran);
  const sales = db.orders.filter(o => isSale(o) && inRange(o.at) && chs.includes(o.ch));
  for (const b of bs) { b.v = {}; chs.forEach(c => { b.v[c] = 0; }); }
  for (const o of sales) {
    const b = bs.find(x => o.at >= x.a && o.at <= x.b);
    if (b) b.v[o.ch] += metric === 'rev' ? o.total : 1;
  }
  return bs;
}

const charts = new Map();
function drawStack(el) {
  const spec = charts.get(el.id);
  if (!spec) return;
  const { buckets, series } = spec;
  const W = Math.max(260, el.clientWidth), H = W < 520 ? 220 : 260;
  const padL = W < 520 ? 44 : 58, padB = 26, padT = 10, padR = 6;
  const iw = W - padL - padR, ih = H - padT - padB;
  const tot = b => series.reduce((s, c) => s + (b.v[c] || 0), 0);
  let max = Math.max(1, ...buckets.map(tot));
  const step = niceStep(max / 4);
  max = Math.ceil(max / step) * step;
  const bw = iw / buckets.length, gap = Math.min(6, bw * .28);
  const y = v => padT + ih - v / max * ih;
  const short = v => v >= 1e6 ? (v / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn' : v >= 1e3 ? (v / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' B' : v.toLocaleString('tr-TR');
  let g = '';
  for (let v = 0; v <= max + 1e-6; v += step) g += `<line class="gl" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${padL - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}${spec.metric === 'rev' && v ? ' ₺' : ''}</text>`;
  const every = Math.max(1, Math.ceil(buckets.length / Math.floor(iw / (W < 520 ? 46 : 58))));
  let bars = '';
  buckets.forEach((b, i) => {
    let acc = 0;
    const x = padL + i * bw + gap / 2, w = Math.max(1, bw - gap);
    for (const c of series) {
      const v = b.v[c] || 0; if (!v) continue;
      const y1 = y(acc + v), h = y(acc) - y1;
      bars += `<rect x="${x}" y="${y1}" width="${w}" height="${Math.max(0, h - (acc ? .6 : 0))}" rx="${Math.min(2, w / 4)}" style="fill:var(--ch-${c})"/>`;
      acc += v;
    }
    if (i % every === 0) bars += `<text class="ax" x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(b.label)}</text>`;
    bars += `<rect class="bar-hit" data-i="${i}" x="${padL + i * bw}" y="${padT}" width="${bw}" height="${ih}" tabindex="0" aria-label="${esc(b.label)}: ${spec.metric === 'rev' ? money0(tot(b)) : num(tot(b)) + ' sipariş'}"/>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(spec.aria)}">${g}${bars}</svg><div class="ctip" hidden></div>`;
  const tip = $('.ctip', el);
  const show = r => {
    const b = buckets[Number(r.dataset.i)];
    tip.innerHTML = `<b>${b.a === startOfDay(b.b) ? fDate(b.a) : fDateS(b.a) + ' – ' + fDate(b.b)}</b>` +
      series.map(c => `<div><span class="ch ch--${c}">${CH[c].short}</span><span>${spec.metric === 'rev' ? money0(b.v[c]) : num(b.v[c])}</span></div>`).join('') +
      `<div style="border-top:1px solid var(--line);margin-top:4px;padding-top:4px"><strong>Toplam</strong><strong>${spec.metric === 'rev' ? money0(tot(b)) : num(tot(b))}</strong></div>`;
    tip.hidden = false;
    const rx = Number(r.getAttribute('x')) + bw / 2;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(W - tw, rx - tw / 2)) + 'px';
    tip.style.top = Math.max(0, y(tot(b)) - tip.offsetHeight - 8) + 'px';
  };
  $$('.bar-hit', el).forEach(r => {
    r.addEventListener('mouseenter', () => show(r));
    r.addEventListener('focus', () => show(r));
    r.addEventListener('click', () => show(r));
    r.addEventListener('mouseleave', () => { tip.hidden = true; });
    r.addEventListener('blur', () => { tip.hidden = true; });
  });
}
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1)))); const n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function stackChart(id, opts) {
  charts.set(id, opts);
  return `<div class="chart" id="${id}" style="min-height:${220}px"></div>`;
}
let rzT = 0;
window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { charts.forEach((_, id) => { const el = document.getElementById(id); if (el) drawStack(el); }); }, 120); });

function hbars(rows, fmt) {
  const max = Math.max(1, ...rows.map(r => r.v));
  if (!rows.length || !rows.some(r => r.v)) return '<p class="cell-sub">Bu dönemde kayıt yok.</p>';
  return `<div class="hbars">${rows.map(r => `<div><div class="hbar__top"><span>${r.html || esc(r.label)}</span><span>${fmt(r.v)}</span></div><div class="hbar__track"><div class="hbar__fill" style="width:${(r.v / max * 100).toFixed(1)}%;--c:${r.c || 'var(--ink)'}"></div></div></div>`).join('')}</div>`;
}

/* ================= Sipariş işlemleri ================= */
function logOrder(o, t) { o.log.push({ at: Date.now(), t }); }
function prepareOrders(ids, carrier, desi) {
  let n = 0;
  for (const id of ids) {
    const o = O(id);
    if (!o || o.status !== 'new') continue;
    const car = CARRIERS.includes(carrier) ? carrier : (CH[o.ch].carrier || CARRIERS[0]);
    o.cargo = { carrier: car, no: tracking(car), desi: desi || Math.max(1, Math.ceil(o.items.reduce((s, i) => s + i.qty, 0) / 4)), labelAt: Date.now() };
    o.status = 'prep';
    logOrder(o, `Kargo etiketi oluşturuldu (${car})`);
    n++;
  }
  save();
  return n;
}
function shipOrders(ids) {
  let n = 0;
  for (const id of ids) {
    const o = O(id);
    if (!o || o.status !== 'prep') continue;
    o.status = 'ship'; o.cargo.shipAt = Date.now(); logOrder(o, 'Kargoya verildi'); n++;
  }
  save();
  return n;
}
function deliverOrder(id) {
  const o = O(id);
  if (!o || o.status !== 'ship') return false;
  o.status = 'done'; o.cargo.doneAt = Date.now(); logOrder(o, 'Teslim edildi');
  if (o.ch !== 'web' && !o.cari) postToCari(o, true);
  save();
  return true;
}
function cancelOrder(id) {
  const o = O(id);
  if (!o || !canCancel(o)) return false;
  o.status = 'cancel'; logOrder(o, 'Sipariş iptal edildi, ürünler stoğa geri alındı');
  for (const it of o.items) {
    const p = P(it.pid); if (!p) continue;
    setStock(p, p.stock + it.qty);
    db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: p.id, type: 'giris', qty: it.qty, at: Date.now(), note: `İptal: sipariş ${o.no}` });
  }
  if (o.cari) {
    db.moves.unshift({ id: 'm' + db.seq.m++, cariId: o.cari, type: 'iade', amount: o.total, at: Date.now(), desc: `İptal: ${o.no}`, doc: o.no });
  }
  save();
  return true;
}
function createCariForCustomer(c) {
  let k = cariOfCustomer(c.id);
  if (k) return k;
  k = { id: 'k' + db.seq.k, code: 'C-' + db.seq.k++, kind: c.kind === 'kurumsal' ? 'kurumsal' : 'bireysel', title: c.name, customerId: c.id, channel: null, taxOffice: c.kind === 'kurumsal' ? c.city + ' VD' : '', taxNo: c.taxNo || '', phone: c.phone, city: c.city, createdAt: Date.now() };
  db.caris.push(k);
  save();
  return k;
}
function postToCari(o, silent) {
  if (o.cari || o.status === 'cancel') return null;
  let k;
  if (o.ch === 'web') k = createCariForCustomer(C(o.custId));
  else k = db.caris.find(x => x.kind === 'pazaryeri' && x.channel === o.ch);
  if (!k) return null;
  db.moves.unshift({ id: 'm' + db.seq.m++, cariId: k.id, type: 'satis', amount: o.total, at: Date.now(), desc: `${CH[o.ch].name} siparişi ${o.no}`, doc: o.no });
  o.cari = k.id;
  logOrder(o, `Cari hesaba işlendi (${k.code})`);
  save();
  if (!silent) toast(`${o.no} ${k.code} cari hesabına işlendi`);
  return k;
}

function syncChannel(ch) {
  if (ch === 'web') { const w = importSiteOrders(); db.intg.web.lastSync = Date.now(); db.syncs.unshift({ ch: 'web', at: Date.now(), n: w, ok: true }); db.syncs = db.syncs.slice(0, 30); save(); return w; }
  const n = Math.random() < .25 ? 0 : 1 + Math.floor(Math.random() * 3);
  const now = Date.now();
  const made = [];
  for (let i = 0; i < n; i++) {
    let cust = Math.random() < .5 ? pick(db.customers.filter(c => c.source === ch && c.kind === 'bireysel')) : null;
    if (!cust) {
      const city = wpick(CITIES), fn = pick(FIRST), ln = pick(LAST);
      cust = { id: 'c' + db.seq.c++, kind: 'bireysel', name: `${fn} ${ln}`, contact: `${fn} ${ln}`, phone: phone(), email: `${slug(fn)}.${slug(ln)}${rint(1, 99)}@example.com`, city, address: address(city), source: ch, taxNo: '', createdAt: now, notes: [] };
      db.customers.push(cust);
    }
    const avail = db.products.filter(p => p.stock > 0);
    const items = [];
    const used = new Set();
    const lines = rint(1, 3);
    for (let j = 0; j < lines && avail.length; j++) {
      const p = pick(avail); if (used.has(p.id)) continue; used.add(p.id);
      const qty = Math.min(p.stock, Math.random() < .8 ? 1 : 2);
      items.push({ pid: p.id, qty, price: p.price });
      setStock(p, p.stock - qty);
    }
    if (!items.length) continue;
    const o = makeOrder(db, { ch, cust, items, at: now - i * 45000 });
    for (const it of items) db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: it.pid, type: 'cikis', qty: it.qty, at: now, note: `Sipariş ${o.no} (${CH[ch].name})` });
    made.push(o);
  }
  db.orders.sort((a, b) => b.at - a.at);
  db.intg[ch].lastSync = now;
  db.syncs.unshift({ ch, at: now, n: made.length, ok: true });
  db.syncs = db.syncs.slice(0, 30);
  save();
  return made.length;
}

/* ================= Gezinme ================= */
const NAV = [
  ['Genel', [['', 'Genel bakış', 'home']]],
  ['Satış', [['siparisler', 'Siparişler', 'orders', () => db.orders.filter(o => o.status === 'new').length], ['siparis-ekle', 'Satış ekle', 'plus'], ['kargo', 'Kargo', 'truck', () => db.orders.filter(o => o.status === 'prep').length], ['musteriler', 'Müşteriler', 'users'], ['cari', 'Cari hesaplar', 'ledger']]],
  ['Ürün', [['stok', 'Stok', 'box', () => db.products.filter(p => stockState(p) !== 'ok').length], ['urun-ekle', 'Ürün ekle', 'plus']]],
  ['Analiz', [['raporlar', 'Raporlar', 'chart']]],
  ['Sistem', [['entegrasyonlar', 'Pazar yerleri', 'plug'], ['ayarlar', 'Ayarlar', 'gear']]]
];
function renderNav(active) {
  $('#nav').innerHTML = NAV.map(([g, items]) => `<div class="nav__group">${g}</div>` + items.map(([path, label, icon, badge]) => {
    const n = badge ? badge() : 0;
    const cur = active === path;
    return `<a class="nav__item" href="#/${path}" data-tip="${esc(label)}"${cur ? ' aria-current="page"' : ''}>${ico(icon)}<span class="nav__label">${label}</span>${n ? `<span class="nav__badge" aria-label="${n} bekleyen">${n > 99 ? '99+' : n}</span>` : ''}</a>`;
  }).join('')).join('');
}
const root = document.documentElement;
const isMobile = () => matchMedia('(max-width: 960px)').matches;
function setNavOpen(on) {
  root.classList.toggle('nav-open', on);
  $('#scrim').hidden = !on;
  $('#nav-open').setAttribute('aria-expanded', String(on));
  document.body.style.overflow = on ? 'hidden' : '';
  if (on) $('#nav .nav__item[aria-current]') ? $('#nav .nav__item[aria-current]').focus({ preventScroll: true }) : $('#nav-close').focus();
}
function setCollapsed(on) {
  root.classList.toggle('nav-collapsed', on);
  try { localStorage.setItem('kp_nav', on ? 'collapsed' : 'open'); } catch (e) { /* yok say */ }
  const b = $('#nav-collapse');
  b.setAttribute('aria-expanded', String(!on));
  $('.nav__label', b).textContent = on ? 'Menüyü genişlet' : 'Menüyü daralt';
  b.dataset.tip = on ? 'Menüyü genişlet' : 'Menüyü daralt';
  setTimeout(() => charts.forEach((_, id) => { const el = document.getElementById(id); if (el) drawStack(el); }), 300);
}
$('#nav-open').addEventListener('click', () => setNavOpen(true));
$('#nav-close').addEventListener('click', () => { setNavOpen(false); $('#nav-open').focus(); });
$('#scrim').addEventListener('click', () => setNavOpen(false));
$('#nav-collapse').addEventListener('click', () => setCollapsed(!root.classList.contains('nav-collapsed')));
$('#nav').addEventListener('click', e => { if (e.target.closest('.nav__item') && isMobile()) setNavOpen(false); });

/* Daraltılmış menüde ipucu */
let tipEl = null;
function showTip(a) {
  if (!root.classList.contains('nav-collapsed') || isMobile()) return;
  hideTip();
  tipEl = document.createElement('div');
  tipEl.className = 'tip';
  tipEl.textContent = a.dataset.tip;
  document.body.appendChild(tipEl);
  const r = a.getBoundingClientRect();
  tipEl.style.left = (r.right + 10) + 'px';
  tipEl.style.top = (r.top + r.height / 2) + 'px';
}
function hideTip() { if (tipEl) { tipEl.remove(); tipEl = null; } }
$('#sidebar').addEventListener('mouseover', e => { const a = e.target.closest('[data-tip]'); if (a) showTip(a); });
$('#sidebar').addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hideTip(); });
$('#sidebar').addEventListener('focusin', e => { const a = e.target.closest('[data-tip]'); if (a) showTip(a); });
$('#sidebar').addEventListener('focusout', hideTip);
$('#nav').addEventListener('scroll', hideTip, { passive: true });

/* Tema */
function themePref() { try { return localStorage.getItem('kp_theme') || 'system'; } catch (e) { return 'system'; } }
function applyTheme() {
  const pref = themePref();
  const host = root.getAttribute('data-theme');
  const dark = pref === 'dark' || (pref === 'system' && (host ? host === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches));
  root.classList.toggle('dark', dark);
  $('#theme-btn').setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
  $('#theme-btn').title = dark ? 'Açık tema' : 'Koyu tema';
  charts.forEach((_, id) => { const el = document.getElementById(id); if (el) drawStack(el); });
}
function setTheme(p) { try { localStorage.setItem('kp_theme', p); } catch (e) { /* yok say */ } applyTheme(); }
$('#theme-btn').addEventListener('click', () => setTheme(root.classList.contains('dark') ? 'light' : 'dark'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

/* Genel arama */
(function () {
  const form = $('#gsearch'), input = $('#gq'), box = $('#gresults');
  let items = [], idx = -1;
  const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); idx = -1; };
  const run = () => {
    const q = norm(input.value);
    if (q.length < 2) { close(); return; }
    const os = db.orders.filter(o => norm(o.no).includes(q) || norm((C(o.custId) || {}).name).includes(q)).slice(0, 5);
    const cs = db.customers.filter(c => norm(c.name + ' ' + c.email + ' ' + c.phone).includes(q)).slice(0, 4);
    const ps = db.products.filter(p => norm(p.name + ' ' + p.sku).includes(q)).slice(0, 4);
    const ks = db.caris.filter(k => norm(k.title + ' ' + k.code).includes(q)).slice(0, 3);
    let h = '';
    if (os.length) h += '<div class="gresults__h">Siparişler</div>' + os.map(o => `<a href="#/siparis/${o.id}">${chTag(o.ch)}<span>${esc(o.no)} · ${esc(C(o.custId).name)}</span><small>${money0(o.total)}</small></a>`).join('');
    if (cs.length) h += '<div class="gresults__h">Müşteriler</div>' + cs.map(c => `<a href="#/musteri/${c.id}"><span>${esc(c.name)}</span><small>${esc(c.city)}</small></a>`).join('');
    if (ps.length) h += '<div class="gresults__h">Ürünler</div>' + ps.map(p => `<a href="#/urun/${p.id}"><span>${esc(p.name)}</span><small>${num(p.stock)} adet</small></a>`).join('');
    if (ks.length) h += '<div class="gresults__h">Cari hesaplar</div>' + ks.map(k => `<a href="${cariHref(k)}"><span>${esc(k.code)} · ${esc(k.title)}</span><small>${money0(balance(k.id))}</small></a>`).join('');
    box.innerHTML = h || `<div class="gresults__empty">“${esc(input.value)}” için sonuç yok. Sipariş numarası, müşteri adı veya ürün adı deneyin.</div>`;
    items = $$('a', box); idx = -1;
    box.hidden = false; input.setAttribute('aria-expanded', 'true');
  };
  input.addEventListener('input', run);
  input.addEventListener('focus', () => { if (input.value) run(); });
  input.addEventListener('keydown', e => {
    if (box.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('is-active', i === idx));
      items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Escape') close();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const a = items[idx >= 0 ? idx : 0];
    if (a) { location.hash = a.getAttribute('href'); input.value = ''; close(); input.blur(); }
  });
  box.addEventListener('click', e => { if (e.target.closest('a')) { input.value = ''; close(); } });
  document.addEventListener('click', e => { if (!form.contains(e.target)) close(); });
})();

/* ================= Sayfalar ================= */
const main = $('#main');
let pageCleanup = null;
const F = {
  orders: { ch: 'all', st: 'all', q: '', per: 'all', sort: 'new', page: 1, sel: new Set() },
  cargo: { st: 'new', q: '', page: 1 },
  stock: { q: '', cat: 'all', st: 'all', sort: 'name', page: 1 },
  cust: { q: '', kind: 'all', src: 'all', sort: 'spent', page: 1 },
  cari: { q: '', kind: 'all', bal: 'all', page: 1 },
  rep: { chs: [...CH_KEYS], gran: null }
};

/* Geri dön: panel içinde gelinen sayfaya döner; doğrudan açılmışsa üst sayfaya gider */
let CUR_PATH = '';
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
const backBtn = href => `<button type="button" class="crumb" data-back="${href}">${ico('back')}Geri dön</button>`;
function ph(title, sub, actions = '', crumb = '') {
  let bar = '';
  if (CUR_PATH !== '') {
    const parent = crumb || { href: '#/', t: 'Genel bakış' };
    const sep = '<span aria-hidden="true">/</span>';
    bar = `<div class="crumbs">${backBtn(parent.href)}<nav class="crumbs__path" aria-label="Sayfa yolu"><a href="#/">Genel bakış</a>${parent.href !== '#/' ? sep + `<a href="${parent.href}">${esc(parent.t)}</a>` : ''}${sep}<span aria-current="page">${title}</span></nav></div>`;
  }
  return `<div class="ph"><div class="ph__t">${bar}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="ph__actions">${actions}</div>` : ''}</div>`;
}
const crumb = (href, t) => ({ href, t });
main.addEventListener('click', e => { const b = e.target.closest('[data-back]'); if (b) goBack(b.dataset.back); });
const kpi = (label, icon, val, sub) => `<div class="card kpi"><span class="kpi__l">${ico(icon)}${label}</span><span class="kpi__val">${val}</span>${sub ? `<span class="kpi__d">${sub}</span>` : ''}</div>`;

/* ---------- Genel bakış ---------- */
function pageDashboard() {
  const s = stats(RANGE.from, rangeEnd());
  const [pa, pb] = prevRange();
  const p = stats(pa, pb);
  const newN = db.orders.filter(o => o.status === 'new').length;
  const prepN = db.orders.filter(o => o.status === 'prep').length;
  const low = db.products.filter(x => stockState(x) !== 'ok').sort((a, b) => a.stock - b.stock);
  const recv = db.caris.map(k => balance(k.id)).filter(b => b > 0);
  const h = new Date().getHours();
  const hello = h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
  const chRows = CH_KEYS.map(c => ({ html: chTag(c), v: s.sales.filter(o => o.ch === c).reduce((a, o) => a + o.total, 0), c: `var(--ch-${c})` }));
  const prodMap = new Map();
  s.sales.forEach(o => o.items.forEach(i => { const r = prodMap.get(i.pid) || { q: 0, v: 0 }; r.q += i.qty; r.v += i.qty * i.price; prodMap.set(i.pid, r); }));
  const top = [...prodMap.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 5);
  const gran = autoGran();
  return {
    html: ph(`${hello}`, `${rangeLabel()} dönemine ait özet. Siparişler web sitesi, Trendyol, Hepsiburada ve Amazon’dan birlikte gelir.`, rangePicker()) +
      `<div class="card"><div class="todo">
        <a href="#/siparisler?durum=new"><strong>${num(newN)}</strong><span>Onay bekleyen sipariş</span></a>
        <a href="#/kargo"><strong>${num(prepN)}</strong><span>Kargoya verilecek paket</span></a>
        <a href="#/stok?durum=low"><strong>${num(low.length)}</strong><span>Kritik veya tükenen ürün</span></a>
        <a href="#/cari?bakiye=borclu"><strong>${money0(recv.reduce((a, b) => a + b, 0))}</strong><span>${num(recv.length)} müşteriden tahsil edilecek</span></a>
      </div></div>
      <div class="grid g-kpi mt">
        ${kpi('Ciro', 'money', money0(s.revenue), delta(s.revenue, p.revenue) + ' önceki döneme göre')}
        ${kpi('Sipariş', 'orders', num(s.orders), delta(s.orders, p.orders) + ' önceki döneme göre')}
        ${kpi('Kargo gönderisi', 'truck', num(s.shipped.length), delta(s.shipped.length, p.shipped.length) + ' önceki döneme göre')}
        ${kpi('Ortalama sepet', 'box', money0(s.avg), delta(s.avg, p.avg) + ' önceki döneme göre')}
      </div>
      <div class="grid g-2 mt">
        <section class="card"><div class="card__h"><h2>Kanallara göre ciro</h2><small>${GRAN_T[gran]} · iptal ve iadeler hariç</small></div>
          <div class="card__b">${stackChart('ch-dash', { buckets: chartData(gran, CH_KEYS), series: CH_KEYS, metric: 'rev', aria: 'Kanallara göre ciro grafiği' })}
          <div class="legend">${CH_KEYS.map(c => `<span class="ch ch--${c}" style="font-weight:600;font-size:12px;color:var(--muted)">${CH[c].name}</span>`).join('')}</div></div></section>
        <section class="card"><div class="card__h"><h2>Kanal payı</h2><small>${num(s.sales.length)} satış</small></div>
          <div class="card__b"><div class="stack" aria-hidden="true">${chRows.map(r => `<span style="flex:${r.v || 0};--c:${r.c}"></span>`).join('')}</div>
          ${hbars(chRows, v => money0(v) + (s.revenue ? ` · ${pct(v / s.revenue)}` : ''))}</div></section>
      </div>
      <div class="grid g-3 mt">
        <section class="card"><div class="card__h"><h2>Son siparişler</h2><a class="link" href="#/siparisler">Tümünü gör</a></div>
          <div class="card__b--flush"><div class="list">${db.orders.slice(0, 6).map(o => `<a class="list__row" href="#/siparis/${o.id}"><div class="grow"><div class="cell-main">${esc(C(o.custId).name)}</div><div class="cell-sub">${chTag(o.ch)} · ${fDT(o.at)}</div></div><div class="list__end"><div class="cell-main num">${money0(o.total)}</div>${stTag(o.status)}</div></a>`).join('')}</div></div></section>
        <section class="card"><div class="card__h"><h2>Stoğu azalanlar</h2><a class="link" href="#/stok?durum=low">Stoğa git</a></div>
          <div class="card__b--flush"><div class="list">${low.slice(0, 6).map(x => `<a class="list__row" href="#/urun/${x.id}"><img src="${esc(imgSrc(x))}" alt="" width="40" height="40" loading="lazy"><div class="grow"><div class="cell-main">${esc(x.name)}</div><div class="cell-sub">${esc(x.sku)} · en az ${x.min}</div></div><div class="list__end"><div class="cell-main num">${num(x.stock)} adet</div>${stockTag(x)}</div></a>`).join('') || '<p class="card__b cell-sub">Tüm ürünlerde stok yeterli.</p>'}</div></div></section>
        <section class="card"><div class="card__h"><h2>En çok satanlar</h2><small>${rangeLabel()}</small></div>
          <div class="card__b--flush"><div class="list">${top.map(([pid, r]) => { const x = P(pid); return `<a class="list__row" href="#/urun/${pid}"><img src="${esc(imgSrc(x))}" alt="" width="40" height="40" loading="lazy"><div class="grow"><div class="cell-main">${esc(x.name)}</div><div class="cell-sub">${num(r.q)} adet satıldı</div></div><div class="list__end cell-main num">${money0(r.v)}</div></a>`; }).join('') || '<p class="card__b cell-sub">Bu dönemde satış yok.</p>'}</div></div></section>
      </div>`,
    mount() { mountRange(main, 'rp', render); }
  };
}

/* ---------- Siparişler ---------- */
function orderFilter(f) {
  const q = norm(f.q);
  const now = Date.now();
  const perFrom = { all: 0, today: startOfDay(now), 7: startOfDay(now) - 6 * DAY, 30: startOfDay(now) - 29 * DAY, 90: startOfDay(now) - 89 * DAY }[f.per];
  return db.orders.filter(o => (f.ch === 'all' || o.ch === f.ch) && o.at >= perFrom &&
    (!q || norm(o.no + ' ' + C(o.custId).name + ' ' + C(o.custId).city + ' ' + (o.cargo ? o.cargo.no : '')).includes(q)));
}
function pageOrders(query) {
  const f = F.orders;
  if (query.durum && ST[query.durum]) { f.st = query.durum; f.page = 1; }
  if (query.kanal && CH[query.kanal]) { f.ch = query.kanal; f.page = 1; }
  return {
    html: ph('Siparişler', 'Web sitesi, pazar yerleri, WhatsApp ve dükkan siparişleri tek listede. Manuel satışı “Satış ekle” ile girin.',
      `<a class="btn" href="#/siparis-ekle">${ico('plus')}Satış ekle</a><button class="btn btn--ghost" id="sync-all">${ico('sync')}Yeni siparişleri çek</button>`) +
      `<div class="chips" id="f-ch" role="group" aria-label="Kanal"></div>
      <div class="bar mt">
        <div class="grow search-in">${ico('search')}<label class="sr-only" for="f-q">Siparişlerde ara</label><input class="input" id="f-q" type="search" placeholder="Sipariş no, müşteri, şehir veya takip no" value="${esc(f.q)}"></div>
        <label class="sr-only" for="f-st">Durum</label>
        <select class="select" id="f-st"></select>
        <label class="sr-only" for="f-per">Dönem</label>
        <select class="select" id="f-per">${[['all', 'Tüm zamanlar'], ['today', 'Bugün'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün'], ['90', 'Son 90 gün']].map(([k, t]) => `<option value="${k}"${f.per === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <label class="sr-only" for="f-sort">Sıralama</label>
        <select class="select" id="f-sort">${[['new', 'En yeni'], ['old', 'En eski'], ['high', 'Tutar: yüksekten'], ['low', 'Tutar: düşükten']].map(([k, t]) => `<option value="${k}"${f.sort === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      </div>
      <div id="selbar"></div>
      <section class="card" id="tbl" aria-live="polite"></section>`,
    mount() {
      const draw = () => {
        const base = orderFilter(f);
        const chCount = c => db.orders.filter(o => c === 'all' || o.ch === c).length;
        $('#f-ch').innerHTML = [['all', 'Tüm kanallar'], ...CH_KEYS.map(c => [c, CH[c].name])].map(([k, t]) => `<button class="chip" data-ch="${k}" aria-pressed="${f.ch === k}">${k === 'all' ? '' : `<span class="ch ch--${k}" aria-hidden="true"></span>`}${t} <b>${num(chCount(k))}</b></button>`).join('');
        $('#f-st').innerHTML = [['all', 'Tüm durumlar'], ...Object.keys(ST).map(k => [k, ST[k].t])].map(([k, t]) => `<option value="${k}"${f.st === k ? ' selected' : ''}>${t}${k === 'all' ? '' : ` (${num(base.filter(o => o.status === k).length)})`}</option>`).join('');
        let list = base.filter(o => f.st === 'all' || o.status === f.st);
        list.sort({ new: (a, b) => b.at - a.at, old: (a, b) => a.at - b.at, high: (a, b) => b.total - a.total, low: (a, b) => a.total - b.total }[f.sort]);
        const size = 20, pages = Math.max(1, Math.ceil(list.length / size));
        if (f.page > pages) f.page = pages;
        const rows = list.slice((f.page - 1) * size, f.page * size);
        [...f.sel].forEach(id => { if (!O(id)) f.sel.delete(id); });
        const allSel = rows.length && rows.every(o => f.sel.has(o.id));
        $('#tbl').innerHTML = rows.length ? `<label class="mob-selall"><input type="checkbox" class="check" id="sel-all-m" ${allSel ? 'checked' : ''}><span>Bu sayfadaki ${num(rows.length)} siparişi seç</span></label><div class="tbl-wrap"><table class="tbl tbl--cards">
          <thead><tr><th class="w-check"><input type="checkbox" class="check" id="sel-all" aria-label="Bu sayfadaki siparişlerin tümünü seç" ${allSel ? 'checked' : ''}></th><th>Sipariş</th><th>Kanal</th><th>Müşteri</th><th class="r">Tutar</th><th>Durum</th><th>Kargo</th></tr></thead>
          <tbody>${rows.map(o => { const c = C(o.custId); return `<tr data-href="#/siparis/${o.id}" class="${f.sel.has(o.id) ? 'is-sel' : ''}">
            <td class="w-check"><input type="checkbox" class="check" data-sel="${o.id}" aria-label="${esc(o.no)} siparişini seç" ${f.sel.has(o.id) ? 'checked' : ''}></td>
            <td><a class="cell-main" href="#/siparis/${o.id}" style="text-decoration:none">${esc(o.no)}</a><div class="cell-sub">${fDT(o.at)}</div></td>
            <td class="c-hide">${chTag(o.ch)}</td>
            <td class="c-full"><div class="cell-main">${esc(c.name)}</div><div class="cell-sub">${chTag(o.ch)} · ${esc(c.city)} · ${num(o.items.reduce((s, i) => s + i.qty, 0))} ürün</div></td>
            <td class="r" data-l="Tutar"><span class="cell-main num">${money(o.total)}</span></td>
            <td data-l="Durum">${stTag(o.status)}</td>
            <td data-l="Kargo">${o.cargo ? `<div class="cell-main">${esc(o.cargo.carrier)}</div><div class="cell-sub num">${esc(o.cargo.no)}</div>` : '<span class="cell-sub">Henüz yok</span>'}</td>
          </tr>`; }).join('')}</tbody></table></div>${pager(list.length, f.page, size)}`
          : emptyBox('Sipariş bulunamadı', 'Filtreleri değiştirin veya aramayı temizleyin.', '<button class="btn btn--ghost btn--sm" id="clear-f">Filtreleri temizle</button>');
        drawSel();
      };
      const drawSel = () => {
        const sel = [...f.sel].map(O).filter(Boolean);
        const nNew = sel.filter(o => o.status === 'new').length, nPrep = sel.filter(o => o.status === 'prep').length;
        $('#selbar').innerHTML = sel.length ? `<div class="selbar"><strong>${num(sel.length)} sipariş seçildi</strong>
          <button class="btn btn--sm" id="b-prep" ${nNew ? '' : 'disabled'}>${ico('label')}Kargoya hazırla (${nNew})</button>
          <button class="btn btn--sm" id="b-ship" ${nPrep ? '' : 'disabled'}>${ico('truck')}Kargoya verildi (${nPrep})</button>
          <button class="btn btn--ghost btn--sm" id="b-clear">Seçimi kaldır</button></div>` : '';
      };
      draw();
      main.addEventListener('click', onClick);
      main.addEventListener('change', onChange);
      let qT = 0;
      $('#f-q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; f.page = 1; draw(); }, 160); });
      $('#sync-all').addEventListener('click', e => {
        const b = e.currentTarget; setBusy(b, true);
        setTimeout(() => {
          const n = ['web', 'ty', 'hb', 'amz'].reduce((s, c) => s + syncChannel(c), 0);
          setBusy(b, false);
          toast(n ? `${n} yeni pazar yeri siparişi alındı` : 'Yeni sipariş yok, tüm kanallar güncel');
          f.page = 1; draw(); renderNav('siparisler');
        }, 1100);
      });
      function onClick(e) {
        const t = e.target;
        const chip = t.closest('[data-ch]');
        if (chip) { f.ch = chip.dataset.ch; f.page = 1; draw(); return; }
        const pg = t.closest('[data-page]');
        if (pg && !pg.disabled) { f.page = Number(pg.dataset.page); draw(); $('#tbl').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        if (t.closest('#clear-f')) { Object.assign(f, { ch: 'all', st: 'all', q: '', per: 'all', page: 1 }); $('#f-q').value = ''; $('#f-per').value = 'all'; draw(); return; }
        if (t.closest('#b-clear')) { f.sel.clear(); draw(); return; }
        if (t.closest('#b-prep')) { prepDialog([...f.sel].filter(id => O(id).status === 'new'), () => { f.sel.clear(); draw(); renderNav('siparisler'); }); return; }
        if (t.closest('#b-ship')) { const n = shipOrders([...f.sel]); toast(`${n} sipariş kargoya verildi`); f.sel.clear(); draw(); renderNav('siparisler'); return; }
        const tr = t.closest('tr[data-href]');
        if (tr && !t.closest('input, a, button, label')) location.hash = tr.dataset.href;
      }
      function onChange(e) {
        const t = e.target;
        if (t.id === 'f-st') { f.st = t.value; f.page = 1; draw(); }
        else if (t.id === 'f-per') { f.per = t.value; f.page = 1; draw(); }
        else if (t.id === 'f-sort') { f.sort = t.value; draw(); }
        else if (t.id === 'sel-all' || t.id === 'sel-all-m') { $$('[data-sel]').forEach(c => { t.checked ? f.sel.add(c.dataset.sel) : f.sel.delete(c.dataset.sel); }); draw(); }
        else if (t.dataset.sel) { t.checked ? f.sel.add(t.dataset.sel) : f.sel.delete(t.dataset.sel); t.closest('tr').classList.toggle('is-sel', t.checked); drawSel(); const every = $$('[data-sel]').every(c => c.checked); ['#sel-all', '#sel-all-m'].forEach(x => { const el = $(x); if (el) el.checked = every; }); }
      }
      return () => { main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); };
    }
  };
}

function prepDialog(ids, after) {
  if (!ids.length) return;
  const orders = ids.map(O);
  const saved = store.get('kp_carrier', '');
  const def = orders.length === 1 && CARRIERS.includes(CH[orders[0].ch].carrier) ? CH[orders[0].ch].carrier : (CARRIERS.includes(saved) ? saved : CARRIERS[0]);
  openModal(ids.length > 1 ? `${ids.length} siparişi kargoya hazırla` : `${orders[0].no} kargoya hazırla`,
    `<form class="form" id="prep-form" novalidate>
      <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Kargo firması</legend>
        <div class="radios">${CARRIERS.map(c => `<label class="radio"><input type="radio" name="car" value="${c}" ${c === def ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div></fieldset>
      ${ids.length === 1 ? `<div class="field"><label for="desi">Desi</label><input class="input" id="desi" type="number" inputmode="numeric" min="1" max="50" value="${Math.max(1, Math.ceil(orders[0].items.reduce((s, i) => s + i.qty, 0) / 4))}"><span class="err" id="desi-err" hidden></span></div>` : ''}
      <div class="form__actions"><button type="button" class="btn btn--ghost" data-close>Vazgeç</button><button type="submit" class="btn">${ico('label')}Etiketi oluştur</button></div>
    </form>`, body => {
      $('#prep-form', body).addEventListener('submit', e => {
        e.preventDefault();
        const car = (body.querySelector('input[name=car]:checked') || {}).value;
        let desi = null;
        const d = $('#desi', body);
        if (d) {
          desi = Number(d.value);
          if (!Number.isFinite(desi) || desi < 1 || desi > 50) { const er = $('#desi-err', body); er.hidden = false; er.textContent = 'Desi 1 ile 50 arasında olmalı.'; d.setAttribute('aria-invalid', 'true'); d.focus(); return; }
        }
        if (car) store.set('kp_carrier', car);
        const n = prepareOrders(ids, car, desi);
        closeModal();
        toast(n === 1 ? 'Kargo etiketi oluşturuldu' : `${n} sipariş için kargo etiketi oluşturuldu`);
        after && after();
      });
    });
}

function labelHtml(o) {
  const c = C(o.custId);
  let bars = '';
  const seed = o.cargo.no.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7);
  const r = rngFrom(seed);
  for (let i = 0; i < 64; i++) bars += `<i style="width:${1 + Math.floor(r() * 3)}px;margin-right:${1 + Math.floor(r() * 2)}px"></i>`;
  return `<div class="label">
    <div class="label__row"><strong>${esc(o.cargo.carrier)}</strong><span>${fDate(o.cargo.labelAt)} · ${o.cargo.desi} desi</span></div>
    <div class="label__row"><span><b>Gönderen</b><br>Kinetics Türkiye<br>İstanbul</span><span style="text-align:right"><b>Alıcı</b><br>${esc(c.name)}<br>${esc(c.city)}</span></div>
    <div class="barcode" aria-hidden="true">${bars}</div>
    <div class="label__no">${esc(o.cargo.no)}</div>
    <div class="label__row"><span>Sipariş ${esc(o.no)}</span><span>${esc(CH[o.ch].name)}</span></div>
  </div>`;
}

function pageOrder(id) {
  const o = O(id);
  if (!o) return notFound('Sipariş bulunamadı', '#/siparisler', 'Siparişlere dön');
  const c = C(o.custId);
  const k = o.cari ? K(o.cari) : null;
  const ck = o.ch === 'web' ? cariOfCustomer(c.id) : db.caris.find(x => x.kind === 'pazaryeri' && x.channel === o.ch);
  const stepIdx = { new: 0, prep: 1, ship: 2, done: 3, return: 3, cancel: -1 }[o.status];
  const acts = [];
  if (o.status === 'new') acts.push(`<button class="btn" id="a-prep">${ico('label')}Kargoya hazırla</button>`);
  if (o.status === 'prep') acts.push(`<button class="btn" id="a-ship">${ico('truck')}Kargoya verildi</button>`);
  if (o.status === 'ship') acts.push(`<button class="btn" id="a-done">${ico('check')}Teslim edildi</button>`);
  if (o.cargo && o.status !== 'cancel') acts.push(`<button class="btn btn--ghost" id="a-label">Kargo etiketi</button>`);
  if (o.status !== 'cancel') {
    if (k) acts.push(`<a class="btn btn--ghost" href="${cariHref(k)}">${ico('ledger')}Cari hesap</a>`);
    else if (c.id !== 'c-walkin') acts.push(`<button class="btn btn--ghost" id="a-cari">${ico('ledger')}${ck ? 'Cari hesaba işle' : 'Cari hesap oluştur ve işle'}</button>`);
  }
  if (canCancel(o)) acts.push(`<button class="btn btn--danger" id="a-cancel">Siparişi iptal et</button>`);
  const fee = CH[o.ch].fee ? o.total * CH[o.ch].fee : 0;
  const rem = o.manual ? round2(o.total - (o.paid || 0)) : 0;
  return {
    html: ph(`Sipariş ${esc(o.no)}`, `${fDT(o.at)} · ${CH[o.ch].name}`, acts.join(''), crumb('#/siparisler', 'Siparişler')) +
      `<div class="card card__b">${o.status === 'cancel' ? `<div class="note" style="color:var(--bad);background:var(--bad-bg)">${ico('alert')}<span>Bu sipariş iptal edildi. Ürünler stoğa geri alındı.</span></div>` :
        `<div class="steps">${['Sipariş alındı', 'Hazırlanıyor', 'Kargoda', o.status === 'return' ? 'İade edildi' : 'Teslim edildi'].map((t, i) => `<div class="step ${i <= stepIdx ? 'is-done' : ''}"><span>${t}</span></div>`).join('')}</div>`}</div>
      <div class="grid g-2 mt">
        <div class="grid">
          <section class="card"><div class="card__h"><h2>Ürünler</h2>${stTag(o.status)}</div>
            <div class="card__b--flush"><div class="items">${o.items.map(i => { const p = P(i.pid); return `<div class="item"><img src="${esc(imgSrc(p))}" alt="" width="48" height="48" loading="lazy"><div style="min-width:0"><a class="cell-main" style="text-decoration:none" href="#/urun/${p.id}">${esc(p.name)}</a><div class="cell-sub">${esc(p.sku)} · ${i.qty} × ${money(i.price)}</div></div><div class="cell-main num">${money(i.qty * i.price)}</div></div>`; }).join('')}</div>
            <div class="totals"><div><span>Ara toplam</span><span class="num">${money(o.subtotal)}</span></div>${o.discount ? `<div><span>İndirim</span><span class="num">−${money(o.discount)}</span></div>` : ''}<div><span>Kargo</span><span class="num">${o.shipping ? money(o.shipping) : (o.manual ? '—' : 'Ücretsiz')}</span></div>
            <div class="big"><span>Toplam</span><span class="num">${money(o.total)}</span></div>
            ${fee ? `<div class="cell-sub"><span>Tahmini ${esc(CH[o.ch].name)} komisyonu (%${Math.round(CH[o.ch].fee * 100)})</span><span class="num">−${money(fee)}</span></div><div class="cell-sub"><span>Komisyon sonrası size kalan</span><span class="num">${money(o.total - fee)}</span></div>` : ''}</div></div></section>
          <section class="card"><div class="card__h"><h2>Sipariş geçmişi</h2></div><div class="card__b"><div class="timeline">${[...o.log].reverse().map(l => `<div class="tl"><div class="tl__meta">${fDT(l.at)}</div><div class="tl__txt">${esc(l.t)}</div></div>`).join('')}</div></div></section>
        </div>
        <div class="grid" style="align-content:start">
          <section class="card"><div class="card__h"><h2>Müşteri</h2><a class="link" href="#/musteri/${c.id}">Profili aç</a></div><div class="card__b">
            <dl class="dl"><dt>Ad</dt><dd>${esc(c.name)}</dd><dt>Telefon</dt><dd>${esc(c.phone)}</dd><dt>E-posta</dt><dd>${esc(c.email || '—')}</dd><dt>Teslimat adresi</dt><dd>${esc(c.address)}</dd>${o.note ? `<dt>Not</dt><dd>${esc(o.note)}</dd>` : ''}</dl></div></section>
          <section class="card"><div class="card__h"><h2>Kargo</h2></div><div class="card__b">
            ${o.cargo ? `<dl class="dl"><dt>Firma</dt><dd>${esc(o.cargo.carrier)}</dd><dt>Takip no</dt><dd class="num">${esc(o.cargo.no)}</dd><dt>Desi</dt><dd>${o.cargo.desi}</dd><dt>Etiket</dt><dd>${fDT(o.cargo.labelAt)}</dd>${o.cargo.shipAt ? `<dt>Kargoya verildi</dt><dd>${fDT(o.cargo.shipAt)}</dd>` : ''}${o.cargo.doneAt ? `<dt>Teslim</dt><dd>${fDT(o.cargo.doneAt)}</dd>` : ''}</dl>`
              : `<p class="cell-sub">${o.status === 'cancel' ? 'İptal edilen sipariş için kargo oluşturulmadı.' : (o.manual && o.status === 'done') ? 'Dükkanda elden teslim edildi, kargo yok.' : 'Kargo etiketi henüz oluşturulmadı. “Kargoya hazırla” ile etiketi oluşturun.'}</p>`}</div></section>
          <section class="card"><div class="card__h"><h2>Ödeme</h2></div><div class="card__b">
            <dl class="dl"><dt>Yöntem</dt><dd>${esc(o.pay)}</dd><dt>Kanal</dt><dd>${chTag(o.ch)}</dd>${o.ch !== 'web' ? `<dt>Mağaza</dt><dd>${esc(CH[o.ch].store)}</dd>` : ''}<dt>Cari</dt><dd>${k ? `<a class="link" href="#/cari/${k.id}">${esc(k.code)} · ${esc(k.title)}</a>` : (o.manual ? 'Kayıtsız müşteri' : 'İşlenmedi')}</dd>${o.manual ? `<dt>Ödenen</dt><dd>${money(o.paid || 0)}</dd><dt>Kalan</dt><dd>${rem > 0.004 && o.status !== 'cancel' ? `<span style="color:var(--bad)">${money(rem)}</span>` : 'Ödendi'}</dd>` : ''}</dl>${o.manual && o.status !== 'cancel' && rem > 0.004 ? `<button class="btn btn--sm" id="a-pay" style="margin-top:14px">${ico('money')}Ödeme al</button>` : ''}</div></section>
        </div>
      </div>`,
    mount() {
      const on = (sel, fn) => { const b = $(sel); if (b) b.addEventListener('click', fn); };
      on('#a-prep', () => prepDialog([o.id], () => { render(); toastLabel(); }));
      on('#a-ship', () => { shipOrders([o.id]); toast('Sipariş kargoya verildi'); render(); });
      on('#a-done', () => { deliverOrder(o.id); toast('Sipariş teslim edildi olarak işaretlendi'); render(); });
      on('#a-label', () => openModal('Kargo etiketi', labelHtml(o) + `<p class="cell-sub" style="margin-top:12px">Demo etiket. Gerçek kullanımda kargo firmasının etiketi buradan yazdırılır.</p><div class="form__actions" style="margin-top:12px"><button class="btn" data-close>Kapat</button></div>`));
      on('#a-cari', () => { postToCari(o); render(); });
      on('#a-pay', () => payDialog(o));
      on('#a-cancel', () => openModal('Siparişi iptal et', `<p>${esc(o.no)} numaralı sipariş iptal edilecek ve ${num(o.items.reduce((s, i) => s + i.qty, 0))} ürün stoğa geri alınacak.${o.ch !== 'web' && !o.manual ? ` İptal bilgisi ${CH[o.ch].name}’a da gönderilir.` : ''}</p>
        <div class="form__actions" style="margin-top:18px"><button class="btn btn--ghost" data-close>Vazgeç</button><button class="btn btn--copper" id="cf-cancel">Siparişi iptal et</button></div>`, b => {
        $('#cf-cancel', b).addEventListener('click', () => { cancelOrder(o.id); closeModal(); toast('Sipariş iptal edildi'); render(); });
      }));
      function toastLabel() { const b = $('#a-label'); if (b) b.focus(); }
    }
  };
}

/* ---------- Kargo ---------- */
function pageCargo() {
  const f = F.cargo;
  const today0 = startOfDay(Date.now());
  const cnt = s => db.orders.filter(o => o.status === s).length;
  const doneToday = db.orders.filter(o => o.cargo && o.cargo.doneAt >= today0).length;
  const shippedToday = db.orders.filter(o => o.cargo && o.cargo.shipAt >= today0).length;
  const s = stats(RANGE.from, rangeEnd());
  const carriers = {};
  s.shipped.forEach(o => { carriers[o.cargo.carrier] = (carriers[o.cargo.carrier] || 0) + 1; });
  const tabs = [['new', 'Hazırlanacak'], ['prep', 'Etiketi hazır'], ['ship', 'Yolda'], ['done', 'Teslim edildi']];
  return {
    html: ph('Kargo', 'Etiket oluşturun, paketleri kargoya verin ve teslimatları takip edin.') +
      `<div class="grid g-kpi">
        ${kpi('Hazırlanacak', 'orders', num(cnt('new')), 'Etiketi oluşturulmamış sipariş')}
        ${kpi('Kargoya verilecek', 'label', num(cnt('prep')), 'Etiketi hazır, paket bekliyor')}
        ${kpi('Yolda', 'truck', num(cnt('ship')), `Bugün ${num(shippedToday)} paket çıktı`)}
        ${kpi('Bugün teslim edilen', 'check', num(doneToday), 'Kargo firmasından gelen bilgi')}
      </div>
      <div class="grid g-2 mt">
        <div style="min-width:0">
          <div class="chips" id="c-tabs" role="group" aria-label="Kargo durumu">${tabs.map(([k, t]) => `<button class="chip" data-tab="${k}" aria-pressed="${f.st === k}">${t} <b>${num(cnt(k))}</b></button>`).join('')}</div>
          <div class="bar mt"><div class="grow search-in">${ico('search')}<label class="sr-only" for="c-q">Kargolarda ara</label><input class="input" id="c-q" type="search" placeholder="Sipariş no, müşteri veya takip no" value="${esc(f.q)}"></div><span id="c-bulk"></span></div>
          <section class="card" id="c-tbl" aria-live="polite"></section>
        </div>
        <section class="card" style="align-self:start"><div class="card__h"><h2>Kargo firmaları</h2><small>${rangeLabel()}</small></div>
          <div class="card__b">${hbars(Object.entries(carriers).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v })), v => num(v) + ' paket')}
          <p class="cell-sub" style="margin-top:14px">Dönem: Genel bakış ve Raporlar’daki tarih aralığı. ${num(s.shipped.length)} gönderi.</p></div></section>
      </div>`,
    mount() {
      const draw = () => {
        const q = norm(f.q);
        let list = db.orders.filter(o => o.status === f.st && (!q || norm(o.no + ' ' + C(o.custId).name + ' ' + (o.cargo ? o.cargo.no : '')).includes(q)));
        if (f.st === 'new' || f.st === 'prep') list.sort((a, b) => a.at - b.at);
        const size = 15, pages = Math.max(1, Math.ceil(list.length / size));
        if (f.page > pages) f.page = pages;
        const rows = list.slice((f.page - 1) * size, f.page * size);
        const act = { new: ['Etiket oluştur', 'prep'], prep: ['Kargoya ver', 'ship'], ship: ['Teslim edildi', 'done'] }[f.st];
        $('#c-bulk').innerHTML = (f.st === 'new' || f.st === 'prep') && list.length ? `<button class="btn" id="c-all">${f.st === 'new' ? `${ico('label')}Tümüne etiket oluştur (${num(list.length)})` : `${ico('truck')}Tümünü kargoya ver (${num(list.length)})`}</button>` : '';
        $('#c-tbl').innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Sipariş</th><th>Alıcı</th><th>Kargo</th><th class="r">İşlem</th></tr></thead><tbody>
          ${rows.map(o => { const c = C(o.custId); return `<tr data-href="#/siparis/${o.id}"><td><a class="cell-main" style="text-decoration:none" href="#/siparis/${o.id}">${esc(o.no)}</a><div class="cell-sub">${chTag(o.ch)} · ${fDT(o.at)}</div></td>
            <td><div class="cell-main">${esc(c.name)}</div><div class="cell-sub">${esc(c.city)}</div></td>
            <td data-l="Kargo" class="c-full">${o.cargo ? `<div class="cell-main">${esc(o.cargo.carrier)}</div><div class="cell-sub num">${esc(o.cargo.no)} · ${o.cargo.desi} desi</div>` : `<span class="cell-sub">${esc(CH[o.ch].carrier || 'Firma seçilecek')}</span>`}</td>
            <td class="r c-full">${act ? `<button class="btn btn--sm ${f.st === 'ship' ? 'btn--ghost' : ''}" data-do="${act[1]}" data-id="${o.id}">${act[0]}</button>` : `<span class="cell-sub">${fDT(o.cargo.doneAt)}</span>`}</td></tr>`; }).join('')}
          </tbody></table></div>${pager(list.length, f.page, size)}` : emptyBox(f.st === 'new' ? 'Hazırlanacak sipariş yok' : 'Bu listede kayıt yok', f.st === 'new' ? 'Yeni sipariş geldiğinde burada görünür.' : 'Başka bir sekmeyi seçin veya aramayı temizleyin.');
      };
      draw();
      let qT = 0;
      $('#c-q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; f.page = 1; draw(); }, 160); });
      function onClick(e) {
        const t = e.target;
        const tab = t.closest('[data-tab]');
        if (tab) { f.st = tab.dataset.tab; f.page = 1; $$('#c-tabs .chip').forEach(c => c.setAttribute('aria-pressed', String(c === tab))); draw(); return; }
        const pg = t.closest('[data-page]');
        if (pg && !pg.disabled) { f.page = Number(pg.dataset.page); draw(); return; }
        const d = t.closest('[data-do]');
        if (d) {
          const id = d.dataset.id;
          if (d.dataset.do === 'prep') prepDialog([id], () => render());
          else if (d.dataset.do === 'ship') { shipOrders([id]); toast('Paket kargoya verildi'); render(); }
          else { deliverOrder(id); toast('Teslim edildi olarak işaretlendi'); render(); }
          return;
        }
        if (t.closest('#c-all')) {
          const ids = db.orders.filter(o => o.status === f.st).map(o => o.id);
          if (f.st === 'new') prepDialog(ids, () => render());
          else { const n = shipOrders(ids); toast(`${n} paket kargoya verildi`); render(); }
          return;
        }
        const tr = t.closest('tr[data-href]');
        if (tr && !t.closest('a, button, input')) location.hash = tr.dataset.href;
      }
      main.addEventListener('click', onClick);
      return () => main.removeEventListener('click', onClick);
    }
  };
}

/* ---------- Stok ---------- */
function sold30(pid) {
  const from = Date.now() - 30 * DAY;
  let n = 0;
  for (const o of db.orders) { if (o.at < from) break; if (!isSale(o)) continue; for (const i of o.items) if (i.pid === pid) n += i.qty; }
  return n;
}
function pageStock(query) {
  const f = F.stock;
  if (query.durum) { f.st = query.durum === 'low' ? 'alert' : query.durum; f.page = 1; }
  const ps = db.products;
  const value = ps.reduce((s, p) => s + p.stock * p.price, 0);
  const units = ps.reduce((s, p) => s + p.stock, 0);
  const out = ps.filter(p => p.stock <= 0).length, low = ps.filter(p => stockState(p) === 'low').length;
  return {
    html: ph('Stok', 'Stok web sitesiyle birlikte güncellenir: manuel satış ve site siparişi stoğu düşürür. Yeni ürünü buradan ekleyin.', `<a class="btn" href="#/urun-ekle">${ico('plus')}Ürün ekle</a>`) +
      `<div class="grid g-kpi">
        ${kpi('Ürün çeşidi', 'box', num(ps.length), `${num(Object.keys(CATS).length)} kategori`)}
        ${kpi('Depodaki adet', 'orders', num(units), 'Tüm ürünlerin toplamı')}
        ${kpi('Stok değeri', 'money', money0(value), 'Satış fiyatıyla')}
        ${kpi('Dikkat isteyen', 'alert', num(out + low), `${num(out)} tükendi, ${num(low)} kritik`)}
      </div>
      <div class="chips mt" id="s-st" role="group" aria-label="Stok durumu">${[['all', 'Tümü', ps.length], ['alert', 'Dikkat isteyen', out + low], ['out', 'Tükendi', out], ['low', 'Kritik', low], ['ok', 'Yeterli', ps.length - out - low]].map(([k, t, n]) => `<button class="chip" data-st="${k}" aria-pressed="${f.st === k}">${t} <b>${num(n)}</b></button>`).join('')}</div>
      <div class="bar mt">
        <div class="grow search-in">${ico('search')}<label class="sr-only" for="s-q">Ürünlerde ara</label><input class="input" id="s-q" type="search" placeholder="Ürün adı, renk kodu veya SKU" value="${esc(f.q)}"></div>
        <label class="sr-only" for="s-cat">Kategori</label>
        <select class="select" id="s-cat"><option value="all">Tüm kategoriler</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${f.cat === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <label class="sr-only" for="s-sort">Sıralama</label>
        <select class="select" id="s-sort">${[['name', 'Ada göre'], ['stock', 'Stok: azdan çoğa'], ['stockd', 'Stok: çoktan aza'], ['sold', 'En çok satan']].map(([k, t]) => `<option value="${k}"${f.sort === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      </div>
      <section class="card" id="s-tbl" aria-live="polite"></section>`,
    mount() {
      const draw = () => {
        const q = norm(f.q);
        let list = ps.filter(p => (f.cat === 'all' || p.cat === f.cat) && (f.st === 'all' || (f.st === 'alert' ? stockState(p) !== 'ok' : stockState(p) === f.st)) && (!q || norm(p.name + ' ' + p.sku).includes(q)));
        const sold = new Map(list.map(p => [p.id, sold30(p.id)]));
        list.sort({ name: (a, b) => a.name.localeCompare(b.name, 'tr'), stock: (a, b) => a.stock - b.stock, stockd: (a, b) => b.stock - a.stock, sold: (a, b) => sold.get(b.id) - sold.get(a.id) }[f.sort]);
        const size = 20, pages = Math.max(1, Math.ceil(list.length / size));
        if (f.page > pages) f.page = pages;
        const rows = list.slice((f.page - 1) * size, f.page * size);
        $('#s-tbl').innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Ürün</th><th>Kategori</th><th class="r">Fiyat</th><th class="r">Stok</th><th class="r">30 gün satış</th><th>Durum</th><th class="r">İşlem</th></tr></thead><tbody>
          ${rows.map(p => `<tr data-href="#/urun/${p.id}"><td class="c-full"><div class="cell-prod"><img src="${esc(imgSrc(p))}" alt="" width="44" height="44" loading="lazy"><div><a class="cell-main" style="text-decoration:none" href="#/urun/${p.id}">${esc(p.name)}</a><div class="cell-sub">${esc(p.sku)}</div></div></div></td>
            <td class="c-hide">${esc(CATS[p.cat])}</td>
            <td class="r" data-l="Fiyat"><span class="num">${money(p.price)}</span></td>
            <td class="r" data-l="Stok"><span class="cell-main num">${num(p.stock)}</span><div class="cell-sub">en az ${p.min}</div></td>
            <td class="r c-hide"><span class="num">${num(sold.get(p.id))}</span></td>
            <td data-l="Durum">${stockTag(p)}${p.hidden ? ' <span class="pill">Sitede yok</span>' : ''}</td>
            <td class="r"><button class="btn btn--ghost btn--sm" data-adj="${p.id}">Stok güncelle</button></td></tr>`).join('')}
          </tbody></table></div>${pager(list.length, f.page, size)}` : emptyBox('Ürün bulunamadı', 'Aramayı veya filtreleri değiştirin.');
      };
      draw();
      let qT = 0;
      $('#s-q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; f.page = 1; draw(); }, 160); });
      function onClick(e) {
        const t = e.target;
        const st = t.closest('[data-st]');
        if (st) { f.st = st.dataset.st; f.page = 1; $$('#s-st .chip').forEach(c => c.setAttribute('aria-pressed', String(c === st))); draw(); return; }
        const pg = t.closest('[data-page]');
        if (pg && !pg.disabled) { f.page = Number(pg.dataset.page); draw(); return; }
        const adj = t.closest('[data-adj]');
        if (adj) { stockDialog(P(Number(adj.dataset.adj)), () => render()); return; }
        const tr = t.closest('tr[data-href]');
        if (tr && !t.closest('a, button, input')) location.hash = tr.dataset.href;
      }
      function onChange(e) {
        if (e.target.id === 's-cat') { f.cat = e.target.value; f.page = 1; draw(); }
        if (e.target.id === 's-sort') { f.sort = e.target.value; draw(); }
      }
      main.addEventListener('click', onClick);
      main.addEventListener('change', onChange);
      return () => { main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); };
    }
  };
}

function stockDialog(p, after) {
  openModal('Stok güncelle', `<form class="form" id="st-form" novalidate>
    <div class="cell-prod"><img src="${esc(imgSrc(p))}" alt="" width="44" height="44"><div><div class="cell-main">${esc(p.name)}</div><div class="cell-sub">Şu an ${num(p.stock)} adet · en az ${p.min}</div></div></div>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">İşlem</legend>
      <div class="radios"><label class="radio"><input type="radio" name="t" value="giris" checked><span>Depo girişi</span></label><label class="radio"><input type="radio" name="t" value="cikis"><span>Çıkış / fire</span></label><label class="radio"><input type="radio" name="t" value="sayim"><span>Sayım sonucu</span></label></div></fieldset>
    <div class="form-2">
      <div class="field"><label for="st-q" id="st-ql">Adet</label><input class="input" id="st-q" type="number" inputmode="numeric" min="0" step="1" required aria-describedby="st-err"><span class="err" id="st-err" hidden></span></div>
      <div class="field"><label for="st-min">Kritik seviye</label><input class="input" id="st-min" type="number" inputmode="numeric" min="0" step="1" value="${p.min}"></div>
    </div>
    <div class="field"><label for="st-n">Açıklama (isteğe bağlı)</label><input class="input" id="st-n" type="text" maxlength="120" placeholder="Örn. Letonya sevkiyatı, kırık şişe"></div>
    <p class="cell-sub" id="st-prev"></p>
    <div class="form__actions"><button type="button" class="btn btn--ghost" data-close>Vazgeç</button><button type="submit" class="btn">Stoğu kaydet</button></div>
  </form>`, body => {
    const form = $('#st-form', body), q = $('#st-q', body), err = $('#st-err', body), prev = $('#st-prev', body);
    const type = () => body.querySelector('input[name=t]:checked').value;
    const calc = () => {
      const n = Math.floor(Number(q.value));
      if (q.value === '' || !Number.isFinite(n)) { prev.textContent = ''; return null; }
      const next = type() === 'giris' ? p.stock + n : type() === 'cikis' ? p.stock - n : n;
      prev.textContent = `Kaydedince stok ${num(p.stock)} adetten ${num(next)} adede geçer.`;
      return next;
    };
    form.addEventListener('input', calc);
    form.addEventListener('change', () => { $('#st-ql', body).textContent = type() === 'sayim' ? 'Sayılan adet' : 'Adet'; calc(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const n = Math.floor(Number(q.value));
      let msg = '';
      if (q.value === '' || !Number.isFinite(n)) msg = 'Adet girin.';
      else if (n < 0) msg = 'Adet sıfırdan küçük olamaz.';
      else if (type() !== 'sayim' && n === 0) msg = 'Adet en az 1 olmalı.';
      else if (type() === 'cikis' && n > p.stock) msg = `Stokta ${num(p.stock)} adet var; daha fazla çıkış yapılamaz.`;
      if (msg) { err.hidden = false; err.textContent = msg; q.setAttribute('aria-invalid', 'true'); q.focus(); return; }
      const next = calc();
      const minV = Math.max(0, Math.floor(Number($('#st-min', body).value) || 0));
      const diff = next - p.stock;
      setStock(p, next); p.min = minV;
      const note = $('#st-n', body).value.trim() || { giris: 'Depo girişi', cikis: 'Çıkış / fire', sayim: 'Sayım düzeltmesi' }[type()];
      db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: p.id, type: type() === 'sayim' ? 'sayim' : type(), qty: type() === 'sayim' ? diff : n, at: Date.now(), note });
      save();
      closeModal();
      toast(`${p.name.split(' - ')[0]}: stok ${num(next)} adet`);
      after && after();
    });
  });
}

function pageProduct(id) {
  const p = P(Number(id));
  if (!p) return notFound('Ürün bulunamadı', '#/stok', 'Stoğa dön');
  const moves = db.stockMoves.filter(m => m.pid === p.id).slice(0, 12);
  const orders = db.orders.filter(o => o.items.some(i => i.pid === p.id)).slice(0, 8);
  const by = {};
  db.orders.filter(o => isSale(o) && o.at >= Date.now() - 90 * DAY).forEach(o => o.items.forEach(i => { if (i.pid === p.id) by[o.ch] = (by[o.ch] || 0) + i.qty; }));
  const s30 = sold30(p.id);
  const cover = s30 ? Math.floor(p.stock / (s30 / 30)) : null;
  return {
    html: ph(esc(p.name), `${esc(p.sku)} · ${esc(CATS[p.cat])}`, `<a class="btn btn--ghost" href="#/urun-duzenle/${p.id}">Düzenle</a><button class="btn" id="p-adj">Stok güncelle</button>`, crumb('#/stok', 'Stok')) +
      `<div class="grid g-kpi">
        ${kpi('Stok', 'box', num(p.stock) + ' adet', stockTag(p) + ` kritik seviye ${p.min}`)}
        ${kpi('Satış fiyatı', 'money', money(p.price), 'Tüm kanallarda aynı')}
        ${kpi('Son 30 gün', 'orders', num(s30) + ' adet', money0(s30 * p.price) + ' ciro')}
        ${kpi('Tahmini yeterlilik', 'chart', cover == null ? '—' : num(cover) + ' gün', cover == null ? 'Son 30 günde satış yok' : 'Son 30 günün satış hızıyla')}
      </div>
      <div class="grid g-2 mt">
        <section class="card"><div class="card__h"><h2>Stok hareketleri</h2></div><div class="card__b">${moves.length ? `<div class="timeline">${moves.map(m => `<div class="tl"><div class="tl__meta">${fDT(m.at)}</div><div class="tl__txt"><strong>${m.type === 'giris' ? '+' : m.type === 'cikis' ? '−' : m.qty >= 0 ? '+' : '−'}${num(Math.abs(m.qty))}</strong> · ${esc(m.note)}</div></div>`).join('')}</div>` : '<p class="cell-sub">Henüz hareket yok.</p>'}</div></section>
        <div class="grid" style="align-content:start">
          <section class="card"><div class="card__h"><h2>Web sitesi</h2>${p.hidden ? '<span class="pill">Yayında değil</span>' : '<span class="pill pill--ok">Yayında</span>'}</div><div class="card__b form">
            <label class="switch"><span>Web sitesinde göster</span><input type="checkbox" id="p-web" ${p.hidden ? '' : 'checked'}></label>
            <p class="cell-sub">${p.added ? 'Bu ürün panelden eklendi.' : 'Katalog ürünü.'} Fiyat, stok ve yayın değişiklikleri siteye anında yansır.</p>
            <a class="link" href="${ROOT}#/urun/${esc(p.slug)}" target="_blank" rel="noopener">Sitede aç</a>
            ${p.added ? `<button class="btn btn--danger btn--sm" id="p-del" type="button">Ürünü sil</button>` : ''}
          </div></section>
          <section class="card"><div class="card__h"><h2>Kanallara göre satış</h2><small>Son 90 gün</small></div><div class="card__b">${hbars(CH_KEYS.map(c => ({ html: chTag(c), v: by[c] || 0, c: `var(--ch-${c})` })), v => num(v) + ' adet')}</div></section>
          <section class="card"><div class="card__h"><h2>Son siparişler</h2></div><div class="card__b--flush"><div class="list">${orders.map(o => `<a class="list__row" href="#/siparis/${o.id}"><div class="grow"><div class="cell-main">${esc(o.no)}</div><div class="cell-sub">${chTag(o.ch)} · ${fDate(o.at)}</div></div>${stTag(o.status)}</a>`).join('') || '<p class="card__b cell-sub">Bu ürün için sipariş yok.</p>'}</div></div></section>
        </div>
      </div>`,
    mount() {
      $('#p-adj').addEventListener('click', () => stockDialog(p, () => render()));
      $('#p-web').addEventListener('change', e => { p.hidden = !e.target.checked; save(); publishCatalog(); toast(p.hidden ? 'Ürün web sitesinden kaldırıldı' : 'Ürün web sitesinde yayında'); render(); });
      const del = $('#p-del'); if (del) del.addEventListener('click', () => deleteProductDialog(p));
    }
  };
}

/* ---------- Müşteriler ---------- */
function custAgg() {
  const m = new Map();
  for (const o of db.orders) {
    const r = m.get(o.custId) || { n: 0, spent: 0, last: 0 };
    r.n++; if (isSale(o)) r.spent += o.total; if (o.at > r.last) r.last = o.at;
    m.set(o.custId, r);
  }
  return m;
}
function pageCustomers() {
  const f = F.cust;
  return {
    html: ph('Müşteriler', 'Tüm kanallardan gelen müşteriler tek listede. Not ekleyin, sipariş geçmişini ve borç durumunu görün.', `<button class="btn" id="new-c">${ico('plus')}Yeni müşteri</button>`) +
      `<div class="chips" id="cu-kind" role="group" aria-label="Müşteri türü">${[['all', 'Tümü'], ['bireysel', 'Bireysel'], ['kurumsal', 'Salon / kurumsal']].map(([k, t]) => `<button class="chip" data-kind="${k}" aria-pressed="${f.kind === k}">${t} <b>${num(k === 'all' ? db.customers.length : db.customers.filter(c => c.kind === k).length)}</b></button>`).join('')}</div>
      <div class="bar mt">
        <div class="grow search-in">${ico('search')}<label class="sr-only" for="cu-q">Müşterilerde ara</label><input class="input" id="cu-q" type="search" placeholder="Ad, telefon, e-posta veya şehir" value="${esc(f.q)}"></div>
        <label class="sr-only" for="cu-src">İlk geldiği kanal</label>
        <select class="select" id="cu-src"><option value="all">Tüm kanallar</option>${CH_KEYS.map(c => `<option value="${c}"${f.src === c ? ' selected' : ''}>${CH[c].name}</option>`).join('')}</select>
        <label class="sr-only" for="cu-sort">Sıralama</label>
        <select class="select" id="cu-sort">${[['spent', 'En çok harcayan'], ['orders', 'En çok sipariş'], ['last', 'Son sipariş'], ['name', 'Ada göre']].map(([k, t]) => `<option value="${k}"${f.sort === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
      </div>
      <section class="card" id="cu-tbl" aria-live="polite"></section>`,
    mount() {
      const draw = () => {
        const agg = custAgg();
        const q = norm(f.q);
        const z = { n: 0, spent: 0, last: 0 };
        let list = db.customers.filter(c => (f.kind === 'all' || c.kind === f.kind) && (f.src === 'all' || c.source === f.src) && (!q || norm(c.name + ' ' + c.contact + ' ' + c.phone + ' ' + c.email + ' ' + c.city).includes(q)));
        const g = c => agg.get(c.id) || z;
        list.sort({ spent: (a, b) => g(b).spent - g(a).spent, orders: (a, b) => g(b).n - g(a).n, last: (a, b) => g(b).last - g(a).last, name: (a, b) => a.name.localeCompare(b.name, 'tr') }[f.sort]);
        const size = 20, pages = Math.max(1, Math.ceil(list.length / size));
        if (f.page > pages) f.page = pages;
        const rows = list.slice((f.page - 1) * size, f.page * size);
        $('#cu-tbl').innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Müşteri</th><th>Tür</th><th>Kanal</th><th class="r">Sipariş</th><th class="r">Harcama</th><th>Son sipariş</th></tr></thead><tbody>
          ${rows.map(c => { const a = g(c); return `<tr data-href="#/musteri/${c.id}"><td class="c-full"><a class="cell-main" style="text-decoration:none" href="#/musteri/${c.id}">${esc(c.name)}</a><div class="cell-sub">${esc(c.city)} · ${esc(c.phone)}</div></td>
            <td data-l="Tür">${c.kind === 'kurumsal' ? '<span class="pill pill--ship">Salon</span>' : '<span class="pill">Bireysel</span>'}</td>
            <td data-l="Kanal" class="c-hide">${chTag(c.source)}</td>
            <td class="r" data-l="Sipariş"><span class="num">${num(a.n)}</span></td>
            <td class="r" data-l="Harcama"><span class="cell-main num">${money0(a.spent)}</span></td>
            <td data-l="Son sipariş">${a.last ? fDate(a.last) : '<span class="cell-sub">Yok</span>'}</td></tr>`; }).join('')}
          </tbody></table></div>${pager(list.length, f.page, size)}` : emptyBox('Müşteri bulunamadı', 'Aramayı değiştirin veya yeni müşteri ekleyin.');
      };
      draw();
      let qT = 0;
      $('#cu-q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; f.page = 1; draw(); }, 160); });
      $('#new-c').addEventListener('click', () => customerDialog());
      function onClick(e) {
        const t = e.target;
        const k = t.closest('[data-kind]');
        if (k) { f.kind = k.dataset.kind; f.page = 1; $$('#cu-kind .chip').forEach(c => c.setAttribute('aria-pressed', String(c === k))); draw(); return; }
        const pg = t.closest('[data-page]');
        if (pg && !pg.disabled) { f.page = Number(pg.dataset.page); draw(); return; }
        const tr = t.closest('tr[data-href]');
        if (tr && !t.closest('a, button, input')) location.hash = tr.dataset.href;
      }
      function onChange(e) {
        if (e.target.id === 'cu-src') { f.src = e.target.value; f.page = 1; draw(); }
        if (e.target.id === 'cu-sort') { f.sort = e.target.value; draw(); }
      }
      main.addEventListener('click', onClick);
      main.addEventListener('change', onChange);
      return () => { main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); };
    }
  };
}

function validateFields(body, rules) {
  let first = null;
  for (const [id, test, msg] of rules) {
    const el = $('#' + id, body), er = $('#' + id + '-err', body);
    const bad = !test(el.value.trim());
    el.setAttribute('aria-invalid', String(bad));
    if (er) { er.hidden = !bad; er.textContent = bad ? msg : ''; }
    if (bad && !first) first = el;
  }
  if (first) first.focus();
  return !first;
}
const reEmail = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const rePhone = v => /^0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/.test(v) || /^\+?90\s?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/.test(v);

function customerDialog(c) {
  const edit = !!c;
  c = c || { kind: 'bireysel', name: '', contact: '', phone: '', email: '', city: 'İstanbul', address: '', taxNo: '', taxOffice: '', invAddr: '' };
  openModal(edit ? 'Müşteriyi düzenle' : 'Yeni müşteri', `<form class="form" id="cu-form" novalidate>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Müşteri türü</legend>
      <div class="radios"><label class="radio"><input type="radio" name="k" value="bireysel" ${c.kind === 'bireysel' ? 'checked' : ''}><span>Bireysel</span></label><label class="radio"><input type="radio" name="k" value="kurumsal" ${c.kind === 'kurumsal' ? 'checked' : ''}><span>Salon / kurumsal</span></label></div></fieldset>
    <div class="field"><label for="cu-name" id="cu-name-l">${c.kind === 'kurumsal' ? 'Salon / firma adı' : 'Ad soyad'} *</label><input class="input" id="cu-name" value="${esc(c.name)}" maxlength="80" autocomplete="off"><span class="err" id="cu-name-err" hidden></span></div>
    <div class="form-2">
      <div class="field"><label for="cu-phone">Telefon *</label><input class="input" id="cu-phone" type="tel" inputmode="tel" value="${esc(c.phone)}" placeholder="0532 123 45 67"><span class="err" id="cu-phone-err" hidden></span></div>
      <div class="field"><label for="cu-email">E-posta</label><input class="input" id="cu-email" type="email" inputmode="email" value="${esc(c.email)}" placeholder="ornek@alan.com"><span class="err" id="cu-email-err" hidden></span></div>
    </div>
    <div class="field" id="cu-contact-f" ${c.kind === 'kurumsal' ? '' : 'hidden'}><label for="cu-contact">Şirket yetkilisi</label><input class="input" id="cu-contact" value="${esc(c.kind === 'kurumsal' ? c.contact : '')}" maxlength="80" autocomplete="off"></div>
    <div class="field"><label for="cu-city">Şehir</label><select class="select" id="cu-city">${CITY_NAMES.map(x => `<option${x === c.city ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="field"><label for="cu-addr">Adres</label><input class="input" id="cu-addr" value="${esc(c.address)}" maxlength="160"></div>
    <div class="form-2">
      <div class="field"><label for="cu-tof">Vergi dairesi</label><input class="input" id="cu-tof" value="${esc(c.taxOffice || '')}" maxlength="40"></div>
      <div class="field"><label for="cu-tax">Vergi / TC kimlik no</label><input class="input" id="cu-tax" inputmode="numeric" maxlength="11" value="${esc(c.taxNo)}"><span class="err" id="cu-tax-err" hidden></span></div>
    </div>
    <div class="field"><label for="cu-inv">Fatura adresi</label><input class="input" id="cu-inv" value="${esc(c.invAddr || '')}" maxlength="160" placeholder="Boşsa teslimat adresi kullanılır"></div>
    ${edit ? '' : `<div class="field"><label for="cu-note">İlk not (isteğe bağlı)</label><textarea class="input" id="cu-note" maxlength="500" placeholder="Örn. Salon için aylık toplu alım yapacak"></textarea></div>`}
    <div class="form__actions"><button type="button" class="btn btn--ghost" data-close>Vazgeç</button><button type="submit" class="btn">${edit ? 'Değişiklikleri kaydet' : 'Müşteriyi kaydet'}</button></div>
  </form>`, body => {
    const form = $('#cu-form', body);
    form.addEventListener('change', e => {
      if (e.target.name === 'k') {
        const k = e.target.value;
        $('#cu-contact-f', body).hidden = k !== 'kurumsal';
        $('#cu-name-l', body).textContent = (k === 'kurumsal' ? 'Salon / firma adı' : 'Ad soyad') + ' *';
      }
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const kind = body.querySelector('input[name=k]:checked').value;
      const ok = validateFields(body, [
        ['cu-name', v => v.length >= 3, 'En az 3 karakterlik bir ad girin.'],
        ['cu-phone', rePhone, 'Telefonu 05XX XXX XX XX biçiminde girin.'],
        ['cu-email', reEmail, 'Geçerli bir e-posta girin veya boş bırakın.'],
        ['cu-tax', v => !v || /^\d{10,11}$/.test(v), 'Vergi no 10, TC kimlik no 11 haneli olmalı.']
      ]);
      if (!ok) return;
      const v = id => $('#' + id, body).value.trim();
      const data = { kind, name: v('cu-name'), phone: v('cu-phone'), email: v('cu-email'), city: v('cu-city'), address: v('cu-addr') || v('cu-city'), taxNo: v('cu-tax'), taxOffice: v('cu-tof'), invAddr: v('cu-inv'), contact: kind === 'kurumsal' ? (v('cu-contact') || v('cu-name')) : v('cu-name') };
      if (edit) {
        Object.assign(c, data);
        const k = cariOfCustomer(c.id); if (k) Object.assign(k, { title: c.name, phone: c.phone, city: c.city, taxNo: c.taxNo || k.taxNo, taxOffice: c.taxOffice || k.taxOffice });
        save(); closeModal(); toast('Müşteri bilgileri güncellendi'); render(); return;
      }
      const nc = { id: 'c' + db.seq.c++, ...data, source: 'web', createdAt: Date.now(), notes: [] };
      const note = v('cu-note');
      if (note) nc.notes.push({ at: Date.now(), text: note, by: 'Yönetici' });
      db.customers.push(nc);
      save(); closeModal(); toast('Müşteri kaydedildi');
      location.hash = '#/musteri/' + nc.id;
    });
  });
}

const CUT = {};
const CU_TABS = [['genel', 'Genel bakış', 'chart'], ['bilgi', 'Bilgiler', 'info'], ['cari', 'Cari hesap', 'ledger'], ['not', 'Notlar ve görüşmeler', 'note']];
function cariHref(k) { return k.customerId && C(k.customerId) ? `#/musteri/${k.customerId}?sekme=cari` : `#/cari/${k.id}`; }
function pageCustomer(id, q) {
  const c = C(id);
  if (!c) return notFound('Müşteri bulunamadı', '#/musteriler', 'Müşterilere dön');
  if (q && q.sekme) CUT[id] = q.sekme;
  const tab = CU_TABS.some(t => t[0] === CUT[id]) ? CUT[id] : 'genel';
  const os = custOrders(c.id);
  const sales = os.filter(isSale);
  const spent = sales.reduce((s, o) => s + o.total, 0);
  const k = cariOfCustomer(c.id);
  const bal = k ? balance(k.id) : 0;
  const moves = k ? cariMoves(k.id).sort((a, b) => a.at - b.at) : [];
  let run = 0;
  const rows = moves.map(m => { run = round2(run + MOVE[m.type].sign * m.amount); return { ...m, run }; }).reverse();
  const debit = moves.filter(m => MOVE[m.type].sign > 0).reduce((a, m) => a + m.amount, 0);
  const credit = moves.filter(m => MOVE[m.type].sign < 0).reduce((a, m) => a + m.amount, 0);
  const chs = {};
  os.forEach(o => { chs[o.ch] = (chs[o.ch] || 0) + 1; });
  const orderRows = list => list.map(o => `<a class="list__row" href="#/siparis/${o.id}"><div class="grow"><div class="cell-main">${esc(o.no)}</div><div class="cell-sub">${chTag(o.ch)} · ${fDT(o.at)}</div></div><div class="list__end"><div class="cell-main num">${money(o.total)}</div>${stTag(o.status)}</div></a>`).join('');
  const panel = (key, body) => `<div class="tabpanel" id="tp-${key}" role="tabpanel" aria-labelledby="tb-${key}" ${key === tab ? '' : 'hidden'}>${body}</div>`;
  const genel = `<div class="grid g-kpi">
      ${kpi('Sipariş adedi', 'orders', num(os.length), Object.entries(chs).map(([ch, n]) => `${CH[ch].short} ${n}`).join(', ') || 'Henüz sipariş yok')}
      ${kpi('Toplam harcama', 'money', money0(spent), 'İptal ve iadeler hariç')}
      ${kpi('Ortalama sepet', 'box', money0(sales.length ? spent / sales.length : 0), sales.length ? `${num(sales.length)} tamamlanan satış` : '—')}
      <div class="card kpi"><span class="kpi__l">${ico('ledger')}Borç</span><span class="kpi__val">${money0(Math.max(0, bal))}</span><span class="kpi__d">${bal > 0.004 ? 'Tahsil edilecek' : bal < -0.004 ? `${money0(-bal)} alacaklı` : 'Borcu yok'}</span></div>
    </div>
    <div class="grid g-2 mt">
      <section class="card"><div class="card__h"><h2>Son siparişler</h2><small>${num(os.length)} kayıt</small></div>
        <div class="card__b--flush">${os.length ? `<div class="list">${orderRows(os.slice(0, 5))}</div>` : '<p class="card__b cell-sub">Bu müşterinin henüz siparişi yok.</p>'}</div></section>
      <section class="card" style="align-self:start"><div class="card__h"><h2>Özet</h2></div><div class="card__b"><dl class="dl">
        <dt>Telefon</dt><dd>${esc(c.phone)}</dd><dt>Şehir</dt><dd>${esc(c.city)}</dd>${c.kind === 'kurumsal' && c.contact ? `<dt>Yetkili</dt><dd>${esc(c.contact)}</dd>` : ''}<dt>Son sipariş</dt><dd>${os.length ? fDate(os[0].at) : '—'}</dd><dt>İlk kanal</dt><dd>${chTag(c.source)}</dd></dl></div></section>
    </div>`;
  const bilgi = `<div class="grid g-2">
      <section class="card"><div class="card__h"><h2>Müşteri bilgileri</h2><button class="btn btn--ghost btn--sm" id="cu-edit">Düzenle</button></div><div class="card__b"><dl class="dl">
        <dt>Tür</dt><dd>${c.kind === 'kurumsal' ? 'Salon / kurumsal' : 'Bireysel'}</dd><dt>${c.kind === 'kurumsal' ? 'Salon / firma' : 'Ad soyad'}</dt><dd>${esc(c.name)}</dd>
        ${c.kind === 'kurumsal' ? `<dt>Şirket yetkilisi</dt><dd>${esc(c.contact || '—')}</dd>` : ''}
        <dt>Telefon</dt><dd>${esc(c.phone)}</dd><dt>E-posta</dt><dd>${esc(c.email || '—')}</dd><dt>Şehir</dt><dd>${esc(c.city)}</dd><dt>Adres</dt><dd>${esc(c.address || '—')}</dd>
        <dt>İlk kanal</dt><dd>${chTag(c.source)}</dd><dt>Kayıt tarihi</dt><dd>${fDate(c.createdAt)}</dd></dl></div></section>
      <section class="card" style="align-self:start"><div class="card__h"><h2>Fatura bilgileri</h2></div><div class="card__b"><dl class="dl">
        <dt>Vergi dairesi</dt><dd>${esc(c.taxOffice || '—')}</dd><dt>Vergi / TC kimlik no</dt><dd>${esc(c.taxNo || '—')}</dd><dt>Fatura adresi</dt><dd>${esc(c.invAddr || c.address || '—')}</dd></dl></div></section>
    </div>`;
  const cari = `<div class="grid g-kpi">
      <div class="card kpi"><span class="kpi__l">${ico('ledger')}Bakiye</span><span class="kpi__val">${money(Math.abs(bal))}</span><span class="kpi__d">${balTag(bal)}${bal > 0.004 ? ' tahsil edilecek' : bal < -0.004 ? ' alacaklı' : ''}</span></div>
      ${kpi('Toplam satış', 'orders', money0(debit), 'Faturalanan tutar')}
      ${kpi('Toplam ödeme', 'check', money0(credit), 'Tahsilat ve iadeler')}
      ${kpi('Hareket', 'chart', num(moves.length), moves.length ? `Son: ${fDate(rows[0].at)}` : 'Henüz yok')}
    </div>
    <div class="bar mt"><button class="btn" id="cu-pay">${ico('plus')}Ödeme gir</button><button class="btn btn--ghost" id="cu-move">Hareket ekle</button></div>
    <section class="card mt"><div class="card__h"><h2>Satış detayları</h2><small>${num(os.length)} sipariş</small></div>
      <div class="card__b--flush">${os.length ? `<div class="list">${orderRows(os.slice(0, 20))}</div>${os.length > 20 ? `<p class="cell-sub" style="padding:12px 16px">Son 20 sipariş gösteriliyor (toplam ${num(os.length)}).</p>` : ''}` : '<p class="card__b cell-sub">Henüz satış yok.</p>'}</div></section>
    <section class="card mt"><div class="card__h"><h2>Hesap ekstresi</h2><small>Yeniden eskiye</small></div>
      <div class="card__b--flush">${rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Tarih</th><th>Açıklama</th><th class="r">Borç</th><th class="r">Alacak</th><th class="r">Bakiye</th></tr></thead><tbody>
        ${rows.slice(0, 60).map(m => `<tr><td data-l="Tarih">${fDate(m.at)}</td><td class="c-full"><div class="cell-main">${esc(MOVE[m.type].t)}</div><div class="cell-sub">${esc(m.desc)}${m.doc ? ' · ' + esc(m.doc) : ''}</div></td>
          <td class="r" data-l="Borç"><span class="num">${MOVE[m.type].sign > 0 ? money(m.amount) : '—'}</span></td>
          <td class="r" data-l="Alacak"><span class="num">${MOVE[m.type].sign < 0 ? money(m.amount) : '—'}</span></td>
          <td class="r" data-l="Bakiye"><span class="cell-main num">${money(m.run)}</span></td></tr>`).join('')}
        </tbody></table></div>${rows.length > 60 ? `<p class="cell-sub" style="padding:12px 16px">Son 60 hareket gösteriliyor (toplam ${num(rows.length)}).</p>` : ''}` : emptyBox('Hesap hareketi yok', 'Satış veya ödeme girdiğinizde burada görünür.')}</div></section>`;
  const not = `<section class="card"><div class="card__h"><h2>Notlar ve görüşmeler</h2><small>${num(c.notes.length)} kayıt</small></div><div class="card__b">
      <form class="form" id="note-form" novalidate><div class="field"><label for="note-t">Yeni not veya görüşme</label><textarea class="input" id="note-t" maxlength="500" placeholder="Görüşme özeti, tercih veya hatırlatma yazın"></textarea><span class="err" id="note-t-err" hidden></span></div>
      <div class="form__actions"><button class="btn btn--sm" type="submit">${ico('note')}Kaydet</button></div></form>
      <div class="timeline" style="margin-top:16px" id="notes">${notesHtml(c)}</div></div></section>`;
  return {
    html: ph(esc(c.name), `${c.kind === 'kurumsal' ? 'Salon / kurumsal müşteri' : 'Bireysel müşteri'} · ${esc(c.city)} · ${fDate(c.createdAt)} tarihinden beri`,
      `<a class="btn" href="#/siparis-ekle?musteri=${c.id}">${ico('plus')}Satış yap</a>`, crumb('#/musteriler', 'Müşteriler')) +
      `<div class="tabs" role="tablist" aria-label="Müşteri bölümleri">${CU_TABS.map(([key, t, ic]) => `<button class="tab" role="tab" id="tb-${key}" data-tab="${key}" aria-selected="${key === tab}" aria-controls="tp-${key}">${t}${key === 'cari' && bal > 0.004 ? ' <span class="tab__dot" aria-hidden="true"></span>' : ''}</button>`).join('')}</div>` +
      panel('genel', genel) + panel('bilgi', bilgi) + panel('cari', cari) + panel('not', not),
    mount() {
      const show = key => {
        CUT[id] = key;
        $$('.tab', main).forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === key)));
        $$('.tabpanel', main).forEach(p => { p.hidden = p.id !== 'tp-' + key; });
      };
      $$('.tab', main).forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));
      $('#cu-edit').addEventListener('click', () => customerDialog(c));
      $('#cu-pay').addEventListener('click', () => moveDialog(createCariForCustomer(c), 'tahsilat'));
      $('#cu-move').addEventListener('click', () => moveDialog(createCariForCustomer(c)));
      $('#note-form').addEventListener('submit', e => {
        e.preventDefault();
        const t = $('#note-t');
        if (!validateFields(main, [['note-t', v => v.length >= 2, 'Not boş olamaz.']])) return;
        c.notes.push({ at: Date.now(), text: t.value.trim(), by: 'Yönetici' });
        save();
        t.value = ''; t.setAttribute('aria-invalid', 'false');
        $('#notes').innerHTML = notesHtml(c);
        toast('Not kaydedildi');
      });
    }
  };
}
const notesHtml = c => c.notes.length ? [...c.notes].sort((a, b) => b.at - a.at).map(n => `<div class="tl"><div class="tl__meta">${fDT(n.at)} · ${esc(n.by)}</div><div class="tl__txt">${esc(n.text)}</div></div>`).join('') : '<p class="cell-sub">Henüz not yok. İlk notu yukarıdan ekleyin.</p>';
const balTag = b => b > 0.004 ? '<span class="pill pill--warn">Borçlu</span>' : b < -0.004 ? '<span class="pill pill--info">Alacaklı</span>' : '<span class="pill pill--ok">Kapalı</span>';

/* ---------- Cari ---------- */
function pageCaris() {
  const f = F.cari;
  const debtors = () => db.caris.map(k => ({ k, b: balance(k.id) })).filter(x => x.b > 0.004);
  const all = debtors();
  const recv = all.reduce((a, x) => a + x.b, 0);
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const coll = db.moves.filter(m => m.type === 'tahsilat' && m.at >= m0.getTime()).reduce((a, m) => a + m.amount, 0);
  const top = all.reduce((a, x) => x.b > a ? x.b : a, 0);
  return {
    html: ph('Cari hesaplar', 'Borcu olan müşteriler. Satış ve ödeme girişleri müşterinin kendi sayfasındaki “Cari hesap” sekmesinden yapılır.') +
      `<div class="grid g-kpi">
        ${kpi('Tahsil edilecek', 'money', money0(recv), 'Toplam açık borç')}
        ${kpi('Borçlu müşteri', 'ledger', num(all.length), all.length ? 'Ödeme bekleyen' : 'Borcu olan müşteri yok')}
        ${kpi('En yüksek borç', 'chart', money0(top), all.length ? 'Tek müşteri' : '—')}
        ${kpi('Bu ay tahsilat', 'check', money0(coll), 'Hakediş ve havaleler dahil')}
      </div>
      <div class="bar mt">
        <div class="grow search-in">${ico('search')}<label class="sr-only" for="k-q">Borçlu müşterilerde ara</label><input class="input" id="k-q" type="search" placeholder="Müşteri adı veya şehir" value="${esc(f.q)}"></div>
      </div>
      <section class="card" id="k-tbl" aria-live="polite"></section>`,
    mount() {
      const draw = () => {
        const q = norm(f.q);
        const last = new Map();
        for (const m of db.moves) if (!last.has(m.cariId) || last.get(m.cariId) < m.at) last.set(m.cariId, m.at);
        const list = debtors().filter(x => !q || norm(x.k.title + ' ' + (x.k.city || '')).includes(q)).sort((a, b) => b.b - a.b);
        const size = 20, pages = Math.max(1, Math.ceil(list.length / size));
        if (f.page > pages) f.page = pages;
        const rows = list.slice((f.page - 1) * size, f.page * size);
        $('#k-tbl').innerHTML = rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Müşteri</th><th>Son hareket</th><th class="r">Borç</th><th></th></tr></thead><tbody>
          ${rows.map(({ k, b }) => `<tr data-href="${cariHref(k)}"><td class="c-full"><a class="cell-main" style="text-decoration:none" href="${cariHref(k)}">${esc(k.title)}</a><div class="cell-sub">${esc(k.city || '—')}${k.kind === 'pazaryeri' ? ' · ' + esc(CH[k.channel].name) : ''}</div></td>
            <td data-l="Son hareket">${last.has(k.id) ? fDate(last.get(k.id)) : '<span class="cell-sub">Yok</span>'}</td>
            <td class="r" data-l="Borç"><span class="cell-main num">${money(b)}</span></td>
            <td class="r c-hide"><a class="btn btn--ghost btn--sm" href="${cariHref(k)}">Hesabı aç</a></td></tr>`).join('')}
          </tbody></table></div>${pager(list.length, f.page, size)}` : emptyBox(q ? 'Eşleşen borçlu müşteri yok' : 'Borcu olan müşteri yok', q ? 'Aramayı değiştirin.' : 'Veresiye satış veya ödenmemiş sipariş olduğunda müşteri burada listelenir.');
      };
      draw();
      let qT = 0;
      $('#k-q').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; f.page = 1; draw(); }, 160); });
      function onClick(e) {
        const t = e.target;
        const pg = t.closest('[data-page]');
        if (pg && !pg.disabled) { f.page = Number(pg.dataset.page); draw(); return; }
        const tr = t.closest('tr[data-href]');
        if (tr && !t.closest('a, button, input')) location.hash = tr.dataset.href;
      }
      main.addEventListener('click', onClick);
      return () => main.removeEventListener('click', onClick);
    }
  };
}

function moveDialog(k, pre) {
  openModal(pre === 'tahsilat' ? 'Ödeme gir' : 'Hareket ekle', `<form class="form" id="mv-form" novalidate>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Hareket türü</legend>
      <div class="radios">${['tahsilat', 'satis', 'iade', 'odeme'].map((t, i) => `<label class="radio"><input type="radio" name="t" value="${t}" ${(pre ? t === pre : i === 0) ? 'checked' : ''}><span>${MOVE[t].t}</span></label>`).join('')}</div></fieldset>
    <p class="cell-sub" id="mv-help"></p>
    <div class="form-2">
      <div class="field"><label for="mv-a">Tutar (₺) *</label><input class="input" id="mv-a" type="number" inputmode="decimal" min="0.01" step="0.01"><span class="err" id="mv-a-err" hidden></span></div>
      <div class="field"><label for="mv-d">Tarih *</label><input class="input" id="mv-d" type="date" value="${dayKey(Date.now())}" max="${dayKey(Date.now())}"><span class="err" id="mv-d-err" hidden></span></div>
    </div>
    <div class="form-2">
      <div class="field"><label for="mv-desc">Açıklama</label><input class="input" id="mv-desc" maxlength="100" placeholder="Örn. Havale/EFT tahsilatı"></div>
      <div class="field"><label for="mv-doc">Belge no</label><input class="input" id="mv-doc" maxlength="30" placeholder="Örn. FTR-2026-0142"></div>
    </div>
    <div class="form__actions"><button type="button" class="btn btn--ghost" data-close>Vazgeç</button><button type="submit" class="btn">Hareketi kaydet</button></div>
  </form>`, body => {
    const help = () => {
      const t = body.querySelector('input[name=t]:checked').value;
      $('#mv-help', body).textContent = MOVE[t].sign > 0 ? `${MOVE[t].t} bakiyeyi artırır: cari size daha fazla borçlanır.` : `${MOVE[t].t} bakiyeyi azaltır: carinin borcu düşer.`;
    };
    help();
    $('#mv-form', body).addEventListener('change', help);
    $('#mv-form', body).addEventListener('submit', e => {
      e.preventDefault();
      const ok = validateFields(body, [
        ['mv-a', v => Number(v) > 0 && Number(v) < 1e8, 'Sıfırdan büyük bir tutar girin.'],
        ['mv-d', v => !!v && keyToTs(v) <= Date.now(), 'Bugün veya daha önceki bir tarih seçin.']
      ]);
      if (!ok) return;
      const t = body.querySelector('input[name=t]:checked').value;
      const d = $('#mv-d', body).value;
      const at = d === dayKey(Date.now()) ? Date.now() : keyToTs(d) + 12 * 3600000;
      db.moves.unshift({ id: 'm' + db.seq.m++, cariId: k.id, type: t, amount: round2(Number($('#mv-a', body).value)), at, desc: $('#mv-desc', body).value.trim() || MOVE[t].t, doc: $('#mv-doc', body).value.trim() });
      db.moves.sort((a, b) => b.at - a.at);
      save(); closeModal(); toast(`${MOVE[t].t} kaydedildi`); render();
    });
  });
}

function pageCari(id) {
  const k = K(id);
  if (!k) return notFound('Cari hesap bulunamadı', '#/cari', 'Cari hesaplara dön');
  const moves = cariMoves(k.id).sort((a, b) => a.at - b.at);
  let run = 0;
  const rows = moves.map(m => { run = round2(run + MOVE[m.type].sign * m.amount); return { ...m, run }; }).reverse();
  const bal = run;
  const debit = moves.filter(m => MOVE[m.type].sign > 0).reduce((a, m) => a + m.amount, 0);
  const credit = moves.filter(m => MOVE[m.type].sign < 0).reduce((a, m) => a + m.amount, 0);
  const cust = k.customerId ? C(k.customerId) : null;
  return {
    html: ph(esc(k.title), `${esc(k.code)} · ${k.kind === 'pazaryeri' ? 'Pazar yeri carisi' : CARI_TYPES[k.kind] + ' cari'}`, `<button class="btn" id="mv-add">${ico('plus')}Hareket ekle</button>`, crumb('#/cari', 'Cari hesaplar')) +
      `<div class="grid g-kpi">
        <div class="card kpi"><span class="kpi__l">${ico('ledger')}Bakiye</span><span class="kpi__val">${money(Math.abs(bal))}</span><span class="kpi__d">${balTag(bal)}${bal > 0.004 ? ' tahsil edilecek' : bal < -0.004 ? ' ödenecek' : ''}</span></div>
        ${kpi('Toplam borç', 'orders', money0(debit), 'Satış faturası ve ödemeler')}
        ${kpi('Toplam alacak', 'check', money0(credit), 'Tahsilat, iade ve kesintiler')}
        ${kpi('Hareket', 'chart', num(moves.length), moves.length ? `Son: ${fDate(rows[0].at)}` : 'Henüz yok')}
      </div>
      <div class="grid g-2 mt">
        <section class="card"><div class="card__h"><h2>Hesap ekstresi</h2><small>Yeniden eskiye</small></div>
          <div class="card__b--flush">${rows.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Tarih</th><th>Açıklama</th><th class="r">Borç</th><th class="r">Alacak</th><th class="r">Bakiye</th></tr></thead><tbody>
            ${rows.slice(0, 60).map(m => `<tr><td data-l="Tarih">${fDate(m.at)}</td><td class="c-full"><div class="cell-main">${esc(MOVE[m.type].t)}</div><div class="cell-sub">${esc(m.desc)}${m.doc ? ' · ' + esc(m.doc) : ''}</div></td>
              <td class="r" data-l="Borç"><span class="num">${MOVE[m.type].sign > 0 ? money(m.amount) : '—'}</span></td>
              <td class="r" data-l="Alacak"><span class="num">${MOVE[m.type].sign < 0 ? money(m.amount) : '—'}</span></td>
              <td class="r" data-l="Bakiye"><span class="cell-main num">${money(m.run)}</span></td></tr>`).join('')}
            </tbody></table></div>${rows.length > 60 ? `<p class="cell-sub" style="padding:12px 16px">Son 60 hareket gösteriliyor (toplam ${num(rows.length)}).</p>` : ''}` : emptyBox('Hareket yok', 'İlk tahsilatı veya faturayı “Hareket ekle” ile girin.')}</div></section>
        <section class="card" style="align-self:start"><div class="card__h"><h2>Cari bilgileri</h2></div><div class="card__b"><dl class="dl">
          <dt>Cari kodu</dt><dd>${esc(k.code)}</dd><dt>Tür</dt><dd>${k.kind === 'pazaryeri' ? chTag(k.channel) : esc(CARI_TYPES[k.kind])}</dd>
          <dt>Vergi dairesi</dt><dd>${esc(k.taxOffice || '—')}</dd><dt>Vergi no</dt><dd>${esc(k.taxNo || '—')}</dd><dt>Telefon</dt><dd>${esc(k.phone || '—')}</dd><dt>Şehir</dt><dd>${esc(k.city || '—')}</dd>
          ${cust ? `<dt>Müşteri</dt><dd><a class="link" href="#/musteri/${cust.id}">${esc(cust.name)}</a></dd>` : ''}<dt>Açılış</dt><dd>${fDate(k.createdAt)}</dd></dl>
          ${k.kind === 'pazaryeri' ? `<div class="note" style="margin-top:14px">${ico('info')}<span>Teslim edilen ${esc(CH[k.channel].name)} siparişleri otomatik olarak bu cariye işlenir. Hakediş ödemeleri ve komisyon kesintileri haftalık düşülür.</span></div>` : ''}</div></section>
      </div>`,
    mount() { $('#mv-add').addEventListener('click', () => moveDialog(k)); }
  };
}

/* ---------- Raporlar ---------- */
function pageReports() {
  const f = F.rep;
  const gran = f.gran || autoGran();
  const s = stats(RANGE.from, rangeEnd(), f.chs);
  const [pa, pb] = prevRange();
  const p = stats(pa, pb, f.chs);
  const byCh = CH_KEYS.filter(c => f.chs.includes(c)).map(c => {
    const os = s.os.filter(o => o.ch === c), sl = os.filter(isSale), rev = sl.reduce((a, o) => a + o.total, 0);
    return { c, orders: os.length, rev, avg: sl.length ? rev / sl.length : 0, ship: s.shipped.filter(o => o.ch === c).length, units: sl.reduce((a, o) => a + o.items.reduce((x, i) => x + i.qty, 0), 0), fee: rev * (CH[c].fee || 0) };
  });
  const cat = {}, prod = new Map(), city = {}, carrier = {};
  s.sales.forEach(o => {
    o.items.forEach(i => { const pr = P(i.pid); cat[pr.cat] = (cat[pr.cat] || 0) + i.qty * i.price; const r = prod.get(i.pid) || { q: 0, v: 0 }; r.q += i.qty; r.v += i.qty * i.price; prod.set(i.pid, r); });
    const cc = C(o.custId).city; city[cc] = (city[cc] || 0) + o.total;
  });
  s.shipped.forEach(o => { carrier[o.cargo.carrier] = (carrier[o.cargo.carrier] || 0) + 1; });
  const top = [...prod.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 10);
  const stCount = {};
  s.os.forEach(o => { stCount[o.status] = (stCount[o.status] || 0) + 1; });
  const fees = byCh.reduce((a, r) => a + r.fee, 0);
  const chNames = f.chs.length === CH_KEYS.length ? 'tüm kanallarda' : f.chs.map(c => CH[c].name).join(', ') + ' kanalında';
  return {
    html: ph('Raporlar', 'Tarih aralığı ve kanal seçin; kargo, ciro ve ürün kırılımları anında hesaplanır.', `${rangePicker()}<button class="btn btn--ghost" id="r-copy">${ico('copy')}Raporu kopyala</button>`) +
      `<div class="chips" id="r-ch" role="group" aria-label="Kanallar">${CH_KEYS.map(c => `<button class="chip" data-ch="${c}" aria-pressed="${f.chs.includes(c)}"><span class="ch ch--${c}" aria-hidden="true"></span>${CH[c].name}</button>`).join('')}</div>
      <div class="card card__b mt"><p style="font-size:15px;line-height:1.6"><strong>${rangeLabel()}</strong> arasında ${chNames} <strong>${num(s.orders)} sipariş</strong> alındı, <strong>${num(s.shipped.length)} kargo</strong> gönderildi ve <strong>${money0(s.revenue)}</strong> tutarında <strong>${num(s.units)} ürün</strong> satıldı.${fees ? ` Pazar yeri komisyonu tahmini ${money0(fees)}.` : ''}</p></div>
      <div class="grid g-3 mt">
        ${kpi('Ciro', 'money', money0(s.revenue), delta(s.revenue, p.revenue) + ' önceki döneme göre')}
        ${kpi('Sipariş', 'orders', num(s.orders), delta(s.orders, p.orders) + ' önceki döneme göre')}
        ${kpi('Kargo gönderisi', 'truck', num(s.shipped.length), delta(s.shipped.length, p.shipped.length) + ' önceki döneme göre')}
        ${kpi('Satılan ürün', 'box', num(s.units) + ' adet', delta(s.units, p.units) + ' önceki döneme göre')}
        ${kpi('Ortalama sepet', 'chart', money0(s.avg), delta(s.avg, p.avg) + ' önceki döneme göre')}
        ${kpi('İptal ve iade oranı', 'alert', pct(s.badRate), delta(s.badRate, p.badRate, true) + ` · ${num(s.bad)} sipariş`)}
      </div>
      <section class="card mt"><div class="card__h"><h2>Ciro</h2>
        <div><label class="sr-only" for="r-gran">Zaman ölçeği</label><select class="select" id="r-gran" style="width:auto;height:34px">${Object.entries(GRAN_T).map(([k, t]) => `<option value="${k}"${gran === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <div class="card__b">${s.sales.length ? stackChart('ch-rep', { buckets: chartData(gran, f.chs), series: f.chs, metric: 'rev', aria: 'Seçili kanallarda ciro grafiği' }) + `<div class="legend">${f.chs.map(c => `<span class="ch ch--${c}" style="font-weight:600;font-size:12px;color:var(--muted)">${CH[c].name}</span>`).join('')}</div>` : emptyBox('Bu dönemde satış yok', 'Tarih aralığını genişletin veya başka kanal seçin.')}</div></section>
      <section class="card mt"><div class="card__h"><h2>Kanal karşılaştırması</h2></div><div class="card__b--flush"><div class="tbl-wrap"><table class="tbl tbl--cards" id="r-tbl">
        <thead><tr><th>Kanal</th><th class="r">Sipariş</th><th class="r">Kargo</th><th class="r">Satılan adet</th><th class="r">Ciro</th><th class="r">Ortalama sepet</th><th class="r">Pay</th></tr></thead>
        <tbody>${byCh.map(r => `<tr><td class="c-full">${chTag(r.c)}</td><td class="r" data-l="Sipariş"><span class="num">${num(r.orders)}</span></td><td class="r" data-l="Kargo"><span class="num">${num(r.ship)}</span></td><td class="r c-hide"><span class="num">${num(r.units)}</span></td><td class="r" data-l="Ciro"><span class="cell-main num">${money0(r.rev)}</span></td><td class="r c-hide"><span class="num">${money0(r.avg)}</span></td><td class="r" data-l="Pay"><span class="num">${s.revenue ? pct(r.rev / s.revenue) : '—'}</span></td></tr>`).join('')}
        <tr><td class="c-full"><strong>Toplam</strong></td><td class="r" data-l="Sipariş"><strong class="num">${num(s.orders)}</strong></td><td class="r" data-l="Kargo"><strong class="num">${num(s.shipped.length)}</strong></td><td class="r c-hide"><strong class="num">${num(s.units)}</strong></td><td class="r" data-l="Ciro"><strong class="num">${money0(s.revenue)}</strong></td><td class="r c-hide"><strong class="num">${money0(s.avg)}</strong></td><td class="r" data-l="Pay"><strong>100%</strong></td></tr></tbody></table></div></div></section>
      <div class="grid g-2e mt">
        <section class="card"><div class="card__h"><h2>Kategoriye göre ciro</h2></div><div class="card__b">${hbars(Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: CATS[k], v, c: 'var(--copper)' })), money0)}</div></section>
        <section class="card"><div class="card__h"><h2>Şehirlere göre ciro</h2><small>İlk 8</small></div><div class="card__b">${hbars(Object.entries(city).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ label: k, v })), money0)}</div></section>
        <section class="card"><div class="card__h"><h2>Kargo firmaları</h2></div><div class="card__b">${hbars(Object.entries(carrier).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v, c: 'var(--copper)' })), v => num(v) + ' paket')}</div></section>
        <section class="card"><div class="card__h"><h2>Sipariş durumları</h2></div><div class="card__b">${hbars(Object.keys(ST).filter(k => stCount[k]).map(k => ({ html: stTag(k), v: stCount[k] })), v => num(v) + ' sipariş')}</div></section>
      </div>
      <section class="card mt"><div class="card__h"><h2>En çok satan 10 ürün</h2></div><div class="card__b--flush">${top.length ? `<div class="tbl-wrap"><table class="tbl tbl--cards"><thead><tr><th>Ürün</th><th>Kategori</th><th class="r">Adet</th><th class="r">Ciro</th></tr></thead><tbody>
        ${top.map(([pid, r]) => { const x = P(pid); return `<tr data-href="#/urun/${pid}"><td class="c-full"><div class="cell-prod"><img src="${esc(imgSrc(x))}" alt="" width="44" height="44" loading="lazy"><div><a class="cell-main" style="text-decoration:none" href="#/urun/${pid}">${esc(x.name)}</a><div class="cell-sub">${esc(x.sku)}</div></div></div></td><td class="c-hide">${esc(CATS[x.cat])}</td><td class="r" data-l="Adet"><span class="num">${num(r.q)}</span></td><td class="r" data-l="Ciro"><span class="cell-main num">${money0(r.v)}</span></td></tr>`; }).join('')}
        </tbody></table></div>` : emptyBox('Bu dönemde satış yok', 'Tarih aralığını genişletin.')}</div></section>`,
    mount() {
      mountRange(main, 'rp', () => { f.gran = null; render(); });
      $('#r-gran').addEventListener('change', e => { f.gran = e.target.value; render(); });
      $('#r-ch').addEventListener('click', e => {
        const b = e.target.closest('[data-ch]'); if (!b) return;
        const c = b.dataset.ch;
        if (f.chs.includes(c)) { if (f.chs.length === 1) { toast('En az bir kanal seçili kalmalı'); return; } f.chs = f.chs.filter(x => x !== c); }
        else f.chs = CH_KEYS.filter(x => x === c || f.chs.includes(x));
        render();
      });
      $('#r-copy').addEventListener('click', e => {
        const lines = [`Kinetics rapor: ${rangeLabel()}`, `Sipariş\t${s.orders}`, `Kargo gönderisi\t${s.shipped.length}`, `Satılan ürün\t${s.units}`, `Ciro\t${money(s.revenue)}`, `Ortalama sepet\t${money(s.avg)}`, '', 'Kanal\tSipariş\tKargo\tAdet\tCiro', ...byCh.map(r => `${CH[r.c].name}\t${r.orders}\t${r.ship}\t${r.units}\t${money(r.rev)}`), '', 'Ürün\tAdet\tCiro', ...top.map(([pid, r]) => `${P(pid).name}\t${r.q}\t${money(r.v)}`)];
        copyText(lines.join('\n'), e.currentTarget);
      });
      main.addEventListener('click', onRow);
      function onRow(e) { const tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a, button')) location.hash = tr.dataset.href; }
      return () => main.removeEventListener('click', onRow);
    }
  };
}

/* ---------- Pazar yerleri ---------- */
function pageIntegrations() {
  const t0 = startOfDay(Date.now());
  const m30 = Date.now() - 30 * DAY;
  return {
    html: ph('Pazar yerleri', 'Web sitesi, Trendyol, Hepsiburada ve Amazon siparişleri bu panele akar; stok ve fiyat buradan tüm kanallara gönderilir.', `<button class="btn" id="i-all">${ico('sync')}Tümünü eşitle</button>`) +
      `<div class="note">${ico('info')}<span>Web sitesi gerçek bağlantıdır: sitede verilen siparişler buraya düşer, panelde eklenen ürün ve stok siteye yansır. Trendyol, Hepsiburada ve Amazon demo bağlantıdır; “Eşitle” örnek sipariş üretir.</span></div>
      <div class="grid g-2e mt">${MP_KEYS.map(c => {
        const it = db.intg[c];
        const os = db.orders.filter(o => o.ch === c);
        const today = os.filter(o => o.at >= t0).length, wait = os.filter(o => o.status === 'new').length;
        const rev = os.filter(o => isSale(o) && o.at >= m30).reduce((a, o) => a + o.total, 0);
        return `<section class="card intg" style="--c:var(--ch-${c})">
          <div class="intg__h"><span class="intg__logo" aria-hidden="true">${CH[c].mark}</span><div style="min-width:0;flex:1"><h2>${CH[c].name}</h2><p>${esc(CH[c].store)}</p></div>
            <span class="pill ${it.on ? 'pill--ok' : ''}">${it.on ? 'Bağlı' : 'Duraklatıldı'}</span></div>
          <div class="intg__stats"><div><strong class="num">${num(today)}</strong><span>Bugün sipariş</span></div><div><strong class="num">${num(wait)}</strong><span>Onay bekleyen</span></div><div><strong class="num">${money0(rev)}</strong><span>30 gün ciro</span></div></div>
          <div class="grid" style="gap:10px">
            ${[['orders', 'Siparişleri otomatik al'], ['stock', 'Stoğu eşitle'], ['price', 'Fiyatı eşitle']].map(([k, t]) => `<label class="switch"><span>${t}</span><input type="checkbox" data-int="${c}" data-k="${k}" ${it[k] ? 'checked' : ''} ${it.on ? '' : 'disabled'}></label>`).join('')}
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between">
            <span class="cell-sub" style="display:flex;align-items:center;gap:8px">${it.on ? '<span class="dot-live" aria-hidden="true"></span>' : ''}Son eşitleme ${ago(it.lastSync)}</span>
            <span style="display:flex;gap:8px"><button class="btn btn--ghost btn--sm" data-pause="${c}">${it.on ? 'Duraklat' : 'Devam ettir'}</button><button class="btn btn--sm" data-sync="${c}" ${it.on ? '' : 'disabled'}>${ico('sync')}Eşitle</button></span>
          </div>
        </section>`;
      }).join('')}</div>
      <section class="card mt"><div class="card__h"><h2>Eşitleme geçmişi</h2><small>Son 10 işlem</small></div><div class="card__b--flush"><div class="list">${db.syncs.slice(0, 10).map(x => `<div class="list__row"><div class="grow"><div class="cell-main">${chTag(x.ch)}</div><div class="cell-sub">${fDT(x.at)}</div></div><div class="list__end">${x.n ? `<span class="pill pill--new">${x.n} yeni sipariş</span>` : '<span class="pill">Yeni sipariş yok</span>'}</div></div>`).join('')}</div></div></section>`,
    mount() {
      const doSync = (chs, btn) => {
        setBusy(btn, true);
        setTimeout(() => {
          const res = chs.map(c => [c, syncChannel(c)]);
          const n = res.reduce((a, r) => a + r[1], 0);
          toast(chs.length === 1 ? `${CH[chs[0]].name}: ${n ? n + ' yeni sipariş alındı' : 'yeni sipariş yok'}` : n ? `${n} yeni sipariş alındı` : 'Tüm kanallar güncel, yeni sipariş yok');
          render();
        }, 1100);
      };
      $('#i-all').addEventListener('click', e => doSync(MP_KEYS.filter(c => db.intg[c].on), e.currentTarget));
      function onClick(e) {
        const s = e.target.closest('[data-sync]');
        if (s && !s.disabled) { doSync([s.dataset.sync], s); return; }
        const p = e.target.closest('[data-pause]');
        if (p) { const it = db.intg[p.dataset.pause]; it.on = !it.on; save(); toast(`${CH[p.dataset.pause].name} ${it.on ? 'yeniden bağlandı' : 'duraklatıldı'}`); render(); }
      }
      function onChange(e) {
        const t = e.target;
        if (t.dataset.int) { db.intg[t.dataset.int][t.dataset.k] = t.checked; save(); toast(`${CH[t.dataset.int].name}: ${t.closest('label').querySelector('span').textContent.toLocaleLowerCase('tr-TR')} ${t.checked ? 'açık' : 'kapalı'}`); }
      }
      main.addEventListener('click', onClick);
      main.addEventListener('change', onChange);
      return () => { main.removeEventListener('click', onClick); main.removeEventListener('change', onChange); };
    }
  };
}

/* ---------- Ayarlar ---------- */
function pageSettings() {
  const pref = (() => { try { return localStorage.getItem('kp_theme') || 'system'; } catch (e) { return 'system'; } })();
  const car = CARRIERS.includes(store.get('kp_carrier', '')) ? store.get('kp_carrier', '') : CARRIERS[0];
  return {
    html: ph('Ayarlar', 'Görünüm ve kargo tercihleri bu tarayıcıda saklanır.') +
      `<div class="grid g-2e">
        <section class="card"><div class="card__h"><h2>Görünüm</h2></div><div class="card__b form">
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Tema</legend>
            <div class="radios">${[['system', 'Sistem'], ['light', 'Açık'], ['dark', 'Koyu']].map(([k, t]) => `<label class="radio"><input type="radio" name="th" value="${k}" ${pref === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Menü (bilgisayarda)</legend>
            <div class="radios">${[['open', 'Geniş'], ['collapsed', 'Daraltılmış']].map(([k, t]) => `<label class="radio"><input type="radio" name="nv" value="${k}" ${(root.classList.contains('nav-collapsed') ? 'collapsed' : 'open') === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
        </div></section>
        <section class="card"><div class="card__h"><h2>Kargo</h2></div><div class="card__b form">
          <div class="field"><label for="set-car">Web siparişleri için varsayılan kargo firması</label><select class="select" id="set-car">${CARRIERS.map(c => `<option${c === car ? ' selected' : ''}>${c}</option>`).join('')}</select></div>
          <p class="cell-sub">Web sitesinde 3.000 ₺ ve üzeri siparişlerde kargo ücretsizdir; altındaki siparişlerde 89,90 ₺ kargo ücreti alınır.</p>
        </div></section>
        <section class="card"><div class="card__h"><h2>Verileri sıfırla</h2></div><div class="card__b form">
          <p>Panel, örnek satış verisi olmadan açılır. Sıfırlarsanız eklediğiniz ürünler, manuel siparişler ve siteden gelen siparişler dahil tüm değişiklikler silinir; web sitesi de ilk haline döner.</p>
          <div id="reset-box"><button class="btn btn--danger" id="reset-1">Verileri sıfırla</button></div>
        </div></section>
        <section class="card"><div class="card__h"><h2>Hesap</h2></div><div class="card__b"><dl class="dl"><dt>Firma</dt><dd>Kinetics Türkiye</dd><dt>Kullanıcı</dt><dd>Yönetici</dd><dt>Bağlı kanallar</dt><dd>${MP_KEYS.filter(c => db.intg[c].on).map(c => CH[c].name).join(', ') || 'Yok'}</dd></dl></div></section>
      </div>`,
    mount() {
      main.querySelectorAll('input[name=th]').forEach(r => r.addEventListener('change', () => { setTheme(r.value); toast('Tema güncellendi'); }));
      main.querySelectorAll('input[name=nv]').forEach(r => r.addEventListener('change', () => { setCollapsed(r.value === 'collapsed'); toast(r.value === 'collapsed' ? 'Menü daraltıldı' : 'Menü genişletildi'); }));
      $('#set-car').addEventListener('change', e => { store.set('kp_carrier', e.target.value); toast('Varsayılan kargo firması kaydedildi'); });
      $('#reset-1').addEventListener('click', () => {
        $('#reset-box').innerHTML = `<p class="err" style="margin-bottom:10px">Tüm değişiklikler silinecek. Emin misiniz?</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--ghost" id="reset-no">Vazgeç</button><button class="btn btn--copper" id="reset-yes">Evet, sıfırla</button></div>`;
        $('#reset-no').addEventListener('click', () => render());
        $('#reset-yes').addEventListener('click', () => {
          store.del('kp_db');
          try { localStorage.removeItem('kn_site_orders'); } catch (e) { /* yok say */ }
          db = generate(SRC_PRODUCTS);
          save(); publishCatalog();
          Object.values(F).forEach(x => { if (x.sel) x.sel.clear(); if ('page' in x) x.page = 1; });
          toast('Veriler sıfırlandı');
          location.hash = '#/';
          render();
        });
        $('#reset-no').focus();
      });
    }
  };
}

function notFound(title, href, label) {
  return { html: ph(esc(title), 'Kayıt silinmiş veya bağlantı hatalı olabilir.') + `<div class="card">${emptyBox('Aradığınız kayıt yok', 'Listeye dönüp yeniden seçin.', `<a class="btn" href="${href}">${label}</a>`)}</div>`, mount() {} };
}

/* ================= Web sitesi entegrasyonu =================
   Panel ve web sitesi aynı adreste (/panel) çalıştığı için tarayıcı depolamasını paylaşır:
   - 'kn_catalog': panelden eklenen/değiştirilen ürünler ve stok adetleri (site okur)
   - 'kn_site_orders': sitede verilen siparişler (panel okur) */
let BASE = new Map();
let pubT = 0;
const NO_IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#e9e6e2"/><path d="M18 44l10-12 8 9 6-6 8 9z" fill="#c9c4bf"/><circle cx="24" cy="24" r="4" fill="#c9c4bf"/></svg>');
function catalogDirty() { clearTimeout(pubT); pubT = setTimeout(publishCatalog, 120); }
function setStock(p, n) { p.stock = Math.max(0, Math.round(n)); p.touched = true; catalogDirty(); }
function toSiteProduct(p) {
  const w = p.web || {};
  const desc = [];
  const paras = String(w.long || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  if (paras.length) desc.push({ t: 'Ürün Hakkında', p: paras, l: [] });
  if (w.features && w.features.length) desc.push({ t: 'Öne Çıkan Özellikler', p: [], l: w.features });
  const attrs = { Marka: 'Kinetics' };
  if (w.colorName) attrs['Ana Renk'] = w.colorName;
  return { id: p.id, slug: p.slug, name: p.name, cat: p.cat, price: p.price, reg: p.reg || p.price, img: (p.imgs && p.imgs.length) ? p.imgs : [p.img], short: w.short || '', desc, attrs, sku: p.sku, code: w.code || '', hex: w.hex || null, hidden: !!p.hidden, qty: p.stock };
}
function publishCatalog() {
  clearTimeout(pubT);
  if (!db) return true;
  const o = { v: 1, at: Date.now(), added: [], edits: {}, qty: {} };
  for (const p of db.products) {
    if (p.added) { o.added.push(toSiteProduct(p)); continue; }
    const b = BASE.get(p.id); if (!b) continue;
    const e = {};
    if (p.name !== b.name) e.name = p.name;
    if (p.price !== b.price) e.price = p.price;
    if (p.reg !== b.reg) e.reg = p.reg;
    if (!!p.hidden !== b.hidden) e.hidden = !!p.hidden;
    if (Object.keys(e).length) o.edits[p.id] = e;
    if (p.touched) o.qty[p.id] = p.stock;
  }
  const empty = !o.added.length && !Object.keys(o.edits).length && !Object.keys(o.qty).length;
  try {
    if (empty) localStorage.removeItem('kn_catalog'); else localStorage.setItem('kn_catalog', JSON.stringify(o));
    return true;
  } catch (e) {
    toast('Tarayıcı depolaması dolu: son değişiklik web sitesine aktarılamadı. Görselleri küçültün veya demo verisini sıfırlayın.');
    return false;
  }
}
function importSiteOrders() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem('kn_site_orders') || '[]'); } catch (e) { return 0; }
  if (!Array.isArray(list)) return 0;
  const seen = new Set(db.siteSeen);
  let n = 0, changed = false;
  for (const so of list) {
    if (!so || !so.no || seen.has(so.no)) continue;
    seen.add(so.no); db.siteSeen.push(so.no); changed = true;
    const items = (so.items || []).filter(i => P(i.id)).map(i => ({ pid: i.id, qty: Math.max(1, i.qty | 0), price: Number(i.price) || P(i.id).price }));
    if (!items.length) continue;
    const d10 = String(so.tel || '').replace(/\D/g, '').slice(-10);
    let cust = d10.length === 10 ? db.customers.find(c => String(c.phone).replace(/\D/g, '').slice(-10) === d10) : null;
    if (cust && !cust.email && so.email) cust.email = so.email;
    if (!cust) {
      const nm = `${so.name || ''} ${so.surname || ''}`.trim() || 'Web müşterisi';
      cust = { id: 'c' + db.seq.c++, kind: so.invoice ? 'kurumsal' : 'bireysel', name: so.invoice && so.invName ? so.invName : nm, contact: nm, phone: so.tel || '—', email: so.email || '', city: so.city || '—', address: so.invoice && so.invAddr ? so.invAddr : [so.addr, so.district, so.city].filter(Boolean).join(', '), source: 'web', taxNo: so.invoice && so.invTax ? so.invTax : '', createdAt: so.at, notes: [] };
      db.customers.push(cust);
    }
    const subtotal = round2(items.reduce((s, i) => s + i.qty * i.price, 0));
    const o = { id: 'o' + db.seq.o++, no: so.no, ch: 'web', custId: cust.id, at: so.at, items, subtotal, shipping: round2(Math.max(0, (so.total || subtotal) - subtotal)), total: round2(so.total || subtotal), pay: { card: 'Kredi / banka kartı', eft: 'Havale/EFT', cod: 'Kapıda ödeme' }[so.pay] || 'Kredi / banka kartı', status: 'new', cargo: null, cari: null, log: [{ at: so.at, t: 'Web sitesinden sipariş alındı' }] };
    db.orders.push(o);
    for (const it of items) {
      const p = P(it.pid); setStock(p, p.stock - it.qty);
      db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: p.id, type: 'cikis', qty: it.qty, at: so.at, note: `Sipariş ${o.no} (Web sitesi)` });
    }
    n++;
  }
  if (n) { db.orders.sort((a, b) => b.at - a.at); db.intg.web.lastSync = Date.now(); db.syncs.unshift({ ch: 'web', at: Date.now(), n, ok: true }); db.syncs = db.syncs.slice(0, 30); }
  if (changed) save();
  return n;
}
function softRefresh() { if (/^(siparis-ekle|urun-ekle|urun-duzenle)/.test(CUR_PATH)) return; render(); }
window.addEventListener('storage', e => { if (e.key === 'kn_site_orders' && db) { const n = importSiteOrders(); if (n) { toast(`${n} yeni web siparişi alındı`); softRefresh(); } } });
window.addEventListener('focus', () => { if (!db) return; const n = importSiteOrders(); if (n) { toast(`${n} yeni web siparişi alındı`); softRefresh(); } });

/* ================= Satış ekle (WhatsApp, dükkan) ================= */
const PAY_METHODS = [['nakit', 'Nakit'], ['pos', 'Kredi kartı (POS)'], ['eft', 'Havale / EFT'], ['veresiye', 'Daha sonra öde']];
const payLabel = k => (PAY_METHODS.find(m => m[0] === k) || [0, k])[1];
const canCancel = o => ['new', 'prep'].includes(o.status) || (o.manual && o.status === 'done');
function walkinCustomer() {
  let c = C('c-walkin');
  if (!c) { c = { id: 'c-walkin', kind: 'bireysel', name: 'Dükkan müşterisi (kayıtsız)', contact: '', phone: '—', email: '', city: '—', address: '—', source: 'shop', taxNo: '', createdAt: Date.now(), notes: [] }; db.customers.push(c); }
  return c;
}
function recordPayment(o, amount, label) {
  o.paid = round2((o.paid || 0) + amount);
  logOrder(o, `Ödeme alındı: ${money(amount)} (${label})`);
  if (o.cari) db.moves.unshift({ id: 'm' + db.seq.m++, cariId: o.cari, type: 'tahsilat', amount, at: Date.now(), desc: `${label} tahsilatı, sipariş ${o.no}`, doc: o.no });
  save();
}
function createManualOrder(d) {
  const now = Date.now();
  const cust = d.custId === 'c-walkin' ? walkinCustomer() : C(d.custId);
  const items = d.items.map(i => ({ pid: i.pid, qty: i.qty, price: round2(i.price) }));
  const subtotal = round2(items.reduce((s, i) => s + i.qty * i.price, 0));
  const discount = round2(Math.min(d.discount || 0, subtotal));
  const shipping = round2(d.shipFee || 0);
  const total = round2(subtotal - discount + shipping);
  db.seq.man = (db.seq.man || 0) + 1;
  const no = (d.ch === 'wa' ? 'WA-' : 'DK-') + String(db.seq.man).padStart(5, '0');
  const o = { id: 'o' + db.seq.o++, no, ch: d.ch, manual: true, custId: cust.id, at: now, items, subtotal, discount, shipping, total, pay: payLabel(d.method), paid: 0, note: d.note || '', status: d.deliver === 'hand' ? 'done' : 'new', cargo: null, cari: null, log: [{ at: now, t: `Manuel sipariş oluşturuldu (${CH[d.ch].name})` }] };
  if (d.deliver === 'hand') o.log.push({ at: now, t: 'Elden teslim edildi' });
  db.orders.unshift(o);
  for (const it of items) {
    const p = P(it.pid); setStock(p, p.stock - it.qty);
    db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: p.id, type: 'cikis', qty: it.qty, at: now, note: `Satış ${no} (${CH[d.ch].name})` });
  }
  if (d.addr && cust.id !== 'c-walkin' && d.addr !== cust.address) cust.address = d.addr;
  if (cust.id !== 'c-walkin') {
    const k = createCariForCustomer(cust);
    o.cari = k.id;
    db.moves.unshift({ id: 'm' + db.seq.m++, cariId: k.id, type: 'satis', amount: total, at: now, desc: `${CH[d.ch].name} siparişi ${no}`, doc: no });
    logOrder(o, `Cari hesaba işlendi (${k.code})`);
  }
  if (d.paid > 0) recordPayment(o, round2(d.paid), payLabel(d.method));
  save();
  return o;
}
function payDialog(o) {
  const rem = round2(o.total - (o.paid || 0));
  openModal('Ödeme al', `<form class="form" id="pay-form" novalidate>
    <p>${esc(o.no)} için kalan tutar: <strong>${money(rem)}</strong></p>
    <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Ödeme yöntemi</legend>
      <div class="radios">${PAY_METHODS.slice(0, 3).map((m, i) => `<label class="radio"><input type="radio" name="pm" value="${m[0]}" ${i === 0 ? 'checked' : ''}><span>${m[1]}</span></label>`).join('')}</div></fieldset>
    <div class="field"><label for="pay-a">Tutar (₺) *</label><input class="input" id="pay-a" type="number" inputmode="decimal" step="0.01" min="0.01" value="${rem}"><span class="err" id="pay-a-err" hidden></span></div>
    <div class="form__actions"><button type="button" class="btn btn--ghost" data-close>Vazgeç</button><button class="btn" type="submit">Ödemeyi kaydet</button></div></form>`, body => {
    $('#pay-form', body).addEventListener('submit', e => {
      e.preventDefault();
      const a = round2(Number($('#pay-a', body).value));
      if (!(a > 0) || a > rem + 0.004) { const er = $('#pay-a-err', body); er.hidden = false; er.textContent = `Tutar 0’dan büyük ve kalan ${money(rem)} tutarını geçmeyecek biçimde olmalı.`; $('#pay-a', body).setAttribute('aria-invalid', 'true'); $('#pay-a', body).focus(); return; }
      recordPayment(o, a, payLabel(body.querySelector('input[name=pm]:checked').value));
      closeModal(); toast(`${money(a)} ödeme kaydedildi`); render();
    });
  });
}

let MO = null;
function pageManualOrder(q) {
  const pre = q && q.musteri && C(q.musteri) && q.musteri !== 'c-walkin' ? q.musteri : null;
  MO = { ch: 'shop', mode: 'reg', cust: pre, lines: [], method: 'nakit', paid: null, discount: 0, shipFee: 0, deliver: 'hand', addr: '', note: '' };
  const radio = (name, items, cur) => `<div class="radios">${items.map(([v, t]) => `<label class="radio"><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  return {
    html: ph('Satış ekle', 'WhatsApp’tan gelen veya dükkandan yapılan satışı girin. Stok otomatik düşer, ödeme ve müşteri hesabı kaydedilir.', '', crumb('#/siparisler', 'Siparişler')) +
      `<form id="mo-form" class="grid g-2" novalidate>
        <div class="grid" style="align-content:start;min-width:0">
          <div id="mo-err"></div>
          <section class="card"><div class="card__h"><h2>Satış kaynağı</h2></div><div class="card__b"><fieldset class="field" style="border:0;padding:0;margin:0"><legend class="sr-only">Satış kaynağı</legend>${radio('mo-ch', [['shop', 'Dükkan'], ['wa', 'WhatsApp']], 'shop')}</fieldset></div></section>
          <section class="card"><div class="card__h"><h2>Müşteri</h2></div><div class="card__b form">
            <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="sr-only">Müşteri türü</legend>${radio('mo-mode', [['reg', 'Kayıtlı müşteri'], ['new', 'Yeni müşteri'], ['walk', 'Kayıtsız']], 'reg')}</fieldset>
            <div id="mo-pane-reg"><div class="field"><label for="mo-cq">Müşteri ara</label><input class="input" id="mo-cq" type="search" autocomplete="off" placeholder="Ad, telefon veya şehir yazın"></div><div id="mo-cres" class="mo-res"></div><div id="mo-csel"></div></div>
            <div id="mo-pane-new" hidden><div class="form-2">
              <div class="field"><label for="mo-n-name">Ad soyad / salon adı *</label><input class="input" id="mo-n-name" maxlength="80" autocomplete="off"><span class="err" id="mo-n-name-err" hidden></span></div>
              <div class="field"><label for="mo-n-phone">Telefon *</label><input class="input" id="mo-n-phone" type="tel" inputmode="tel" placeholder="0532 123 45 67"><span class="err" id="mo-n-phone-err" hidden></span></div>
              <div class="field"><label for="mo-n-city">Şehir</label><select class="select" id="mo-n-city">${CITY_NAMES.map(x => `<option${x === 'İstanbul' ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
            </div></div>
            <p id="mo-pane-walk" class="cell-sub" hidden>Müşteri kaydı açılmaz. Yalnızca dükkanda elden teslim edilen ve tamamı ödenen satışlar için kullanılır.</p>
          </div></section>
          <section class="card"><div class="card__h"><h2>Ürünler</h2><small id="mo-count"></small></div><div class="card__b">
            <div class="field"><label for="mo-pq">Ürün ara</label><input class="input" id="mo-pq" type="search" autocomplete="off" placeholder="Ürün adı, renk kodu veya SKU"></div>
            <div id="mo-pres" class="mo-res"></div>
            <div id="mo-lines" class="mo-lines"></div>
          </div></section>
          <section class="card"><div class="card__h"><h2>Teslimat</h2></div><div class="card__b form">
            <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="sr-only">Teslimat</legend>${radio('mo-del', [['hand', 'Elden teslim edildi'], ['ship', 'Kargoyla gönderilecek']], 'hand')}</fieldset>
            <div class="field" id="mo-addr-f" hidden><label for="mo-addr">Teslimat adresi *</label><textarea class="input" id="mo-addr" maxlength="240" placeholder="Mahalle, sokak, bina, daire, ilçe / il"></textarea><span class="err" id="mo-addr-err" hidden></span></div>
            <div class="field"><label for="mo-note">Not (isteğe bağlı)</label><input class="input" id="mo-note" maxlength="160" placeholder="Örn. WhatsApp’tan sipariş, kapıda ödeme istemedi"></div>
          </div></section>
        </div>
        <div class="grid" style="align-content:start;min-width:0"><section class="card mo-sum"><div class="card__h"><h2>Özet ve ödeme</h2></div><div class="card__b form">
          <div class="totals" style="padding:0;border:0"><div><span>Ara toplam</span><span class="num" id="mo-sub">${money(0)}</span></div></div>
          <div class="form-2">
            <div class="field"><label for="mo-disc">İndirim (₺)</label><input class="input" id="mo-disc" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></div>
            <div class="field"><label for="mo-ship">Kargo ücreti (₺)</label><input class="input" id="mo-ship" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></div>
          </div>
          <div class="totals" style="padding:0;border:0"><div class="big"><span>Toplam</span><span class="num" id="mo-tot">${money(0)}</span></div></div>
          <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="lbl" style="margin-bottom:6px">Ödeme yöntemi</legend>${radio('mo-pay', PAY_METHODS, 'nakit')}</fieldset>
          <div class="field"><label for="mo-paid">Alınan ödeme (₺)</label><input class="input" id="mo-paid" type="number" inputmode="decimal" min="0" step="0.01"><span class="cell-sub" id="mo-rem"></span><span class="err" id="mo-paid-err" hidden></span></div>
          <button class="btn" type="submit" id="mo-submit">Siparişi kaydet</button>
        </div></section></div>
      </form>`,
    mount() {
      const f = $('#mo-form');
      const sub = () => round2(MO.lines.reduce((s, l) => s + l.qty * l.price, 0));
      const tot = () => round2(Math.max(0, sub() - Math.min(MO.discount, sub())) + MO.shipFee);
      const drawSum = () => {
        $('#mo-sub').textContent = money(sub()); $('#mo-tot').textContent = money(tot());
        const pd = $('#mo-paid');
        if (MO.method === 'veresiye') { pd.value = '0'; pd.disabled = true; MO.paid = 0; }
        else { pd.disabled = false; if (MO.paid == null) pd.value = tot() ? String(tot()) : ''; }
        const paid = MO.method === 'veresiye' ? 0 : (MO.paid == null ? tot() : MO.paid);
        const rem = round2(tot() - paid);
        $('#mo-rem').textContent = !tot() ? '' : rem > 0.004 ? `Kalan ${money(rem)} cari hesaba borç yazılır.` : rem < -0.004 ? '' : 'Tamamı ödendi.';
        $('#mo-count').textContent = MO.lines.length ? `${num(MO.lines.reduce((s, l) => s + l.qty, 0))} ürün` : '';
      };
      const drawLines = () => {
        $('#mo-lines').innerHTML = MO.lines.length ? MO.lines.map(l => { const p = P(l.pid); return `<div class="mo-line" data-l="${p.id}">
          <img src="${esc(imgSrc(p))}" alt="" width="44" height="44">
          <div class="mo-line__n"><div class="cell-main">${esc(p.name)}</div><div class="cell-sub">${esc(p.sku)} · stokta ${num(p.stock)} adet</div></div>
          <button type="button" class="icon-btn" data-lrm="${p.id}" aria-label="${esc(p.name)} satırını kaldır"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
          <label class="mo-line__f">Adet<input class="input" type="number" inputmode="numeric" min="1" max="${p.stock}" step="1" value="${l.qty}" data-mq="${p.id}" aria-label="${esc(p.name)} adedi"></label>
          <label class="mo-line__f">Birim fiyat (₺)<input class="input" type="number" inputmode="decimal" min="0" step="0.01" value="${l.price}" data-mp="${p.id}" aria-label="${esc(p.name)} birim fiyatı"></label>
          <div class="mo-line__t"><span class="cell-sub">Satır toplamı</span><strong class="num" data-lt="${p.id}">${money(l.qty * l.price)}</strong></div></div>`; }).join('')
          : '<p class="cell-sub" style="margin-top:12px">Henüz ürün eklenmedi. Yukarıdan arayıp ekleyin.</p>';
        drawSum();
      };
      const drawProd = () => {
        const q = norm($('#mo-pq').value);
        const box = $('#mo-pres');
        if (q.length < 2) { box.innerHTML = ''; return; }
        const rs = db.products.filter(p => norm(p.name + ' ' + p.sku).includes(q)).slice(0, 8);
        box.innerHTML = rs.length ? rs.map(p => `<button type="button" class="mo-res__row" data-padd="${p.id}" ${p.stock > 0 ? '' : 'disabled'}><img src="${esc(imgSrc(p))}" alt="" width="36" height="36"><span class="mo-res__t"><span class="cell-main">${esc(p.name)}</span><span class="cell-sub">${esc(p.sku)} · ${money(p.price)}</span></span><span class="pill pill--${p.stock > 0 ? (stockState(p) === 'ok' ? 'ok' : 'warn') : 'bad'}">${p.stock > 0 ? num(p.stock) + ' adet' : 'Tükendi'}</span></button>`).join('') : '<p class="cell-sub">Eşleşen ürün yok.</p>';
      };
      const drawCust = () => {
        const q = norm($('#mo-cq').value);
        const box = $('#mo-cres');
        if (q.length < 2) { box.innerHTML = ''; return; }
        const rs = db.customers.filter(c => c.id !== 'c-walkin' && norm(c.name + ' ' + c.phone + ' ' + c.city).includes(q)).slice(0, 6);
        box.innerHTML = rs.length ? rs.map(c => `<button type="button" class="mo-res__row" data-csel="${c.id}"><span class="mo-res__t"><span class="cell-main">${esc(c.name)}</span><span class="cell-sub">${esc(c.phone)} · ${esc(c.city)}</span></span></button>`).join('') : '<p class="cell-sub">Eşleşen müşteri yok. “Yeni müşteri” seçeneğini kullanın.</p>';
      };
      const drawSel = () => {
        $('#mo-csel').innerHTML = MO.cust ? `<div class="mo-chosen"><div><div class="cell-main">${esc(C(MO.cust).name)}</div><div class="cell-sub">${esc(C(MO.cust).phone)} · ${esc(C(MO.cust).city)}</div></div><button type="button" class="link" data-cclear>Değiştir</button></div>` : '';
      };
      const setMode = m => {
        MO.mode = m;
        $('#mo-pane-reg').hidden = m !== 'reg'; $('#mo-pane-new').hidden = m !== 'new'; $('#mo-pane-walk').hidden = m !== 'walk';
      };
      const setDeliver = d => {
        MO.deliver = d; $('#mo-addr-f').hidden = d !== 'ship';
        if (d === 'ship' && !$('#mo-addr').value && MO.mode === 'reg' && MO.cust) $('#mo-addr').value = C(MO.cust).address || '';
      };
      f.addEventListener('change', e => {
        const t = e.target;
        if (t.name === 'mo-ch') { MO.ch = t.value; if (t.value === 'wa' && MO.deliver === 'hand' && !MO.lines.length) { f.querySelector('input[name=mo-del][value=ship]').checked = true; setDeliver('ship'); } }
        else if (t.name === 'mo-mode') setMode(t.value);
        else if (t.name === 'mo-del') setDeliver(t.value);
        else if (t.name === 'mo-pay') { MO.method = t.value; MO.paid = null; drawSum(); }
      });
      f.addEventListener('input', e => {
        const t = e.target;
        if (t.id === 'mo-cq') drawCust();
        else if (t.id === 'mo-pq') drawProd();
        else if (t.id === 'mo-disc') { MO.discount = Math.max(0, Number(t.value) || 0); drawSum(); }
        else if (t.id === 'mo-ship') { MO.shipFee = Math.max(0, Number(t.value) || 0); drawSum(); }
        else if (t.id === 'mo-paid') { MO.paid = t.value === '' ? 0 : Math.max(0, Number(t.value) || 0); drawSum(); }
        else if (t.dataset.mq) { const l = MO.lines.find(x => x.pid === +t.dataset.mq); l.qty = Math.max(0, Math.floor(Number(t.value) || 0)); const c = $(`[data-lt="${l.pid}"]`); c.textContent = money(l.qty * l.price); MO.paid = null; drawSum(); }
        else if (t.dataset.mp) { const l = MO.lines.find(x => x.pid === +t.dataset.mp); l.price = Math.max(0, Number(t.value) || 0); const c = $(`[data-lt="${l.pid}"]`); c.textContent = money(l.qty * l.price); MO.paid = null; drawSum(); }
      });
      f.addEventListener('click', e => {
        const t = e.target;
        const pa = t.closest('[data-padd]');
        if (pa) {
          const p = P(Number(pa.dataset.padd)); const ex = MO.lines.find(l => l.pid === p.id);
          if (ex) { if (ex.qty < p.stock) ex.qty++; else toast(`Stokta ${num(p.stock)} adet var`); } else MO.lines.push({ pid: p.id, qty: 1, price: p.price });
          MO.paid = null; $('#mo-pq').value = ''; $('#mo-pres').innerHTML = ''; drawLines(); return;
        }
        const rm = t.closest('[data-lrm]');
        if (rm) { MO.lines = MO.lines.filter(l => l.pid !== +rm.dataset.lrm); MO.paid = null; drawLines(); return; }
        const cs = t.closest('[data-csel]');
        if (cs) { MO.cust = cs.dataset.csel; $('#mo-cq').value = ''; $('#mo-cres').innerHTML = ''; drawSel(); if (MO.deliver === 'ship') $('#mo-addr').value = C(MO.cust).address || ''; return; }
        if (t.closest('[data-cclear]')) { MO.cust = null; drawSel(); $('#mo-cq').focus(); }
      });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const errs = [];
        const need = (ok, id, msg) => { if (!ok) errs.push([id, msg]); };
        const lines = MO.lines.filter(l => l.qty > 0);
        need(lines.length > 0, 'mo-pq', 'En az bir ürün ekleyin.');
        lines.forEach(l => { const p = P(l.pid); need(l.qty <= p.stock, 'mo-pq', `${p.name}: stokta ${num(p.stock)} adet var, ${num(l.qty)} adet girilemez.`); need(l.price >= 0, 'mo-pq', `${p.name}: birim fiyat geçersiz.`); });
        let custId = null;
        if (MO.mode === 'reg') { need(!!MO.cust, 'mo-cq', 'Müşteri seçin veya “Yeni müşteri” / “Kayıtsız” seçeneğini kullanın.'); custId = MO.cust; }
        if (MO.mode === 'new') {
          need($('#mo-n-name').value.trim().length >= 3, 'mo-n-name', 'En az 3 karakterlik bir ad girin.');
          need(rePhone($('#mo-n-phone').value.trim()), 'mo-n-phone', 'Telefonu 05XX XXX XX XX biçiminde girin.');
        }
        const total = tot();
        const paid = MO.method === 'veresiye' ? 0 : (MO.paid == null ? total : MO.paid);
        need(paid <= total + 0.004, 'mo-paid', `Alınan ödeme toplamdan (${money(total)}) fazla olamaz.`);
        if (MO.mode === 'walk') {
          need(MO.deliver === 'hand', 'mo-del', 'Kayıtsız müşteriye kargo gönderilemez; müşteriyi seçin veya ekleyin.');
          need(total - paid <= 0.004, 'mo-paid', 'Kayıtsız müşteri için ödeme tam alınmalı; veresiye için müşteri kaydı gerekir.');
        }
        if (MO.deliver === 'ship') need($('#mo-addr').value.trim().length >= 10, 'mo-addr', 'Kargo için açık adresi en az 10 karakter olarak yazın.');
        const box = $('#mo-err');
        if (errs.length) {
          box.innerHTML = `<div class="err-summary" role="alert" tabindex="-1"><h2>${errs.length} noktayı düzeltin</h2><ul>${errs.map(([id, m]) => `<li><a href="#" data-goto="${id}">${esc(m)}</a></li>`).join('')}</ul></div>`;
          $$('[data-goto]', box).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); const el = document.getElementById(a.dataset.goto) || f.querySelector(`[name=${a.dataset.goto}]`); if (el) el.focus(); }));
          $('.err-summary', box).focus(); window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        box.innerHTML = '';
        if (MO.mode === 'new') {
          const nm = $('#mo-n-name').value.trim();
          const nc = { id: 'c' + db.seq.c++, kind: 'bireysel', name: nm, contact: nm, phone: $('#mo-n-phone').value.trim(), email: '', city: $('#mo-n-city').value, address: $('#mo-addr').value.trim() || $('#mo-n-city').value, source: MO.ch, taxNo: '', createdAt: Date.now(), notes: [] };
          db.customers.push(nc); custId = nc.id;
        }
        if (MO.mode === 'walk') custId = 'c-walkin';
        const o = createManualOrder({ ch: MO.ch, custId, items: lines.map(l => ({ pid: l.pid, qty: l.qty, price: l.price })), discount: MO.discount, shipFee: MO.shipFee, method: MO.method, paid, deliver: MO.deliver, addr: MO.deliver === 'ship' ? $('#mo-addr').value.trim() : '', note: $('#mo-note').value.trim() });
        toast(`${o.no} kaydedildi, stok düşüldü`);
        location.hash = '#/siparis/' + o.id;
      });
      drawLines(); drawSel(); setMode('reg'); setDeliver('hand');
    }
  };
}

/* ================= Ürün ekleme ve düzenleme ================= */
const POLISH_CATS = new Set(['kalici-oje', 'gunluk-oje', 'biobased']);
function compressImage(file) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) { rej(new Error('Yalnızca görsel dosyası seçin.')); return; }
    if (file.size > 12 * 1024 * 1024) { rej(new Error('Görsel 12 MB’tan büyük olamaz.')); return; }
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('Görsel okunamadı.'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('Görsel açılamadı.'));
      im.onload = () => {
        const sc = Math.min(1, 800 / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * sc)), h = Math.max(1, Math.round(im.height * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        res(c.toDataURL('image/jpeg', .74));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function slugify(s) { return norm(s).replace(/#/g, '').replace(/ +/g, '-').slice(0, 60) || 'urun'; }

let PF = null;
function pageProductForm(idStr) {
  const edit = idStr != null ? P(Number(idStr)) : null;
  if (idStr != null && !edit) return notFound('Ürün bulunamadı', '#/stok', 'Stoğa dön');
  const locked = !!edit && !edit.added;
  const w = (edit && edit.web) || {};
  PF = { imgs: edit && edit.added ? [...(edit.imgs || [])] : [] };
  const v = (x, d = '') => esc(x == null || x === '' ? d : x);
  return {
    html: ph(edit ? 'Ürünü düzenle' : 'Yeni ürün', edit ? esc(edit.name) : 'Eklenen ürün kaydedilince web sitesinde de görünür. Stok bu panelden yönetilir.', '', crumb(edit ? '#/urun/' + edit.id : '#/stok', edit ? 'Ürün' : 'Stok')) +
      `<form id="pf-form" novalidate class="grid g-2">
        <div class="grid" style="align-content:start;min-width:0">
          <div id="pf-err"></div>
          ${locked ? `<div class="note">${ico('info')}<span>Bu ürün Kinetics kataloğundan geldi. Ad, fiyat, kritik stok seviyesi ve web yayın durumunu değiştirebilirsiniz; kategori ve görseller sabittir.</span></div>` : ''}
          <section class="card"><div class="card__h"><h2>Ürün bilgileri</h2></div><div class="card__b form">
            <div class="field"><label for="pf-name">Ürün adı *</label><input class="input" id="pf-name" maxlength="120" value="${v(edit && edit.name)}" autocomplete="off"><span class="err" id="pf-name-err" hidden></span></div>
            <div class="form-2">
              <div class="field"><label for="pf-cat">Kategori *</label><select class="select" id="pf-cat" ${locked ? 'disabled' : ''}><option value="">Seçin</option>${Object.entries(CATS).map(([k, t]) => `<option value="${k}" ${edit && edit.cat === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><span class="err" id="pf-cat-err" hidden></span></div>
              <div class="field"><label for="pf-sku">Stok kodu (SKU)</label><input class="input" id="pf-sku" maxlength="30" value="${v(edit && edit.sku)}" placeholder="Boş bırakılırsa otomatik" ${locked ? 'disabled' : ''}><span class="err" id="pf-sku-err" hidden></span></div>
            </div>
            <div class="field"><label for="pf-short">Kısa açıklama *</label><textarea class="input" id="pf-short" maxlength="240" ${locked ? 'disabled' : ''} placeholder="Ürün sayfasının üstünde görünen 1-2 cümle">${v(w.short)}</textarea><span class="err" id="pf-short-err" hidden></span></div>
            <div class="field"><label for="pf-long">Ayrıntılı açıklama</label><textarea class="input" id="pf-long" maxlength="2000" ${locked ? 'disabled' : ''} placeholder="Ürün hakkında paragraflar. Boş satırla paragraf ayırın.">${v(w.long)}</textarea></div>
            <div class="field"><label for="pf-feat">Öne çıkan özellikler</label><textarea class="input" id="pf-feat" maxlength="1200" ${locked ? 'disabled' : ''} placeholder="Her satıra bir özellik yazın">${esc((w.features || []).join('\n'))}</textarea></div>
            <div id="pf-color" ${edit && POLISH_CATS.has(edit.cat) ? '' : 'hidden'}><div class="form-2">
              <div class="field"><label for="pf-colname">Ana renk</label><input class="input" id="pf-colname" maxlength="30" value="${v(w.colorName)}" placeholder="Örn. Kırmızı" ${locked ? 'disabled' : ''}></div>
              <div class="field"><label for="pf-code">Renk numarası</label><input class="input" id="pf-code" maxlength="6" inputmode="numeric" value="${v(w.code)}" placeholder="Örn. 688" ${locked ? 'disabled' : ''}></div>
              <div class="field"><label for="pf-hex">Renk örneği</label><input class="input" id="pf-hex" type="color" value="${v(w.hex, '#a2552a')}" ${locked ? 'disabled' : ''} style="padding:4px"></div>
            </div></div>
          </div></section>
          <section class="card"><div class="card__h"><h2>Görseller</h2><small>${locked ? 'Katalog görseli' : 'En fazla 3, ilki ana görsel'}</small></div><div class="card__b">
            ${locked ? `<img src="${esc(imgSrc(edit))}" alt="" width="120" height="120" style="width:120px;height:120px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:8px">` : `<div class="field"><label for="pf-img">Görsel seçin *</label><input class="input" id="pf-img" type="file" accept="image/*" multiple style="height:auto;padding:8px"><span class="cell-sub">Görseller tarayıcıda 800 piksele küçültülür. Beyaz zeminli, ürünü tam gösteren fotoğraflar en iyi sonucu verir.</span><span class="err" id="pf-img-err" hidden></span></div><div id="pf-imgs" class="pf-imgs"></div>`}
          </div></section>
        </div>
        <div class="grid" style="align-content:start;min-width:0"><section class="card"><div class="card__h"><h2>Fiyat ve stok</h2></div><div class="card__b form">
          <div class="field"><label for="pf-price">Satış fiyatı (₺) *</label><input class="input" id="pf-price" type="number" inputmode="decimal" min="0.01" step="0.01" value="${v(edit && edit.price)}"><span class="err" id="pf-price-err" hidden></span></div>
          <div class="field"><label for="pf-reg">İndirim öncesi fiyat (₺)</label><input class="input" id="pf-reg" type="number" inputmode="decimal" min="0.01" step="0.01" value="${edit && edit.reg > edit.price ? v(edit.reg) : ''}" placeholder="İndirim yoksa boş bırakın"><span class="err" id="pf-reg-err" hidden></span></div>
          ${edit ? `<div class="field"><span class="lbl">Stok</span><span class="cell-main">${num(edit.stock)} adet</span><span class="cell-sub">Stoğu ürün sayfasındaki “Stok güncelle” ile değiştirin.</span></div>` : `<div class="field"><label for="pf-stock">Başlangıç stoğu (adet) *</label><input class="input" id="pf-stock" type="number" inputmode="numeric" min="0" step="1" value="0"><span class="err" id="pf-stock-err" hidden></span></div>`}
          <div class="field"><label for="pf-min">Kritik stok seviyesi</label><input class="input" id="pf-min" type="number" inputmode="numeric" min="0" step="1" value="${edit ? edit.min : 5}"></div>
          <label class="switch"><span>Web sitesinde yayınla</span><input type="checkbox" id="pf-pub" ${!edit || !edit.hidden ? 'checked' : ''}></label>
          <button class="btn" type="submit" id="pf-submit">${edit ? 'Değişiklikleri kaydet' : 'Ürünü ekle'}</button>
        </div></section></div>
      </form>`,
    mount() {
      const f = $('#pf-form');
      const drawImgs = () => {
        const box = $('#pf-imgs'); if (!box) return;
        box.innerHTML = PF.imgs.map((s, i) => `<div class="pf-img"><img src="${esc(s)}" alt="Görsel ${i + 1}" width="96" height="96"><button type="button" class="icon-btn" data-irm="${i}" aria-label="${i + 1}. görseli kaldır"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>${i === 0 ? '<span class="pill pill--ok">Ana görsel</span>' : ''}</div>`).join('');
      };
      drawImgs();
      $('#pf-cat').addEventListener('change', e => { $('#pf-color').hidden = !POLISH_CATS.has(e.target.value); });
      const fi = $('#pf-img');
      if (fi) fi.addEventListener('change', async () => {
        const er = $('#pf-img-err'); er.hidden = true;
        const files = [...fi.files];
        for (const file of files) {
          if (PF.imgs.length >= 3) { er.hidden = false; er.textContent = 'En fazla 3 görsel eklenebilir.'; break; }
          try { PF.imgs.push(await compressImage(file)); } catch (e) { er.hidden = false; er.textContent = e.message; }
        }
        fi.value = ''; drawImgs();
      });
      f.addEventListener('click', e => { const r = e.target.closest('[data-irm]'); if (r) { PF.imgs.splice(Number(r.dataset.irm), 1); drawImgs(); } });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const val = id => ($('#' + id) || { value: '' }).value.trim();
        const rules = [
          ['pf-name', x => x.length >= 3, 'Ürün adını en az 3 karakter olarak yazın.'],
          ['pf-price', x => Number(x) > 0, 'Satış fiyatı 0’dan büyük olmalı.'],
          ['pf-reg', x => !x || Number(x) >= Number(val('pf-price')), 'İndirim öncesi fiyat satış fiyatından küçük olamaz.']
        ];
        if (!locked) {
          rules.push(['pf-cat', x => !!x, 'Kategori seçin.'], ['pf-short', x => x.length >= 10, 'Kısa açıklamayı en az 10 karakter yazın.']);
          const sku = val('pf-sku');
          rules.push(['pf-sku', x => !x || !db.products.some(p => p.sku.toLowerCase() === x.toLowerCase() && (!edit || p.id !== edit.id)), 'Bu stok kodu başka bir üründe kullanılıyor.']);
        }
        if (!edit) rules.push(['pf-stock', x => /^\d+$/.test(x), 'Başlangıç stoğunu tam sayı olarak girin (0 olabilir).']);
        const ok = validateFields(f, rules);
        if (!ok) return;
        if (!locked && !PF.imgs.length) { const er = $('#pf-img-err'); er.hidden = false; er.textContent = 'En az bir görsel ekleyin.'; $('#pf-img').focus(); return; }
        const price = round2(Number(val('pf-price')));
        const reg = val('pf-reg') ? round2(Number(val('pf-reg'))) : price;
        const min = Math.max(0, Math.floor(Number(val('pf-min')) || 0));
        const hidden = !$('#pf-pub').checked;
        const code = val('pf-code');
        const webData = () => ({ short: val('pf-short'), long: val('pf-long'), features: val('pf-feat').split('\n').map(s => s.trim()).filter(Boolean), colorName: val('pf-colname'), code, hex: code ? val('pf-hex') : '' });
        if (edit) {
          edit.name = val('pf-name'); edit.price = price; edit.reg = reg; edit.min = min; edit.hidden = hidden;
          if (edit.added) {
            edit.sku = val('pf-sku') || edit.sku; edit.cat = $('#pf-cat').value; edit.web = webData();
            edit.imgs = [...PF.imgs]; edit.img = PF.imgs[0];
          }
          save(); if (!publishCatalog()) return;
          toast('Ürün güncellendi' + (hidden ? ', web sitesinde gizli' : ', web sitesinde de güncellendi'));
          location.hash = '#/urun/' + edit.id; return;
        }
        const id = Math.max(...db.products.map(p => p.id), 9000000) + 1;
        const stock = Math.floor(Number(val('pf-stock')));
        const p = { id, slug: slugify(val('pf-name')) + '-' + id, sku: val('pf-sku') || 'KN-' + id, name: val('pf-name'), cat: $('#pf-cat').value, price, reg, img: PF.imgs[0], imgs: [...PF.imgs], hidden, stock, min, added: true, touched: true, web: webData() };
        db.products.push(p);
        if (stock > 0) db.stockMoves.unshift({ id: 's' + db.seq.m++, pid: id, type: 'giris', qty: stock, at: Date.now(), note: 'İlk stok girişi (yeni ürün)' });
        save();
        if (!publishCatalog()) { db.products.pop(); save(); return; }
        toast(hidden ? 'Ürün eklendi, web sitesinde gizli' : 'Ürün eklendi ve web sitesinde yayında');
        location.hash = '#/urun/' + id;
      });
    }
  };
}
function deleteProductDialog(p) {
  const used = db.orders.filter(o => o.items.some(i => i.pid === p.id)).length;
  if (used) { openModal('Ürün silinemez', `<p>Bu ürün ${num(used)} siparişte yer alıyor. Geçmiş kayıtlar bozulmasın diye silinemez. Bunun yerine “Web sitesinde yayınla” seçeneğini kapatarak siteden kaldırabilirsiniz.</p><div class="form__actions" style="margin-top:16px"><button class="btn" data-close>Tamam</button></div>`); return; }
  openModal('Ürünü sil', `<p><strong>${esc(p.name)}</strong> hem panelden hem web sitesinden kalıcı olarak silinecek.</p><div class="form__actions" style="margin-top:18px"><button class="btn btn--ghost" data-close>Vazgeç</button><button class="btn btn--copper" id="cf-del">Ürünü sil</button></div>`, b => {
    $('#cf-del', b).addEventListener('click', () => {
      db.products = db.products.filter(x => x.id !== p.id); db.stockMoves = db.stockMoves.filter(m => m.pid !== p.id);
      save(); publishCatalog(); closeModal(); toast('Ürün silindi'); location.hash = '#/stok';
    });
  });
}

/* ================= Yönlendirici ================= */
const ROUTES = [
  [/^$/, () => pageDashboard(), ''],
  [/^siparisler$/, (m, q) => pageOrders(q), 'siparisler'],
  [/^siparis-ekle$/, (m, q) => pageManualOrder(q), 'siparis-ekle'],
  [/^siparis\/([\w-]+)$/, m => pageOrder(m[1]), 'siparisler'],
  [/^kargo$/, () => pageCargo(), 'kargo'],
  [/^stok$/, (m, q) => pageStock(q), 'stok'],
  [/^urun-ekle$/, () => pageProductForm(null), 'urun-ekle'],
  [/^urun-duzenle\/(\d+)$/, m => pageProductForm(m[1]), 'stok'],
  [/^urun\/(\d+)$/, m => pageProduct(m[1]), 'stok'],
  [/^musteriler$/, () => pageCustomers(), 'musteriler'],
  [/^musteri\/([\w-]+)$/, (m, q) => pageCustomer(m[1], q), 'musteriler'],
  [/^cari$/, (m, q) => pageCaris(q), 'cari'],
  [/^cari\/([\w-]+)$/, m => pageCari(m[1]), 'cari'],
  [/^raporlar$/, () => pageReports(), 'raporlar'],
  [/^entegrasyonlar$/, () => pageIntegrations(), 'entegrasyonlar'],
  [/^ayarlar$/, () => pageSettings(), 'ayarlar']
];
const TITLES = { '': 'Genel bakış', siparisler: 'Siparişler', kargo: 'Kargo', stok: 'Stok', musteriler: 'Müşteriler', cari: 'Cari hesaplar', raporlar: 'Raporlar', entegrasyonlar: 'Pazar yerleri', ayarlar: 'Ayarlar' };
let lastPath = null;
let consumedQuery = '';
function render() {
  const raw = (location.hash || '#/').replace(/^#\/?/, '');
  const [pathRaw, qs] = raw.split('?');
  const path = decodeURIComponent(pathRaw || '').replace(/\/$/, '');
  const query = {};
  /* Sorgu yalnızca hash değiştiğinde uygulanır; aynı sayfada yeniden çizimde filtreyi ezmesin */
  if (qs && raw !== consumedQuery) { new URLSearchParams(qs).forEach((v, k) => { query[k] = v; }); consumedQuery = raw; }
  CUR_PATH = path;
  trackNav();
  let route = ROUTES.find(r => r[0].test(path));
  let m = route ? path.match(route[0]) : null;
  if (pageCleanup) { pageCleanup(); pageCleanup = null; }
  charts.clear();
  hideTip();
  let page;
  try {
    page = route ? route[1](m, query) : notFound('Sayfa bulunamadı', '#/', 'Genel bakışa dön');
  } catch (err) {
    console.error(err);
    page = notFound('Sayfa açılamadı', '#/', 'Genel bakışa dön');
  }
  const navKey = route ? route[2] : '';
  const changed = lastPath !== path;
  main.innerHTML = `<div class="page">${page.html}</div>`;
  if (!changed) main.firstElementChild.style.animation = 'none';
  renderNav(navKey);
  const r = page.mount ? page.mount() : null;
  if (typeof r === 'function') pageCleanup = r;
  charts.forEach((_, id) => { const el = document.getElementById(id); if (el) drawStack(el); });
  const h1 = $('h1', main);
  document.title = (h1 ? h1.textContent : TITLES[navKey] || 'Panel') + ' · Kinetics Panel';
  if (changed) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  lastPath = path;
}
window.addEventListener('hashchange', () => { consumedQuery = ''; render(); });

/* ================= Başlat ================= */
let SRC_PRODUCTS = [];
/* Kayıtlı veriyi yükledikten sonra: eklenen ürünlerin görselleri 'kn_catalog'dan geri alınır, kargo firmaları yeni listeye uydurulur */
function restoreAdded() {
  let cat = null;
  try { cat = JSON.parse(localStorage.getItem('kn_catalog') || 'null'); } catch (e) { cat = null; }
  const by = new Map(((cat && cat.added) || []).map(a => [a.id, a]));
  for (const p of db.products) if (p.added) { const a = by.get(p.id); p.imgs = a ? a.img : []; p.img = p.imgs[0] || ''; }
}
function normalizeDb() {
  db.siteSeen = db.siteSeen || []; db.seq.man = db.seq.man || 0;
  /* katalogda sonradan eklenen ürünleri (CSV içe aktarma) kayıtlı panele de ekle */
  const have = new Set(db.products.map(p => p.id));
  for (const p of SRC_PRODUCTS) if (!have.has(p.id)) {
    const min = p.cat === 'ekipmanlar' ? 4 : 12;
    db.products.push({ id: p.id, slug: p.slug, sku: p.sku || 'KN-' + p.id, name: p.name, cat: p.cat, price: p.price, reg: p.reg, img: p.img, hidden: !!p.hidden, stock: p.inStock ? (p.qty != null ? p.qty : 20) : 0, min });
  }
  for (const o of db.orders) if (o.cargo && !CARRIERS.includes(o.cargo.carrier)) o.cargo.carrier = 'Aras Kargo';
}
async function boot() {
  main.innerHTML = '<div class="card">' + emptyBox('Panel yükleniyor', 'Siparişler ve stok hazırlanıyor.') + '</div>';
  try {
    const res = await fetch(ROOT + 'data.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    CATS = Object.fromEntries(data.cats.map(c => [c.slug, c.name]));
    SRC_PRODUCTS = data.products.map(p => ({ id: p.id, slug: p.slug, name: p.name.replace(/–/g, '-'), cat: p.cat, price: p.price, reg: p.reg, img: p.img[0], sku: p.sku, hidden: !!p.hidden, inStock: !!p.stock, qty: p.qty }));
    BASE = new Map(SRC_PRODUCTS.map(p => [p.id, { name: p.name, price: p.price, reg: p.reg, hidden: p.hidden }]));
  } catch (e) {
    main.innerHTML = `<div class="card">${emptyBox('Ürün verisi yüklenemedi', 'Bağlantınızı kontrol edip sayfayı yenileyin.', '<button class="btn" onclick="location.reload()">Sayfayı yenile</button>')}</div>`;
    return;
  }
  const saved = store.get('kp_db', null);
  if (saved && saved.v === 5 && Array.isArray(saved.orders)) { db = saved; shiftDates(db); restoreAdded(); normalizeDb(); }
  else db = generate(SRC_PRODUCTS);
  importSiteOrders();
  save(); publishCatalog();
  setCollapsed(root.classList.contains('nav-collapsed'));
  applyTheme();
  render();
}
boot();
