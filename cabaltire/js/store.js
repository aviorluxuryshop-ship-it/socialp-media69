// Veri katmanı: tek kaynak `db`. Tüm stok/kasa/cari hareketleri buradaki işlemlerden geçer.
import { uid, nowISO, normPlate, round2, daysAgo } from './util.js';

const KEY = 'cabaltire.v1';
export let db = null;
const subs = new Set();
let quiet = false;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

export const METHODS = { nakit: 'Nakit', kart: 'Kart / POS', havale: 'Havale / EFT' };
export const SEASONS = ['Yaz', 'Kış', '4 Mevsim'];
export const EXPENSE_CATS = ['Kira', 'Maaş', 'Elektrik / Su', 'Nakliye', 'Vergi / Harç', 'Bakım', 'Diğer'];

function blank() {
  return {
    v: 1,
    meta: { company: 'CabalTire', defaultMin: 4, demo: false, seq: { sale: 1000, purchase: 100 } },
    products: [], customers: [], suppliers: [], sales: [], purchases: [],
    collections: [], supplierPayments: [], cash: [], moves: [],
  };
}

export function init() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* özel mod */ }
  if (raw) {
    try { db = Object.assign(blank(), JSON.parse(raw)); return; } catch { /* bozuk kayıt: demo ile başla */ }
  }
  db = blank();
  seedDemo();
  save();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('Kaydedilemedi', e); }
}
function commit() {
  if (quiet) return;
  save();
  subs.forEach((f) => f());
}

/* ───────── Seçiciler ───────── */
export const productById = (id) => db.products.find((p) => p.id === id);
export const customerById = (id) => db.customers.find((c) => c.id === id);
export const supplierById = (id) => db.suppliers.find((s) => s.id === id);
export const saleById = (id) => db.sales.find((s) => s.id === id);
export const activeSales = () => db.sales.filter((s) => s.status !== 'iptal');
export const activeProducts = () => db.products.filter((p) => !p.archived);

export function stockState(p) {
  if (p.qty <= 0) return 'out';
  if (p.qty <= p.min) return 'low';
  return 'ok';
}
export const customerBalance = (id) =>
  round2(
    activeSales().filter((s) => s.customerId === id).reduce((a, s) => a + s.total - s.paid, 0) -
      db.collections.filter((c) => c.customerId === id).reduce((a, c) => a + c.amount, 0),
  );
export const supplierBalance = (id) =>
  round2(
    db.purchases.filter((p) => p.supplierId === id).reduce((a, p) => a + p.total - p.paid, 0) -
      db.supplierPayments.filter((p) => p.supplierId === id).reduce((a, p) => a + p.amount, 0),
  );
export const totalReceivable = () => round2(db.customers.reduce((a, c) => a + Math.max(0, customerBalance(c.id)), 0));
export const totalPayable = () => round2(db.suppliers.reduce((a, s) => a + Math.max(0, supplierBalance(s.id)), 0));

export function cashTotals() {
  const t = { nakit: 0, kart: 0, havale: 0 };
  for (const e of db.cash) t[e.method] += e.type === 'in' ? e.amount : -e.amount;
  return { nakit: round2(t.nakit), kart: round2(t.kart), havale: round2(t.havale), banka: round2(t.kart + t.havale), toplam: round2(t.nakit + t.kart + t.havale) };
}

// Plaka bazlı özet: hangi araca, hangi ebatta, kaç adet lastik satıldı.
export function plateIndex() {
  const map = new Map();
  const get = (plate) => {
    if (!map.has(plate)) map.set(plate, { plate, customerId: null, vehicle: '', rows: [], qty: 0, sizes: {} });
    return map.get(plate);
  };
  for (const c of db.customers) {
    for (const v of c.vehicles || []) {
      const e = get(v.plate);
      e.customerId = c.id;
      e.vehicle = v.desc || e.vehicle;
    }
  }
  for (const s of activeSales()) {
    if (!s.plate) continue;
    const e = get(s.plate);
    if (s.customerId) e.customerId = s.customerId;
    if (s.vehicle) e.vehicle = s.vehicle;
    for (const it of s.items) {
      e.rows.push({ saleId: s.id, no: s.no, date: s.date, size: it.size, brand: it.brand, model: it.model, qty: it.qty, price: it.price });
      e.qty += it.qty;
      e.sizes[it.size] = (e.sizes[it.size] || 0) + it.qty;
    }
  }
  for (const e of map.values()) e.rows.sort((a, b) => b.date.localeCompare(a.date));
  return [...map.values()];
}

