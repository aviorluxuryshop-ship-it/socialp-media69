// Ortak arayüz parçaları: ikonlar, diyalog, bildirim, rozet, ebat etiketi, stok çubuğu.
import { html, raw, esc, parseSize, money } from './util.js';
import { stockState } from './store.js';

/* Olay kayıt defteri: view'lar data-act / data-bind özniteliklerine işleyici ekler. */
export const actions = {};
export const binds = {};

const P = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  receipt: '<path d="M5 3h14v18l-2.5-1.8L14 21l-2-1.8L10 21l-2.5-1.8L5 21z"/><path d="M9 8h6M9 12h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4M5 20h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  arrowIn: '<path d="M12 5v14m0 0-5-5m5 5 5-5"/>',
  arrowOut: '<path d="M12 19V5m0 0-5 5m5-5 5 5"/>',
  car: '<path d="m5 11 1.5-4.2A2 2 0 0 1 8.4 5.5h7.2a2 2 0 0 1 1.9 1.3L19 11"/><rect x="3" y="11" width="18" height="6" rx="2"/><path d="M6.5 17v2M17.5 17v2"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
};
export const icon = (name, cls = '') =>
  raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`);

export const logoMark = () =>
  raw('<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" stroke-width="6.5" stroke-dasharray="4.1 2.6"/><circle cx="16" cy="16" r="5.2" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/></svg>');

/* ───────── Bildirim ───────── */
export function toast(msg, kind = 'ok') {
  const host = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.innerHTML = `${kind === 'ok' ? icon('check').s : icon('alert').s}<span>${esc(msg)}</span>`;
  host.append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, kind === 'ok' ? 3200 : 5200);
}

/* ───────── Diyalog (native <dialog>: odak tuzağı + Esc hazır) ───────── */
export function modal({ title, body, submit = 'Kaydet', cancel = 'Vazgeç', wide = false, danger = false, onSubmit, onOpen, noFooter = false }) {
  const dlg = document.createElement('dialog');
  dlg.className = `modal${wide ? ' wide' : ''}`;
  dlg.setAttribute('aria-labelledby', 'modal-title');
  dlg.innerHTML = `
    <form method="dialog" class="modal-form" novalidate>
      <header class="modal-head"><h2 id="modal-title">${esc(title)}</h2>
        <button type="button" class="icon-btn" data-close aria-label="Kapat">${icon('x').s}</button></header>
      <div class="modal-body">${body.s}</div>
      <p class="form-error" role="alert" hidden></p>
      ${noFooter ? '' : `<footer class="modal-foot">
        <button type="button" class="btn ghost" data-close>${esc(cancel)}</button>
        ${onSubmit ? `<button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${esc(submit)}</button>` : ''}
      </footer>`}
    </form>`;
  document.body.append(dlg);
  const form = dlg.querySelector('form');
  const errEl = dlg.querySelector('.form-error');
  const showErr = (m) => { errEl.textContent = m; errEl.hidden = !m; if (m) errEl.scrollIntoView({ block: 'nearest' }); };
  const close = () => { dlg.close(); };
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    showErr('');
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const res = await onSubmit(new FormData(form), form);
      if (res !== false) close();
    } catch (err) {
      showErr(err.message || String(err));
    } finally {
      btn.disabled = false;
    }
  });
  dlg.showModal();
  onOpen?.(dlg, form, showErr);
  const first = dlg.querySelector('[autofocus], input:not([type=hidden]):not([readonly]), select, textarea');
  first?.focus();
  return { dlg, close };
}

export function confirmBox({ title, message, confirm = 'Onayla', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal({
      title,
      body: html`<p class="confirm-text">${message}</p>`,
      submit: confirm,
      danger,
      onSubmit: () => { done = true; resolve(true); },
    });
    m.dlg.addEventListener('close', () => { if (!done) resolve(false); });
  });
}

/* ───────── Parçalar ───────── */
export const sizeTag = (size) => {
  const p = parseSize(size);
  if (!p) return html`<span class="size">${size}</span>`;
  return raw(`<span class="size" title="${esc(size)}"><b>${p.w}</b><i>/</i><b>${p.r}</b><em>R${p.rim}</em></span>`);
};

export const badge = (kind, text) => html`<span class="badge b-${kind}">${text}</span>`;
export const seasonBadge = (s) => badge(s === 'Kış' ? 'info' : s === 'Yaz' ? 'amber' : 'neutral', s);

// Stok çubuğu: sekiz "diş" ile doluluk; renk durumu belirtir, sayı ve metin yine yazılır (renk tek başına anlam taşımaz).
export function treadBar(p) {
  const st = stockState(p);
  const target = Math.max(p.min * 3, 12);
  const filled = p.qty <= 0 ? 0 : Math.max(1, Math.min(8, Math.round((p.qty / target) * 8)));
  const segs = Array.from({ length: 8 }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('');
  const label = st === 'out' ? 'Tükendi' : st === 'low' ? 'Kritik' : 'Yeterli';
  return raw(`<span class="tread t-${st}" role="img" aria-label="Stok ${p.qty} adet, ${label}"><span class="tread-bar">${segs}</span><b class="tread-n">${p.qty}</b><span class="tread-l">${label}</span></span>`);
}

export const stockBadge = (p) => {
  const st = stockState(p);
  return st === 'out' ? badge('bad', 'Tükendi') : st === 'low' ? badge('warn', 'Kritik') : badge('ok', 'Yeterli');
};

export const balanceChip = (n, who = 'customer') => {
  if (Math.abs(n) < 0.005) return badge('neutral', 'Bakiye yok');
  if (who === 'customer') return n > 0 ? badge('warn', `Alacak ${money(n)}`) : badge('info', `Avans ${money(-n)}`);
  return n > 0 ? badge('bad', `Borç ${money(n)}`) : badge('info', `Alacaklı ${money(-n)}`);
};

export const pageHead = (title, sub, actions = '') =>
  html`<div class="page-head"><div><h1>${title}</h1>${sub ? html`<p class="sub">${sub}</p>` : ''}</div><div class="page-actions">${actions}</div></div>`;

export const empty = (title, text, cta = '') =>
  html`<div class="empty"><div class="empty-mark">${logoMark()}</div><h3>${title}</h3><p>${text}</p>${cta}</div>`;

export const field = (label, control, { hint = '', cls = '' } = {}) =>
  html`<label class="field ${cls}"><span class="field-l">${label}</span>${control}${hint ? html`<small>${hint}</small>` : ''}</label>`;

export function sortableTh(label, key, sort, { right = false, act } = {}) {
  const on = sort.key === key;
  return raw(`<th scope="col" class="${right ? 'r' : ''}" aria-sort="${on ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="th-sort${on ? ' on' : ''}" data-act="${act}" data-key="${key}">${esc(label)}<span class="caret" aria-hidden="true">${on ? (sort.dir === 1 ? '▲' : '▼') : ''}</span></button></th>`);
}
export const sortBy = (arr, sort, getters) => {
  const g = getters[sort.key];
  if (!g) return arr;
  return [...arr].sort((a, b) => {
    const x = g(a), y = g(b);
    const c = typeof x === 'string' ? x.localeCompare(y, 'tr') : (x > y) - (x < y);
    return c * sort.dir;
  });
};
export const mount = (el, r) => { el.innerHTML = r.s; };
