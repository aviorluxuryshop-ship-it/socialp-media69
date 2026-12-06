// Küçük yardımcılar: güvenli HTML şablonu, para/tarih biçimi, plaka ve ebat işlemleri.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(s);
const out = (v) =>
  v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : esc(v);
// html`...` kullanıcı verisini otomatik kaçırır; yalnızca html`` çıktısı olduğu gibi geçer.
export const html = (st, ...v) => new Raw(st.reduce((a, s, i) => a + s + (i < v.length ? out(v[i]) : ''), ''));

const TRY0 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
const TRY2 = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NUM = new Intl.NumberFormat('tr-TR');
export const money = (n) => {
  const r = Math.round((Number(n) || 0) * 100) / 100;
  return Number.isInteger(r) ? TRY0.format(r) : TRY2.format(r);
};
export const num = (n) => NUM.format(Number(n) || 0);
export const compactMoney = (n) => {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn';
  if (a >= 1e3) return (n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' B';
  return String(Math.round(n));
};
export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const pad = (n) => String(n).padStart(2, '0');
export const nowISO = () => new Date().toISOString();
export const dayKey = (d) => {
  d = new Date(d);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const monthKey = (d) => dayKey(d).slice(0, 7);
export const todayKey = () => dayKey(new Date());
export const fmtDate = (d) => new Date(d).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
export const fmtDay = (d) => new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
export const fmtTime = (d) => new Date(d).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
export const fmtDT = (d) => `${fmtDate(d)} ${fmtTime(d)}`;
export const daysAgo = (n, h = 12, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
// <input type="date"> değerini ISO'ya çevirir; bugünse şimdiki saati korur.
export const dateInputToISO = (v) => {
  if (!v || v === todayKey()) return nowISO();
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
};

let seq = 0;
export const uid = (p) => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const normPlate = (s) => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
export const fmtPlate = (s) => {
  const n = normPlate(s);
  const m = n.match(/^(\d{2})([A-Z]{1,3})(\d{2,4})$/);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : n;
};

export const buildSize = (w, r, rim) => `${Number(w)}/${Number(r)} R${Number(rim)}`;
export const parseSize = (s) => {
  const m = String(s).match(/^(\d{3})\/(\d{2}) R(\d{2})$/);
  return m ? { w: +m[1], r: +m[2], rim: +m[3] } : null;
};
export const sizeSort = (a, b) => {
  const x = parseSize(a) || {}, y = parseSize(b) || {};
  return (x.rim - y.rim) || (x.w - y.w) || (x.r - y.r) || 0;
};

export const trLower = (s) => String(s || '').toLocaleLowerCase('tr-TR');
export const includesTr = (hay, needle) => trLower(hay).includes(trLower(needle));

export const debounce = (fn, ms = 120) => {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};

export function downloadFile(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function toCSV(rows) {
  const cell = (v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // Excel formül enjeksiyonunu engelle
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}