/* ───────── Yardımcılar ───────── */
const fail = (m) => { throw new Error(m); };
const positive = (v, label) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) fail(`${label} sıfırdan büyük olmalı.`);
  return n;
};
const text = (v, label) => {
  const s = String(v || '').trim();
  if (!s) fail(`${label} gerekli.`);
  return s;
};

function pushCash({ date, type, amount, method, category, note = '', ref = null }) {
  db.cash.push({ id: uid('k'), date: date || nowISO(), type, amount: round2(amount), method, category, note, ref });
}
function moveStock(p, delta, reason, ref = null, date) {
  p.qty += delta;
  db.moves.push({ id: uid('m'), date: date || nowISO(), productId: p.id, delta, after: p.qty, reason, ref });
}

/* ───────── Ürünler ───────── */
export function saveProduct(d, id = null) {
  const brand = text(d.brand, 'Marka');
  const model = text(d.model, 'Model');
  const size = d.size || fail('Ebat girin (ör. 205/55 R16).');
  const min = Math.max(0, Math.floor(Number(d.min) || 0));
  const cost = Number(d.cost) >= 0 ? Number(d.cost) : fail('Alış fiyatı geçersiz.');
  const price = Number(d.price) >= 0 ? Number(d.price) : fail('Satış fiyatı geçersiz.');
  const dup = db.products.find(
    (p) => p.id !== id && !p.archived && p.brand.toLowerCase() === brand.toLowerCase() && p.model.toLowerCase() === model.toLowerCase() && p.size === size && p.season === d.season,
  );
  if (dup) fail('Bu marka, model, ebat ve mevsimde ürün zaten var. Stok eklemek için mevcut ürünü kullanın.');
  if (id) {
    const p = productById(id);
    Object.assign(p, { brand, model, size, season: d.season, min, cost, price, shelf: (d.shelf || '').trim(), note: (d.note || '').trim() });
    commit();
    return p;
  }
  const p = { id: uid('p'), brand, model, size, season: d.season, qty: 0, min, cost, price, shelf: (d.shelf || '').trim(), note: (d.note || '').trim(), archived: false };
  db.products.push(p);
  const q = Math.floor(Number(d.qty) || 0);
  if (q > 0) moveStock(p, q, 'Açılış stoğu', null, d.date);
  commit();
  return p;
}
export function adjustStock(id, newQty, reason) {
  const p = productById(id);
  const q = Math.floor(Number(newQty));
  if (!Number.isFinite(q) || q < 0) fail('Sayım adedi 0 veya daha büyük olmalı.');
  if (q === p.qty) fail('Adet değişmedi.');
  moveStock(p, q - p.qty, (reason || '').trim() || 'Sayım düzeltmesi');
  commit();
}
export function removeProduct(id) {
  const used = db.sales.some((s) => s.items.some((i) => i.productId === id)) || db.purchases.some((s) => s.items.some((i) => i.productId === id));
  const p = productById(id);
  if (used) {
    if (p.qty > 0) fail('Stokta ürün varken arşivlenemez. Önce sayım düzeltmesiyle adedi 0 yapın.');
    p.archived = true;
    commit();
    return 'archived';
  }
  db.products = db.products.filter((x) => x.id !== id);
  db.moves = db.moves.filter((m) => m.productId !== id);
  commit();
  return 'deleted';
}
export function restoreProduct(id) { productById(id).archived = false; commit(); }

/* ───────── Müşteriler ───────── */
export function saveCustomer(d, id = null) {
  const name = text(d.name, 'Müşteri adı');
  const phone = (d.phone || '').trim();
  const note = (d.note || '').trim();
  if (id) { Object.assign(customerById(id), { name, phone, note }); commit(); return customerById(id); }
  const c = { id: uid('c'), name, phone, note, vehicles: [], created: nowISO() };
  db.customers.push(c);
  commit();
  return c;
}
function ensureVehicle(c, plate, desc) {
  const p = normPlate(plate);
  if (!p) return;
  const v = c.vehicles.find((x) => x.plate === p);
  if (!v) c.vehicles.push({ plate: p, desc: (desc || '').trim() });
  else if (desc && !v.desc) v.desc = desc.trim();
}
export function addVehicle(customerId, plate, desc) {
  const p = normPlate(plate);
  if (p.length < 5) fail('Geçerli bir plaka girin (ör. 34 ABC 123).');
  const owner = db.customers.find((c) => c.vehicles.some((v) => v.plate === p));
  if (owner && owner.id !== customerId) fail(`Bu plaka ${owner.name} adına kayıtlı.`);
  ensureVehicle(customerById(customerId), p, desc);
  commit();
}
export function removeCustomer(id) {
  if (db.sales.some((s) => s.customerId === id) || db.collections.some((c) => c.customerId === id)) fail('Satış veya tahsilat geçmişi olan müşteri silinemez.');
  db.customers = db.customers.filter((c) => c.id !== id);
  commit();
}

/* ───────── Satış ───────── */
export function addSale(d) {
  const items = (d.items || []).filter((i) => i.productId && Number(i.qty) > 0);
  if (!items.length) fail('En az bir ürün ekleyin.');
  const need = {};
  for (const i of items) {
    if (!Number.isInteger(Number(i.qty))) fail('Adet tam sayı olmalı.');
    if (!(Number(i.price) >= 0)) fail('Birim fiyat geçersiz.');
    need[i.productId] = (need[i.productId] || 0) + Number(i.qty);
  }
  for (const [pid, q] of Object.entries(need)) {
    const p = productById(pid);
    if (!p || p.archived) fail('Seçilen ürün bulunamadı.');
    if (p.qty < q) fail(`${p.brand} ${p.model} ${p.size} için yeterli stok yok (stokta ${p.qty}, istenen ${q}).`);
  }
  const lines = items.map((i) => {
    const p = productById(i.productId);
    return { productId: p.id, brand: p.brand, model: p.model, size: p.size, season: p.season, qty: Number(i.qty), price: Number(i.price), cost: p.cost };
  });
  const total = round2(lines.reduce((a, l) => a + l.qty * l.price, 0));
  const paid = round2(Math.min(total, Math.max(0, Number(d.paid) || 0)));
  const debt = round2(total - paid);

  let customerId = d.customerId || null;
  if (!customerId && d.newCustomer && d.newCustomer.name?.trim()) {
    quiet = true;
    try { customerId = saveCustomer(d.newCustomer).id; } finally { quiet = false; }
  }
  if (debt > 0 && !customerId) fail('Kalan tutar veresiye yazılacağı için müşteri seçin veya yeni müşteri ekleyin.');
  const plate = normPlate(d.plate);
  const vehicle = (d.vehicle || '').trim();
  if (customerId && plate) {
    const owner = db.customers.find((c) => c.vehicles.some((v) => v.plate === plate));
    if (owner && owner.id !== customerId) fail(`${plate} plakası ${owner.name} adına kayıtlı.`);
    ensureVehicle(customerById(customerId), plate, vehicle);
  }
  const no = ++db.meta.seq.sale;
  const sale = { id: uid('s'), no, date: d.date || nowISO(), customerId, plate, vehicle, items: lines, total, paid, method: d.method || 'nakit', status: 'aktif', note: (d.note || '').trim() };
  db.sales.push(sale);
  for (const l of lines) moveStock(productById(l.productId), -l.qty, `Satış #${no}`, { kind: 'sale', id: sale.id }, sale.date);
  if (paid > 0) pushCash({ date: sale.date, type: 'in', amount: paid, method: sale.method, category: 'Satış', note: `Satış #${no}`, ref: { kind: 'sale', id: sale.id } });
  commit();
  return sale;
}
export function cancelSale(id, reason) {
  const s = saleById(id);
  if (!s || s.status === 'iptal') fail('Satış zaten iptal edilmiş.');
  s.status = 'iptal';
  s.cancelNote = (reason || '').trim();
  for (const l of s.items) { const p = productById(l.productId); if (p) moveStock(p, l.qty, `Satış #${s.no} iptali`, { kind: 'sale', id }); }
  if (s.paid > 0) pushCash({ type: 'out', amount: s.paid, method: s.method, category: 'Satış iptali', note: `Satış #${s.no} iade`, ref: { kind: 'sale', id } });
  commit();
}
export function collectPayment(d) {
  const amount = positive(d.amount, 'Tahsilat tutarı');
  const c = customerById(d.customerId) || fail('Müşteri bulunamadı.');
  const date = d.date || nowISO();
  const rec = { id: uid('t'), date, customerId: c.id, amount, method: d.method || 'nakit', note: (d.note || '').trim() };
  db.collections.push(rec);
  pushCash({ date, type: 'in', amount, method: rec.method, category: 'Tahsilat', note: `${c.name} tahsilatı`, ref: { kind: 'collection', id: rec.id } });
  commit();
}

/* ───────── Toptancı ───────── */
export function saveSupplier(d, id = null) {
  const name = text(d.name, 'Toptancı adı');
  const rec = { name, phone: (d.phone || '').trim(), contact: (d.contact || '').trim(), note: (d.note || '').trim() };
  if (id) { Object.assign(supplierById(id), rec); commit(); return supplierById(id); }
  const s = { id: uid('w'), ...rec, created: nowISO() };
  db.suppliers.push(s);
  commit();
  return s;
}
export function addPurchase(d) {
  const sup = supplierById(d.supplierId) || fail('Toptancı seçin.');
  const items = (d.items || []).filter((i) => i.productId && Number(i.qty) > 0);
  if (!items.length) fail('En az bir ürün ekleyin.');
  for (const i of items) {
    if (!Number.isInteger(Number(i.qty))) fail('Adet tam sayı olmalı.');
    if (!(Number(i.cost) >= 0)) fail('Birim alış fiyatı geçersiz.');
  }
  const lines = items.map((i) => {
    const p = productById(i.productId);
    return { productId: p.id, brand: p.brand, model: p.model, size: p.size, season: p.season, qty: Number(i.qty), cost: Number(i.cost) };
  });
  const total = round2(lines.reduce((a, l) => a + l.qty * l.cost, 0));
  const paid = round2(Math.min(total, Math.max(0, Number(d.paid) || 0)));
  const no = ++db.meta.seq.purchase;
  const pu = { id: uid('a'), no, date: d.date || nowISO(), supplierId: sup.id, invoice: (d.invoice || '').trim(), items: lines, total, paid, method: d.method || 'nakit', note: (d.note || '').trim() };
  db.purchases.push(pu);
  for (const l of lines) {
    const p = productById(l.productId);
    moveStock(p, l.qty, `Alım #${no} · ${sup.name}`, { kind: 'purchase', id: pu.id }, pu.date);
    p.cost = l.cost;
  }
  if (paid > 0) pushCash({ date: pu.date, type: 'out', amount: paid, method: pu.method, category: 'Toptancı alımı', note: `${sup.name} · alım #${no}`, ref: { kind: 'purchase', id: pu.id } });
  commit();
  return pu;
}
export function paySupplier(d) {
  const amount = positive(d.amount, 'Ödeme tutarı');
  const s = supplierById(d.supplierId) || fail('Toptancı bulunamadı.');
  const date = d.date || nowISO();
  const rec = { id: uid('o'), date, supplierId: s.id, amount, method: d.method || 'nakit', note: (d.note || '').trim() };
  db.supplierPayments.push(rec);
  pushCash({ date, type: 'out', amount, method: rec.method, category: 'Toptancı ödemesi', note: `${s.name} ödemesi`, ref: { kind: 'supplierPayment', id: rec.id } });
  commit();
}

/* ───────── Kasa ───────── */
export function addCashEntry(d) {
  const amount = positive(d.amount, 'Tutar');
  if (d.type !== 'in' && d.type !== 'out') fail('İşlem türü seçin.');
  pushCash({ date: d.date, type: d.type, amount, method: d.method || 'nakit', category: d.category || 'Diğer', note: (d.note || '').trim() });
  commit();
}
export function removeCashEntry(id) {
  const e = db.cash.find((x) => x.id === id);
  if (!e) return;
  if (e.ref) fail('Satış, alım ve tahsilat kayıtları kasadan silinemez. İlgili işlemi iptal edin veya ters kayıt girin.');
  db.cash = db.cash.filter((x) => x.id !== id);
  commit();
}

/* ───────── Ayarlar / yedek ───────── */
export function saveSettings(d) {
  db.meta.company = (d.company || '').trim() || 'CabalTire';
  db.meta.defaultMin = Math.max(0, Math.floor(Number(d.defaultMin) || 0));
  commit();
}
export const exportJSON = () => JSON.stringify(db, null, 2);
export function importJSON(textJson) {
  let data;
  try { data = JSON.parse(textJson); } catch { fail('Dosya okunamadı. CabalTire yedeği olduğundan emin olun.'); }
  if (!data || !Array.isArray(data.products) || !Array.isArray(data.sales) || !data.meta) fail('Bu dosya bir CabalTire yedeği gibi görünmüyor.');
  db = Object.assign(blank(), data);
  commit();
}
export function clearAll() { db = blank(); commit(); }
export function loadDemo() { db = blank(); quiet = true; try { seedDemo(); } finally { quiet = false; } commit(); }

/* ───────── Demo veri (açıkça işaretli; Ayarlar'dan silinir) ───────── */
function seedDemo() {
  quiet = true;
  let s = 20260601;
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  db.meta.demo = true;

  const sizes = [
    ['195/55 R16', 2650], ['195/65 R15', 2300], ['205/55 R16', 2900], ['215/65 R16', 3500], ['215/60 R17', 3900],
    ['215/50 R17', 3800], ['225/45 R17', 4300], ['235/60 R17', 4700], ['235/45 R18', 5600],
  ];
  const lines = [
    ['Lassa', 'Driveways', 'Yaz', 0.82], ['Petlas', 'Imperium PT515', 'Yaz', 0.78], ['Michelin', 'Primacy 4', 'Yaz', 1.35],
    ['Pirelli', 'Cinturato P7', 'Yaz', 1.25], ['Bridgestone', 'Turanza T005', 'Yaz', 1.3], ['Continental', 'PremiumContact 6', 'Yaz', 1.32],
    ['Hankook', 'Ventus Prime 4', 'Yaz', 1.05], ['Lassa', 'Snoways 4', 'Kış', 0.88], ['Michelin', 'Alpin 6', 'Kış', 1.4],
    ['Continental', 'WinterContact TS 870', 'Kış', 1.38], ['Goodyear', 'Vector 4Seasons Gen-3', '4 Mevsim', 1.2], ['Michelin', 'CrossClimate 2', '4 Mevsim', 1.45],
  ];
  const catalog = [];
  sizes.forEach(([size, base], si) => {
    [si % 7, (si + 3) % 7, 7 + (si % 3), 10 + (si % 2)].forEach((li) => {
      const [brand, model, season, mult] = lines[li];
      const cost = Math.round((base * mult * 0.78) / 10) * 10;
      const price = Math.round((base * mult) / 50) * 50;
      catalog.push({ brand, model, size, season, cost, price, min: 4 + Math.floor(rnd() * 3) });
    });
  });
  const prods = catalog.map((c) => saveProduct({ ...c, qty: 0, shelf: `${pick(['A', 'B', 'C'])}-${1 + Math.floor(rnd() * 12)}` }));

  const sup = ['Anadolu Lastik Dağıtım', 'Marmara Oto Lastik Ticaret', 'Ege Lastik San.', 'Güven Lastik Toptan'].map((name, i) =>
    saveSupplier({ name, phone: `0212 55${i} 4${i}${i} 2${i}`, contact: ['Murat Bey', 'Selin Hanım', 'Kemal Bey', 'Ayhan Bey'][i] }),
  );
  addCashEntry({ type: 'in', amount: 900000, method: 'nakit', category: 'Açılış', note: 'Açılış bakiyesi (demo)', date: daysAgo(80) });
  addCashEntry({ type: 'in', amount: 2000000, method: 'havale', category: 'Açılış', note: 'Banka açılış bakiyesi (demo)', date: daysAgo(80) });

  const buy = (day, filter, qtyFn) => {
    const bySup = {};
    prods.filter(filter).forEach((p) => { (bySup[sup[(p.brand.length + p.size.length) % sup.length].id] ||= []).push(p); });
    for (const [supplierId, list] of Object.entries(bySup)) {
      const items = list.map((p) => ({ productId: p.id, qty: qtyFn(p), cost: p.cost }));
      const total = items.reduce((a, i) => a + i.qty * i.cost, 0);
      addPurchase({ supplierId, date: daysAgo(day, 10), invoice: `FT-${100000 + Math.floor(rnd() * 899999)}`, items, paid: Math.round((total * (0.35 + rnd() * 0.3)) / 100) * 100, method: pick(['havale', 'havale', 'nakit']) });
    }
  };
  buy(76, () => true, () => 8 + Math.floor(rnd() * 9));

  const cars = [
    ['Renault Clio', ['195/55 R16']], ['Fiat Egea', ['195/65 R15', '205/55 R16']], ['Volkswagen Passat', ['215/60 R17', '235/45 R18']],
    ['Toyota Corolla', ['205/55 R16']], ['Hyundai i20', ['195/55 R16']], ['BMW 320i', ['225/45 R17']], ['Mercedes C200', ['225/45 R17']],
    ['Ford Focus', ['205/55 R16']], ['Dacia Duster', ['215/65 R16']], ['Škoda Octavia', ['205/55 R16']], ['Peugeot 3008', ['215/60 R17']],
    ['Opel Astra', ['205/55 R16']], ['Honda Civic', ['215/50 R17']], ['Kia Sportage', ['235/60 R17']],
  ];
  const first = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Mustafa', 'Emre', 'Zeynep', 'Hakan', 'Elif', 'Burak', 'Selin', 'Can', 'Oğuz', 'Derya', 'Murat', 'Gül', 'Kerem', 'Ebru', 'Serkan', 'Tuba'];
  const last = ['Yılmaz', 'Demir', 'Kaya', 'Çelik', 'Şahin', 'Arslan', 'Aydın', 'Öztürk', 'Koç', 'Yıldız', 'Polat', 'Erdoğan', 'Kurt', 'Aksoy', 'Doğan', 'Güneş', 'Karaca', 'Tekin', 'Bulut', 'Acar'];
  const letters = 'ABCDEFGHJKLMNPRSTUVYZ';
  const seen = new Set();
  const custs = [];
  while (custs.length < 60) {
    const name = `${pick(first)} ${pick(last)}`;
    if (seen.has(name)) continue;
    seen.add(name);
    const i = custs.length;
    const c = saveCustomer({ name, phone: `05${30 + (i % 6)}${i % 2 ? ' ' : ''}${100 + Math.floor(rnd() * 899)} ${10 + Math.floor(rnd() * 89)} ${10 + Math.floor(rnd() * 89)}` });
    const tryVeh = (pl, desc) => { try { addVehicle(c.id, pl, desc); } catch { /* çakışan plaka: atla */ } };
    const rl = () => pick(letters) + pick(letters) + (rnd() < 0.5 ? pick(letters) : '');
    tryVeh(`${pick(['34', '34', '34', '06', '35', '16', '41'])}${rl()}${100 + Math.floor(rnd() * 899)}`, pick(cars)[0]);
    if (i % 9 === 0) tryVeh(`34${rl()}${100 + Math.floor(rnd() * 899)}`, pick(cars)[0]);
    if (c.vehicles.length) custs.push({ c });
  }
  const sizeOf = new Map();
  cars.forEach(([car, sz]) => sizeOf.set(car, sz));

  const mixPay = () => { const r = rnd(); return r < 0.68 ? 1 : r < 0.84 ? 0 : 0.5; };
  for (let day = 78; day >= 0; day--) {
    const d = new Date(); d.setDate(d.getDate() - day);
    const dow = d.getDay();
    const winter = [10, 11, 0].includes(d.getMonth());
    const n = dow === 0 ? (rnd() < 0.3 ? 1 : 0) : rnd() < 0.15 ? 0 : 1 + Math.floor(rnd() * (winter ? 3 : 2));
    if (day === 38 || day === 14) buy(day, (p) => p.qty <= p.min + 8, (p) => 8 + Math.floor(rnd() * 8));
    for (let k = 0; k < n; k++) {
      const walk = rnd() < 0.18;
      const cust = walk ? null : pick(custs).c;
      const veh = cust ? pick(cust.vehicles) : null;
      const size = veh ? pick(sizeOf.get(veh.desc) || ['205/55 R16']) : pick(sizes)[0];
      const pool = db.products.filter((p) => p.size === size && p.qty > 0 && !p.archived);
      if (!pool.length) continue;
      const season = winter ? (rnd() < 0.6 ? 'Kış' : null) : rnd() < 0.85 ? 'Yaz' : null;
      const sp = pool.filter((p) => !season || p.season === season);
      const p = pick(sp.length ? sp : pool);
      const qty = Math.min(p.qty, rnd() < 0.8 ? 4 : rnd() < 0.7 ? 2 : 1);
      const disc = rnd() < 0.25 ? 0.97 : 1;
      const price = Math.round((p.price * disc) / 10) * 10;
      const total = qty * price;
      const frac = cust ? mixPay() : 1;
      try {
        addSale({
          date: daysAgo(day, 9 + Math.floor(rnd() * 9), Math.floor(rnd() * 60)), customerId: cust?.id, plate: veh?.plate || '', vehicle: veh?.desc || '',
          items: [{ productId: p.id, qty, price }], paid: Math.round(total * frac), method: pick(['nakit', 'nakit', 'kart', 'kart', 'havale']),
        });
      } catch { /* stok yetmediyse atla */ }
    }
    if (day === 20 || day === 7) {
      for (const { c } of custs) { const b = customerBalance(c.id); if (b > 0 && rnd() < 0.6) collectPayment({ customerId: c.id, amount: Math.round(b * (rnd() < 0.5 ? 1 : 0.5)), method: pick(['nakit', 'havale']), date: daysAgo(day, 15) }); }
    }
    if (day === 30 || day === 3) {
      for (const sp of sup) { const b = supplierBalance(sp.id); if (b > 0) paySupplier({ supplierId: sp.id, amount: Math.round((b * 0.4) / 1000) * 1000, method: 'havale', date: daysAgo(day, 11) }); }
    }
    if (d.getDate() === 1 || d.getDate() === 5) addCashEntry({ type: 'out', amount: d.getDate() === 1 ? 45000 : 8200, method: d.getDate() === 1 ? 'havale' : 'nakit', category: d.getDate() === 1 ? 'Kira' : 'Elektrik / Su', note: d.getDate() === 1 ? 'Dükkan kirası' : 'Fatura', date: daysAgo(day, 17) });
  }
  // Gerçekçi bir görünüm için birkaç ürün kritik / tükenmiş olsun.
  const live = db.products.filter((p) => p.qty > 0).sort(() => rnd() - 0.5).slice(0, 7);
  live.forEach((p, i) => { const target = i < 2 ? 0 : Math.max(1, p.min - 1 - (i % 2)); if (p.qty !== target) moveStock(p, target - p.qty, 'Sayım farkı (demo)'); });
  quiet = false;
}
