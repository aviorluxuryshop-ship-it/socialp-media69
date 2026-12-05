// Socialp Media Web Design Office: interface logic.
import { AGENTS, DEPARTMENTS, AGENT_BY_ID, DEPT_BY_ID, OFFICE, greetingKind } from '/lib/roster.js';
import { createWorld } from '/assets/scene.js';
import { AGENT_MODELS, MODEL_LABEL, EFFORT_LABEL } from '/lib/models.js';

const $ = (sel, root = document) => root.querySelector(sel);
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const POLL_MS = 30000;

const state = {
  db: null,
  view: 'brief',
  open: {},
  taskStatus: 'aktif',
  reportFilter: 'hepsi',
  openReport: null,
  card: null,
  mode: 'day',
  modeOverride: null,
  known: null, // ids already seen, to notice new reports and activity
};

let world = null;

// ------------------------------------------------------------------ helpers

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: fine */ } },
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `İstek başarısız (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function istanbulNow() {
  const parts = new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour').value);
  const m = Number(parts.find((p) => p.type === 'minute').value);
  return { h, m, text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}

function modeForHour(h) {
  if (h >= 7 && h < 18) return 'day';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}
const MODE_NAME = { day: 'Gündüz', evening: 'Akşam', night: 'Gece' };

function dayKey(iso) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: OFFICE.timezone }).format(new Date(iso));
}
function dayLabel(iso) {
  const k = dayKey(iso);
  const today = dayKey(new Date().toISOString());
  const yest = dayKey(new Date(Date.now() - 864e5).toISOString());
  if (k === today) return 'Bugün';
  if (k === yest) return 'Dün';
  return new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(iso));
}
function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'az önce';
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  if (s < 172800) return 'dün';
  return new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, day: 'numeric', month: 'short' }).format(new Date(iso));
}
function clockTime(iso) {
  return new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

const founderName = () => (state.db && state.db.founderName) || 'Kurucu';
const agentName = (id) => (id === 'kurucu' ? founderName() : (AGENT_BY_ID[id] || AGENT_BY_ID.asistan).name);
function avatar(id, lg = false) {
  const a = AGENT_BY_ID[id] || AGENT_BY_ID.asistan;
  const tone = DEPT_BY_ID[a.dept].tone;
  return `<span class="avatar${lg ? ' avatar-lg' : ''}" style="--tone:${tone}" aria-hidden="true">${esc(a.initials)}</span>`;
}

const PERIOD = { gunluk: 'Günlük', haftalik: 'Haftalık', aylik: 'Aylık', ozel: 'Özel' };
const SCOPE = { genel: 'Genel', instagram: 'Instagram', tiktok: 'TikTok', web: 'Web', reklam: 'Reklam', youtube: 'YouTube' };
const INBOX_STATUS = { yeni: 'Yeni', iletildi: 'İletildi', yapiliyor: 'Yapılıyor', tamam: 'Tamamlandı', arsiv: 'Arşivde' };

// Small, safe markdown: headings, lists, tables, bold, italic, code, links.
function md(src) {
  const lines = esc(src || '').split('\n');
  const out = [];
  let list = null;
  let table = null;
  const inline = (t) => t
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  const closeTable = () => {
    if (!table) return;
    const [head, ...rows] = table.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
    const cells = (r) => r.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => inline(c.trim()));
    out.push('<table><thead><tr>' + cells(head).map((c) => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' + cells(r).map((c) => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
    table = null;
  };
  for (const line of lines) {
    if (/^\s*\|.*\|\s*$/.test(line)) { closeList(); (table = table || []).push(line); continue; }
    closeTable();
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) { closeList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((ul || ol)[1])}</li>`);
      continue;
    }
    closeList();
    if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  closeTable();
  return out.join('');
}

function toast(text, ms = 4200) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 300); }, ms);
}

// A pill that travels across the floor from one desk to another.
function fly(fromId, toId, text) {
  if (!world || world.active !== 'office') return;
  const a = world.screenOf(fromId);
  const b = world.screenOf(toId);
  if (!a || !b) return;
  const el = document.createElement('div');
  el.className = 'flight';
  el.textContent = text;
  document.body.appendChild(el);
  const w = el.offsetWidth / 2;
  const lift = Math.min(160, Math.hypot(b.x - a.x, b.y - a.y) * 0.35);
  const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
  const kf = [
    { transform: `translate(${a.x - w}px, ${a.y - 16}px) scale(0.6)`, opacity: 0 },
    { transform: `translate(${a.x - w}px, ${a.y - 30}px) scale(1)`, opacity: 1, offset: 0.12 },
    { transform: `translate(${mid.x - w}px, ${mid.y}px) scale(1)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${b.x - w}px, ${b.y - 30}px) scale(1)`, opacity: 1, offset: 0.9 },
    { transform: `translate(${b.x - w}px, ${b.y - 20}px) scale(0.7)`, opacity: 0 },
  ];
  const anim = el.animate(kf, { duration: REDUCED ? 1 : 2200, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' });
  anim.onfinish = () => el.remove();
}

// ------------------------------------------------------------------ status

function agentStatuses() {
  const db = state.db;
  const out = {};
  if (!db) return out;
  const now = Date.now();
  for (const a of AGENTS) {
    const rec = db.agents[a.id];
    let st = 'idle';
    if (rec) {
      const age = now - new Date(rec.at).getTime();
      if (rec.status === 'working' && age < 12 * 3600e3) st = 'working';
      else if (rec.status === 'blocked' && age < 48 * 3600e3) st = 'blocked';
      else if (age < 24 * 3600e3) st = 'done';
    }
    out[a.id] = st;
  }
  for (const m of db.inbox) {
    if (!['yeni', 'iletildi', 'yapiliyor'].includes(m.status)) continue;
    if (m.steps) for (const st of m.steps) out[st.agent] = st.status === 'tamam' ? 'done' : 'working';
    else out[m.agent] = 'working';
  }
  out.kurucu = 'idle';
  return out;
}

function applyStatuses() {
  const st = agentStatuses();
  world && world.setStatuses(st);
  document.querySelectorAll('.tag-agent').forEach((el) => {
    el.dataset.status = st[el.dataset.agent] || 'idle';
    const t = el.querySelector('.tag-text');
    if (el.dataset.agent === 'kurucu' && t) t.textContent = founderName();
  });
  const working = Object.values(st).filter((s) => s === 'working').length;
  $('#ident-count').textContent = working
    ? `${AGENTS.length - 1} ajan, ${working} tanesi çalışıyor`
    : `${AGENTS.length - 1} ajan, ${DEPARTMENTS.length - 1} departman`;
}

// ------------------------------------------------------------------ views

// Small building blocks shared by every page.
const svg = (d, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  chev: svg('<path d="M9 6l6 6-6 6"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  back: svg('<path d="M15 6l-6 6 6 6"/>'),
  ext: svg('<path d="M10 5H6a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1v-4M14 5h5v5M19 5l-8 8"/>'),
  search: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>'),
  clip: svg('<path d="M20 11.5l-7.8 7.8a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8"/>'),
  send: svg('<path d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/>'),
};
const desktop = () => window.innerWidth > 820;
// Which accordions are open. A saved choice wins over the default.
const isOpen = (key, def = false) => (key in state.open ? state.open[key] : def);
const pgHead = (title, sub = '', right = '') => `<header class="pg-h"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${right}</header>`;
const secHead = (title, right = '') => `<div class="sec-h"><h3>${esc(title)}</h3>${right}</div>`;
const deltaCls = (d) => (/^\+/.test(String(d)) ? 'up' : /^[-−]/.test(String(d)) ? 'down' : '');
const deltaNum = (d) => {
  const m = String(d || '').replace(/\s/g, '').match(/^([+\-−])?(\d+(?:[.,]\d+)?)/);
  if (!m) return null;
  const n = parseFloat(m[2].replace(',', '.'));
  return m[1] === '-' || m[1] === '−' ? -n : n;
};
const statTile = (label, value, cls = '') => `<div class="stat ${cls}"><span>${esc(label)}</span><b${/^\d+$/.test(String(value)) ? ` data-count="${value}"` : ''}>${esc(value)}</b></div>`;
const kpiTile = (k, v, delta) => `<div class="kp"><span class="kp-l">${esc(k)}</span><b class="kp-v">${esc(v)}</b>${delta ? `<i class="chip-d ${deltaCls(delta)}">${esc(delta)}</i>` : ''}</div>`;
function ring(done, total) {
  const r = 36;
  const c = 2 * Math.PI * r;
  const f = total ? Math.min(1, done / total) : 0;
  return `<svg class="ring" viewBox="0 0 88 88" aria-hidden="true"><circle class="ring-bg" cx="44" cy="44" r="${r}"/><circle class="ring-fg" cx="44" cy="44" r="${r}" style="--c:${c.toFixed(1)};--o:${(c * (1 - f)).toFixed(1)}"/></svg>`;
}
const actions = (it) => {
  const link = safeUrl(it.link);
  const session = safeUrl(it.session);
  return `<div class="row-actions">
    ${link ? `<a class="mini-btn" href="${esc(link)}" target="_blank" rel="noopener">Aç</a>` : ''}
    ${session ? `<a class="mini-btn" href="${esc(session)}" target="_blank" rel="noopener">Sohbete git</a>` : ''}
    <button class="mini-btn" type="button" data-feedback="activity:${esc(it.id)}">Geri bildirim yaz</button>
  </div>`;
};

// One line on the timeline: time, title, who. Opens to show the details.
function timelineItem(it, compact = false) {
  const key = `act:${it.id}`;
  const open = isOpen(key);
  const meta = `${esc(agentName(it.agent))}${it.project ? ` · ${esc(it.project)}` : ''}`;
  if (compact) {
    return `<li class="tl-item is-compact"><span class="tl-dot"></span><div class="tl-main"><span class="tl-time">${esc(clockTime(it.at))}</span><span class="tl-body"><b>${esc(it.title)}</b><span>${meta}</span></span></div></li>`;
  }
  return `<li class="tl-item${open ? ' is-open' : ''}" data-xkey="${key}">
    <span class="tl-dot"></span>
    <button class="tl-main" type="button" data-toggle="${key}" aria-expanded="${open}">
      <span class="tl-time">${esc(clockTime(it.at))}</span>
      <span class="tl-body"><b>${esc(it.title)}</b><span>${meta}</span></span>
      <span class="tl-chev">${I.chev}</span>
    </button>
    <div class="xp"><div class="xp-in">
      ${it.detail ? `<p class="tl-detail">${esc(it.detail)}</p>` : ''}
      ${actions(it)}
    </div></div>
  </li>`;
}

const openJobs = (db) => db.inbox.filter((m) => ['yeni', 'iletildi', 'yapiliyor'].includes(m.status));

function viewBrief() {
  const db = state.db;
  const { h } = istanbulNow();
  const greet = h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler';
  const date = new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const today = dayKey(new Date().toISOString());
  const todays = db.activity.filter((a) => dayKey(a.at) === today);
  const latest = db.reports[0];
  const open = openJobs(db);
  const stuck = db.inbox.filter((m) => m.status === 'takildi');
  const st = agentStatuses();
  const team = AGENTS.filter((a) => !a.human);
  const working = team.filter((a) => st[a.id] === 'working').length;

  const metricCards = Object.entries(db.metrics || {}).map(([platform, m]) => {
    const vals = Object.entries(m.values || {}).slice(0, 4);
    if (!vals.length) return '';
    return `<article class="kc metric">
      <header><h4>${esc(SCOPE[platform] || platform)}</h4><span>${esc(m.handle || '')}</span></header>
      <div class="kp-grid">${vals.map(([k, v]) => kpiTile(k, String(v), /^[+\-−]/.test(String(v)) ? '' : '')).join('')}</div>
      <footer>${esc(m.period || '')} · ${esc(ago(m.at))} güncellendi</footer>
    </article>`;
  }).join('');

  const lead = latest ? `<article class="kc report-lead">
      <header><span class="lbl">${esc(PERIOD[latest.period] || 'Rapor')} · ${esc(SCOPE[latest.scope] || '')}</span><span class="muted">${esc(ago(latest.at))}</span></header>
      <h4>${esc(latest.title)}</h4>
      ${latest.summary ? `<p class="clamp2">${esc(latest.summary)}</p>` : ''}
      ${latest.metrics && latest.metrics.length ? `<div class="kp-row">${latest.metrics.slice(0, 3).map((m) => kpiTile(m.label, m.value, m.delta)).join('')}</div>` : ''}
      <button class="link-btn" type="button" data-open-report="${esc(latest.id)}">Raporu oku ${I.chev}</button>
    </article>` : `<article class="kc empty"><h4>İlk rapor henüz gelmedi</h4><p>Asistan her sabah günlük brifingi buraya bırakır. Hemen istersen “Ofise yaz”a “günlük rapor ver” yaz.</p></article>`;

  return `<section class="pg">
    ${pgHead(`${greet}, ${esc(founderName())}`, esc(date))}
    <div class="grid-hero">
      <article class="kc hero">
        <div class="hero-ring">${ring(working, team.length)}<div class="hero-num"><b data-count="${working}">${working}</b><span>/ ${team.length}</span></div></div>
        <div class="hero-text">
          <h3>${working ? `${working} ajan çalışıyor` : 'Tüm ajanlar hazır'}</h3>
          <p>${open.length ? `${open.length} açık iş sırada.` : 'Bekleyen iş yok.'} Bugün ${todays.length} teslim.</p>
          <div class="hero-actions"><button class="link-btn" type="button" data-go="inbox">İşlere git ${I.chev}</button></div>
        </div>
      </article>
      <div class="stat-col">
        ${statTile('Açık iş', open.length)}
        ${statTile('Bugün biten', todays.length)}
        ${statTile('Takılan', stuck.length, stuck.length ? 'is-warn' : '')}
      </div>
    </div>
    ${stuck.length ? `<article class="kc attn">
      <header><h4><i class="dot-red"></i>Senden bekleyen ${stuck.length} iş</h4></header>
      <ul class="plain">${stuck.slice(0, 3).map((m) => `<li data-task="${esc(m.id)}" class="attn-row task is-link" role="button" tabindex="0"><div><b>${esc(m.text)}</b><span>${esc(m.blocked || 'Sebep yazılmamış.')}</span></div>${I.chev}</li>`).join('')}</ul>
    </article>` : ''}
    ${secHead('Son rapor')}
    ${lead}
    ${metricCards ? `${secHead('Platformlar')}<div class="grid-2">${metricCards}</div>` : ''}
    ${secHead('Bugün yapılanlar', todays.length > 4 ? '<button class="link-btn" type="button" data-go="activity">Tümü ' + I.chev + '</button>' : '')}
    ${todays.length ? `<ul class="timeline is-flat">${todays.slice(0, 5).map((it) => timelineItem(it, true)).join('')}</ul>` : '<p class="muted pad">Bugün henüz kayıt yok. Bir iş bittiğinde burada görünür.</p>'}
  </section>`;
}

function viewReports() {
  const db = state.db;
  if (state.openReport) {
    const r = db.reports.find((x) => x.id === state.openReport);
    if (r) {
      return `<section class="pg pg-detail">
        <button class="back" type="button" data-back>${I.back} Raporlar</button>
        ${pgHead(esc(r.title), `${esc(PERIOD[r.period] || 'Rapor')} · ${esc(SCOPE[r.scope] || r.scope)} · ${esc(agentName(r.agent))} · ${esc(dayLabel(r.at))} ${esc(clockTime(r.at))}`)}
        ${r.metrics && r.metrics.length ? `<div class="kp-row big">${r.metrics.map((m) => kpiTile(m.label, m.value, m.delta)).join('')}</div>` : ''}
        ${deltaChart(r.metrics)}
        ${r.summary ? `<p class="callout">${esc(r.summary)}</p>` : ''}
        <article class="kc prose"><div class="md">${md(r.body)}</div></article>
        <div class="row-actions">
          ${safeUrl(r.session) ? `<a class="mini-btn" href="${esc(r.session)}" target="_blank" rel="noopener">Sohbete git</a>` : ''}
          <button class="mini-btn" type="button" data-feedback="report:${esc(r.id)}">Geri bildirim yaz</button>
        </div>
      </section>`;
    }
    state.openReport = null;
  }
  const filters = [['hepsi', 'Hepsi'], ['gunluk', 'Günlük'], ['haftalik', 'Haftalık'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['web', 'Web']];
  const f = state.reportFilter;
  const list = db.reports.filter((r) => f === 'hepsi' || r.period === f || r.scope === f);
  const withDelta = list.find((r) => (r.metrics || []).filter((m) => deltaNum(m.delta) !== null).length >= 2);
  return `<section class="pg">
    ${pgHead('Raporlar', `${db.reports.length} rapor`)}
    <div class="seg" role="group" aria-label="Rapor filtresi">${filters.map(([k, l]) => `<button class="seg-b" type="button" data-filter="${k}" aria-pressed="${k === f}">${l}</button>`).join('')}</div>
    ${withDelta ? `<article class="kc chart"><header><h4>Değişim</h4><span class="muted">${esc(withDelta.title)}</span></header>${deltaChart(withDelta.metrics, true)}</article>` : ''}
    ${list.length ? `<ul class="rep-list">${list.map((r) => `<li class="kc rep" data-open-report="${esc(r.id)}" tabindex="0" role="button">
      <div class="rep-top"><span class="lbl">${esc(PERIOD[r.period] || 'Rapor')} · ${esc(SCOPE[r.scope] || r.scope)}</span><span class="muted">${esc(ago(r.at))}</span></div>
      <h4>${esc(r.title)}</h4>
      ${r.summary ? `<p class="clamp2">${esc(r.summary)}</p>` : ''}
      ${r.metrics && r.metrics.length ? `<div class="chips">${r.metrics.filter((m) => m.delta).slice(0, 3).map((m) => `<span class="chip-d ${deltaCls(m.delta)}">${esc(m.label)} ${esc(m.delta)}</span>`).join('')}</div>` : ''}
    </li>`).join('')}</ul>` : `<article class="kc empty"><h4>Bu filtrede rapor yok</h4><p>“Ofise yaz”a örneğin “Instagram haftalık analizini ver” yaz, İstatistik Analisti hazırlar.</p></article>`}
  </section>`;
}

// Bars for the metrics that carry a change (+18%, -4%). Width is only the size of the change.
function deltaChart(metrics, bare = false) {
  const rows = (metrics || []).map((m) => ({ m, n: deltaNum(m.delta) })).filter((x) => x.n !== null);
  if (rows.length < 2) return '';
  const max = Math.max(...rows.map((x) => Math.abs(x.n)), 1);
  const body = `<ul class="bars">${rows.map(({ m, n }) => `<li class="bar-row">
    <span class="bar-l">${esc(m.label)}</span>
    <span class="bar-track"><i class="bar ${n < 0 ? 'neg' : 'pos'}" style="--w:${Math.max(4, Math.round((Math.abs(n) / max) * 50))}%"></i></span>
    <span class="bar-v ${deltaCls(m.delta)}">${esc(m.delta)}</span>
  </li>`).join('')}</ul>`;
  return bare ? body : `<article class="kc chart"><header><h4>Değişim</h4></header>${body}</article>`;
}

// Work given to the office. Each row says whether it is done; tapping it opens
// the task: its steps, replies and deliverables (videos, sites, images).
const KIND = { video: 'Video', image: 'Görsel', site: 'Site', file: 'Dosya', link: 'Bağlantı' };
const KIND_PLURAL = { video: 'video', image: 'görsel', site: 'site', file: 'dosya', link: 'bağlantı' };
const fileUrl = (u) => (/^\/api\/file\?id=file_[a-z0-9]+$/.test(String(u || '')) ? String(u) : safeUrl(u));
const foldTr = (x) => String(x || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');

function taskHaystack(m) {
  return foldTr([
    m.text, m.project, agentName(m.agent), ...(m.agents || []).map(agentName),
    ...(m.replies || []).map((r) => r.text), ...(m.steps || []).map((st) => st.note),
    ...(m.deliverables || []).map((d) => `${d.title} ${KIND[d.type]} ${d.url}`),
    ...(m.attachments || []).map((a) => a.title),
  ].filter(Boolean).join(' \n '));
}

function highlight(text, q) {
  const safe = esc(text);
  if (!q) return safe;
  // Mark matches on the folded text, mapped back to the original characters.
  const src = String(text || '');
  const folded = foldTr(src);
  if (folded.length !== src.length) return safe;
  const out = [];
  let i = 0;
  for (;;) {
    const j = folded.indexOf(q, i);
    if (j < 0) break;
    out.push(esc(src.slice(i, j)), '<mark>', esc(src.slice(j, j + q.length)), '</mark>');
    i = j + q.length;
  }
  if (!out.length) return safe;
  out.push(esc(src.slice(i)));
  return out.join('');
}

function deliverableSummary(m) {
  const counts = {};
  for (const d of m.deliverables || []) counts[d.type] = (counts[d.type] || 0) + 1;
  return Object.entries(counts).map(([k, n]) => `<span class="dl-chip dl-${esc(k)}">${n} ${esc(KIND_PLURAL[k] || k)}</span>`).join('');
}

const TASK_STATE = { yeni: 'Sırada', iletildi: 'Sırada', yapiliyor: 'Yapılıyor', takildi: 'Takıldı', tamam: 'Yapıldı', arsiv: 'Arşivde' };
const taskCls = (m) => (m.status === 'takildi' ? 'attn' : m.status === 'tamam' ? 'done' : m.status === 'yapiliyor' ? 'run' : 'wait');
const stepDone = (m) => (m.steps || []).filter((x) => x.status === 'tamam').length;
function taskIcon(m) {
  const cls = taskCls(m);
  if (cls === 'done') return `<span class="tk-ic is-done">${I.check}</span>`;
  if (cls === 'attn') return '<span class="tk-ic is-attn">!</span>';
  if (m.steps && m.steps.length) {
    const c = 2 * Math.PI * 8;
    return `<span class="tk-ic is-prog"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" class="r-bg"/><circle cx="10" cy="10" r="8" class="r-fg" style="--c:${c.toFixed(1)};--o:${(c * (1 - stepDone(m) / m.steps.length)).toFixed(1)}"/></svg></span>`;
  }
  return `<span class="tk-ic ${cls === 'run' ? 'is-run' : 'is-wait'}"></span>`;
}
const taskTeam = (m) => (m.steps ? m.steps.map((s) => s.agent) : [m.agent]);
function stack(ids) {
  const shown = ids.slice(0, 3);
  return `<span class="stack">${shown.map((id) => avatar(id)).join('')}${ids.length > 3 ? `<span class="avatar more">+${ids.length - 3}</span>` : ''}</span>`;
}

function taskRows() {
  const db = state.db;
  const q = foldTr(state.taskQuery || '').trim();
  const kind = state.taskKind || 'all';
  const stat = state.taskStatus || 'aktif';
  let items = db.inbox.filter((m) => m.status !== 'arsiv');
  if (kind !== 'all') items = items.filter((m) => (m.deliverables || []).some((d) => d.type === kind));
  if (stat === 'aktif') items = items.filter((m) => m.status !== 'tamam');
  else if (stat === 'biten') items = items.filter((m) => m.status === 'tamam');
  let matched = items;
  let rest = [];
  if (q) {
    const words = q.split(/\s+/).filter(Boolean);
    const scored = items.map((m) => {
      const hay = taskHaystack(m);
      const hits = words.filter((w) => hay.includes(w)).length;
      const inTitle = words.filter((w) => foldTr(m.text).includes(w)).length;
      return { m, score: hits * 10 + inTitle * 3 };
    });
    matched = scored.filter((x) => x.score > 0).sort((x, y) => y.score - x.score).map((x) => x.m);
    rest = scored.filter((x) => x.score === 0).map((x) => x.m);
  }
  const row = (m, dim) => {
    const cls = taskCls(m);
    const n = (m.steps || []).length;
    const last = (m.replies || []).slice(-1)[0];
    const team = taskTeam(m);
    return `<li class="tk tk-${cls} task is-link${dim ? ' is-dim' : ''}" data-task="${esc(m.id)}" tabindex="0" role="button" aria-label="${esc(m.text)}: ayrıntılar">
      ${taskIcon(m)}
      <div class="tk-main">
        <p class="tk-title">${highlight(m.text, q)}</p>
        <p class="tk-meta"><span class="st st-${cls}">${TASK_STATE[m.status] || m.status}</span>${n ? ` · ${stepDone(m)}/${n} adım` : ` · ${esc(agentName(m.agent))}`}${m.project ? ` · ${esc(m.project)}` : ''}${deliverableSummary(m)}</p>
        ${last && cls !== 'done' ? `<p class="tk-last">${esc(agentName(last.agent))}: ${highlight(last.text.slice(0, 110), q)}</p>` : ''}
      </div>
      <div class="tk-side">${stack(team)}<span class="tk-time">${esc(ago(m.at))}</span></div>
    </li>`;
  };
  if (!items.length) {
    const msg = kind !== 'all' ? `${KIND[kind]} teslim edilmiş iş yok.` : stat === 'aktif' ? 'Açık iş yok. Her şey yolunda.' : stat === 'biten' ? 'Biten iş henüz yok.' : '“Ofise yaz” ile ne istediğini yaz, doğru ajan işi alır.';
    return `<article class="kc empty"><h4>${esc(msg)}</h4></article>`;
  }
  const note = q ? `<p class="muted pad">${matched.length ? `${matched.length} işte geçiyor` : 'Hiçbir işte geçmiyor'}</p>` : '';
  // Open work is grouped by what it needs from the founder; a search keeps one list.
  if (stat !== 'biten' && !q) {
    const attn = matched.filter((m) => m.status === 'takildi');
    const run = matched.filter((m) => m.status === 'yapiliyor');
    const wait = matched.filter((m) => ['yeni', 'iletildi'].includes(m.status));
    const done = matched.filter((m) => m.status === 'tamam');
    const grp = (title, arr) => (arr.length ? `<div class="grp"><h5>${title} <i>${arr.length}</i></h5><ul class="tk-list kc">${arr.map((m) => row(m, false)).join('')}</ul></div>` : '');
    return grp('Dikkat gerekiyor', attn) + grp('Devam ediyor', run) + grp('Sırada', wait) + grp('Biten', done);
  }
  return `${note}<ul class="tk-list kc">${matched.map((m) => row(m, false)).join('')}${rest.map((m) => row(m, true)).join('')}</ul>`;
}

function deliverableHtml(d) {
  const url = fileUrl(d.url);
  if (!url) return '';
  const title = d.title ? `<p class="dl-title">${esc(d.title)}</p>` : '';
  const isFile = /^\/api\/file\?id=/.test(url);
  const save = isFile ? `<a class="mini-btn" href="${esc(url)}&dl=1" download>İndir</a>` : '';
  const by = `<p class="dl-by">${esc(KIND[d.type] || 'Teslimat')}, ${esc(agentName(d.agent))}, ${esc(ago(d.at))}</p>${save}`;
  if (d.type === 'video') return `<figure class="dl dl-video"><video controls playsinline preload="metadata" src="${esc(url)}"${safeUrl(d.poster) ? ` poster="${esc(d.poster)}"` : ''}></video><figcaption>${title}${by}</figcaption></figure>`;
  if (d.type === 'image') return `<figure class="dl dl-image"><a href="${esc(url)}" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="${esc(url)}" alt="${esc(d.title || 'Görsel')}"></a><figcaption>${title}${by}</figcaption></figure>`;
  if (d.type === 'site') return `<figure class="dl dl-site"><div class="dl-frame"><iframe loading="lazy" src="${esc(url)}" title="${esc(d.title || 'Site önizlemesi')}" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe></div><figcaption>${title}${by}<a class="mini-btn" href="${esc(url)}" target="_blank" rel="noopener">Siteyi aç</a></figcaption></figure>`;
  return `<figure class="dl dl-file"><figcaption>${title}${by}<a class="mini-btn" href="${esc(url)}" target="_blank" rel="noopener">Aç</a></figcaption></figure>`;
}

const stale = (m) => m.status === 'yeni' && Date.now() - new Date(m.at).getTime() > 2 * 3600 * 1000;

function viewTask(m) {
  const session = safeUrl(m.session);
  const done = m.status === 'tamam';
  const cls = taskCls(m);
  const dls = m.deliverables || [];
  const result = m.result || ((m.replies || []).slice(-1)[0] || {}).text;
  const stepLabel = (s) => (s.status === 'tamam' ? 'Yaptı' : s.status === 'yapiliyor' ? 'Yapıyor' : 'Sırada');
  return `<section class="pg pg-detail">
    <button class="back" type="button" data-task-back>${I.back} İşler</button>
    <header class="pg-h"><div>
      <span class="st-pill st-${cls}">${TASK_STATE[m.status] || m.status}</span>
      <h2 class="task-title">${esc(m.text)}</h2>
      <p>${esc(agentName(m.agent))}${m.project ? ` · ${esc(m.project)}` : ''} · ${esc(ago(m.at))}</p>
    </div></header>
    ${m.status === 'takildi' ? `<article class="kc attn"><header><h4><i class="dot-red"></i>İş takıldı</h4></header><p>${esc(m.blocked || 'Sebep yazılmamış.')} Aşağıdan cevap yaz ya da gerekeni ver, iş yeniden sıraya girer.</p></article>` : ''}
    ${stale(m) ? '<p class="muted pad">Postacı bu işi henüz almadı. Bulut postacısı saat başı bakar, sıradaki turda alınır.</p>' : ''}
    ${m.steps ? `<article class="kc"><header class="kc-h"><h4>Adımlar</h4><span class="muted">${stepDone(m)}/${m.steps.length}</span></header>
      <ol class="stps">${m.steps.map((s) => `<li class="stp is-${esc(s.status)}"><span class="stp-dot"></span><div><b>${esc(agentName(s.agent))}${s.agent === m.agent ? ' <small>lider</small>' : ''}</b><span>${stepLabel(s)}${s.note ? ` · ${esc(s.note)}` : ''}</span></div></li>`).join('')}</ol></article>` : ''}
    ${result && done ? `<p class="callout"><b>Sonuç</b>${esc(String(result).slice(0, 400))}</p>` : ''}
    ${(m.attachments || []).length ? `<article class="kc"><header class="kc-h"><h4>Eklediğin dosyalar</h4></header><div class="m-atts m-atts-task">${m.attachments.map(attachHtml).join('')}</div></article>` : ''}
    ${(m.revisions || []).length ? `<article class="kc"><header class="kc-h"><h4>İstediğin düzenlemeler</h4></header>${m.revisions.map((r) => `<p class="reply"><span class="reply-who">${esc(ago(r.at))}</span>${esc(r.text)}</p>`).join('')}</article>` : ''}
    <article class="kc"><header class="kc-h"><h4>Teslim edilenler</h4></header>
      ${dls.length ? `<div class="dl-grid">${dls.slice().reverse().map(deliverableHtml).join('')}</div>` : `<p class="muted">${done ? 'Bu işe dosya eklenmemiş. Sonuç aşağıdaki cevaplarda.' : 'İş bitince videolar, siteler ya da görseller burada görünür.'}</p>`}
    </article>
    ${(m.replies || []).length ? `<article class="kc"><header class="kc-h"><h4>Cevaplar</h4></header>${m.replies.slice().reverse().map((r) => `<p class="reply"><span class="reply-who">${esc(agentName(r.agent))} · ${esc(ago(r.at))}</span>${esc(r.text)}</p>`).join('')}</article>` : ''}
    <form class="card-form revise-form" data-revise="${esc(m.id)}">
      <label class="sr-only" for="revise-${esc(m.id)}">Düzenleme iste</label>
      <input id="revise-${esc(m.id)}" maxlength="2000" placeholder="${done ? 'Neyi değiştirelim?' : 'Ek not ya da değişiklik yaz'}" autocomplete="off">
      <button type="submit">Gönder</button>
    </form>
    <div class="row-actions">
      ${session ? `<a class="mini-btn" href="${esc(session)}" target="_blank" rel="noopener">Sohbette aç</a>` : ''}
      ${!done ? `<button class="mini-btn" type="button" data-inbox="${esc(m.id)}" data-set="tamam">Yapıldı say</button>` : ''}
      <button class="mini-btn" type="button" data-inbox="${esc(m.id)}" data-set="arsiv">Arşivle</button>
    </div>
  </section>`;
}

function viewInbox() {
  const open = state.openTask && state.db.inbox.find((m) => m.id === state.openTask);
  if (open) return viewTask(open);
  const db = state.db;
  const all = db.inbox.filter((m) => m.status !== 'arsiv');
  const n = { aktif: all.filter((m) => m.status !== 'tamam').length, biten: all.filter((m) => m.status === 'tamam').length, hepsi: all.length };
  const stats = [['aktif', 'Aktif'], ['biten', 'Biten'], ['hepsi', 'Hepsi']];
  const kinds = [['all', 'Tümü'], ['video', 'Video'], ['site', 'Site'], ['image', 'Görsel']];
  const s = state.taskStatus || 'aktif';
  const k = state.taskKind || 'all';
  return `<section class="pg">
    ${pgHead('İşler', `${n.aktif} aktif · ${n.biten} biten`)}
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Durum">${stats.map(([key, l]) => `<button class="seg-b" type="button" data-task-status="${key}" aria-pressed="${key === s}">${l} <i>${n[key]}</i></button>`).join('')}</div>
      <label class="search">${I.search}<span class="sr-only">İşlerde ara</span><input id="task-q" type="search" autocomplete="off" placeholder="Ara" value="${esc(state.taskQuery || '')}"></label>
    </div>
    <div class="seg seg-light" role="group" aria-label="Teslimat türü">${kinds.map(([key, l]) => `<button class="seg-b" type="button" data-task-kind="${key}" aria-pressed="${key === k}">${l}</button>`).join('')}</div>
    <div id="task-list">${taskRows()}</div>
  </section>`;
}

// Talk with the agents. Greetings fold into one quiet line so real work stays in view.
const isGreet = (c) => Boolean(c.auto || (c.from === 'kurucu' && !(c.attachments || []).length && greetingKind(String(c.text || '').trim())));
function chatMsg(c, first, mine) {
  return `<li class="msg ${mine ? 'is-me' : ''}${first ? ' is-first' : ''}">
    ${mine ? '' : first ? avatar(c.from) : '<span class="avatar ghost"></span>'}
    <div class="msg-body">
      ${!mine && first ? `<p class="msg-who">${esc(agentName(c.from))}</p>` : ''}
      ${(c.attachments || []).length ? `<div class="m-atts">${c.attachments.map(attachHtml).join('')}</div>` : ''}
      ${c.attachments && c.text === 'Ekteki dosyalar' ? '' : `<p class="msg-text">${esc(c.text)}</p>`}
      ${c.task ? `<button class="mini-btn msg-task" type="button" data-goto-task="${esc(c.task)}">İş açıldı, İşler'de gör</button>` : ''}
      <p class="msg-time">${esc(clockTime(c.at))}${mine && !c.answered ? ' · cevap bekleniyor' : ''}</p>
    </div>
  </li>`;
}
function chatRun(list) {
  let prev = null;
  return list.map((c) => {
    const first = !prev || prev.from !== c.from || new Date(c.at) - new Date(prev.at) > 5 * 60e3;
    prev = c;
    return chatMsg(c, first, c.from === 'kurucu');
  }).join('');
}

function viewChat() {
  const db = state.db;
  const items = (db.chat || []).slice(-120);
  const parts = [];
  let day = '';
  for (let i = 0; i < items.length;) {
    const c = items[i];
    const d = dayLabel(c.at);
    if (d !== day) { day = d; parts.push(`<li class="day-sep"><span>${esc(d)}</span></li>`); }
    if (isGreet(c)) {
      const run = [];
      while (i < items.length && isGreet(items[i]) && dayLabel(items[i].at) === d) run.push(items[i++]);
      const key = `greet:${run[0].id}`;
      const open = isOpen(key, i >= items.length);
      parts.push(`<li class="sys${open ? ' is-open' : ''}" data-xkey="${key}">
        <button class="sys-btn" type="button" data-toggle="${key}" aria-expanded="${open}">Selamlaşma · ${run.length} mesaj ${I.chev}</button>
        <div class="xp"><div class="xp-in"><ul class="chat chat-in">${chatRun(run)}</ul></div></div>
      </li>`);
      continue;
    }
    const run = [];
    while (i < items.length && !isGreet(items[i]) && dayLabel(items[i].at) === d) run.push(items[i++]);
    parts.push(chatRun(run));
  }
  const body = parts.length ? parts.join('') : '<li class="chat-empty"><b>Henüz konuşma yok</b><span>“Günaydın” yaz, ofis karşılık versin.</span></li>';
  return `<section class="pg pg-chat">
    ${pgHead('Mesajlar', 'Ajanlarla sohbet. İş verirsen İşler’e düşer.')}
    <div class="chat-scroll" id="chat-scroll"><ul class="chat" id="chat-list">${body}</ul></div>
    <form class="chat-form" data-chat-form data-drop="chat">
      <ul class="att-list" data-attach-list="chat"${attach.chat.length ? '' : ' hidden'}>${attachChips('chat')}</ul>
      <div class="chat-row">
        <label class="attach-btn" title="Dosya, video ya da fotoğraf ekle">
          <input type="file" multiple data-attach-input="chat" class="sr-only">
          ${I.clip}
          <span class="sr-only">Dosya ekle</span>
        </label>
        <label class="sr-only" for="chat-input">Ajanlara yaz</label>
        <input id="chat-input" maxlength="2000" placeholder="Mesaj yaz" autocomplete="off">
        <button type="submit" class="send" aria-label="Gönder">${I.send}</button>
      </div>
    </form>
  </section>`;
}

function viewActivity() {
  const db = state.db;
  if (!db.activity.length) {
    return `<section class="pg">${pgHead('Akış', 'Ajanların yaptığı her iş, saatiyle.')}<article class="kc empty"><h4>Akış boş</h4><p>Bir iş bittiğinde (bir post, bir site güncellemesi, bir kurgu) buraya düşer.</p></article></section>`;
  }
  const days = [];
  for (const it of db.activity.slice(0, 150)) {
    const d = dayLabel(it.at);
    const last = days[days.length - 1];
    if (last && last.d === d) last.items.push(it); else days.push({ d, items: [it] });
  }
  return `<section class="pg">
    ${pgHead('Akış', `${db.activity.length} kayıt`)}
    ${days.map(({ d, items }) => `<div class="dayg"><h5>${esc(d)}</h5><ul class="timeline">${items.map((it) => timelineItem(it)).join('')}</ul></div>`).join('')}
  </section>`;
}

function viewTeam() {
  const db = state.db;
  const st = agentStatuses();
  const label = { working: 'Çalışıyor', blocked: 'Takıldı', done: 'Hazır', idle: 'Hazır' };
  const today = dayKey(new Date().toISOString());
  const week = Date.now() - 7 * 864e5;
  const cnt = {};
  for (const a of db.activity) {
    const c = (cnt[a.agent] = cnt[a.agent] || { d: 0, w: 0 });
    if (dayKey(a.at) === today) c.d++;
    if (new Date(a.at).getTime() > week) c.w++;
  }
  const all = AGENTS.filter((a) => !a.human);
  const working = all.filter((a) => st[a.id] === 'working').length;
  const blocked = all.filter((a) => st[a.id] === 'blocked').length;
  const doneToday = db.activity.filter((a) => dayKey(a.at) === today).length;
  const f = state.teamFilter || 'hepsi';
  const pass = (a) => f === 'hepsi' || (f === 'calisan' && st[a.id] === 'working') || (f === 'takilan' && st[a.id] === 'blocked');
  const filters = [['hepsi', 'Hepsi', all.length], ['calisan', 'Çalışan', working], ['takilan', 'Takılan', blocked]];
  const row = (a) => {
    const rec = db.agents[a.id];
    const s = st[a.id] || 'idle';
    const c = cnt[a.id] || { d: 0, w: 0 };
    return `<li class="ag" data-open-agent="${a.id}" data-status="${s}" tabindex="0" role="button" aria-label="${esc(agentName(a.id))} kartını aç">
      <span class="ag-av">${avatar(a.id)}<i class="ag-dot"></i></span>
      <div class="ag-main">
        <p class="ag-name">${esc(agentName(a.id))}</p>
        <p class="ag-role">${esc(a.role)}</p>
        <p class="ag-note">${rec && rec.note ? `${esc(rec.note)} · ${esc(ago(rec.at))}` : 'Henüz iş yok'}</p>
      </div>
      <div class="ag-side"><span class="st-pill st-${s === 'working' ? 'run' : s === 'blocked' ? 'attn' : 'idle'}">${label[s]}</span><span class="ag-w">${c.w} / 7 gün</span></div>
    </li>`;
  };
  const depts = DEPARTMENTS.map((d) => {
    const people = all.filter((a) => a.dept === d.id);
    const shown = people.filter(pass);
    if (!people.length || !shown.length) return '';
    const w = people.filter((a) => st[a.id] === 'working').length;
    const b = people.filter((a) => st[a.id] === 'blocked').length;
    const key = `dept:${d.id}`;
    const open = isOpen(key, desktop() || w > 0 || b > 0 || f !== 'hepsi');
    return `<section class="dept kc${open ? ' is-open' : ''}" data-xkey="${key}">
      <button class="dept-h" type="button" data-toggle="${key}" aria-expanded="${open}">
        <span class="dept-t"><b>${esc(d.name)}</b><span>${people.length} ajan${w ? ` · ${w} çalışıyor` : ''}${b ? ` · ${b} takıldı` : ''}</span></span>
        <span class="dept-dots">${people.map((a) => `<i data-s="${st[a.id] || 'idle'}"></i>`).join('')}</span>
        <span class="tl-chev">${I.chev}</span>
      </button>
      <div class="xp"><div class="xp-in"><ul class="ag-list">${shown.map(row).join('')}</ul></div></div>
    </section>`;
  }).join('');
  return `<section class="pg">
    ${pgHead('Ekip', `${all.length} ajan · ${DEPARTMENTS.filter((d) => all.some((a) => a.dept === d.id)).length} departman`)}
    <div class="stat-row">
      ${statTile('Çalışan', working)}
      ${statTile('Bugün biten', doneToday)}
      ${statTile('Açık iş', openJobs(db).length)}
      ${statTile('Takılan', db.inbox.filter((m) => m.status === 'takildi').length + blocked, (blocked || db.inbox.some((m) => m.status === 'takildi')) ? 'is-warn' : '')}
    </div>
    <div class="seg" role="group" aria-label="Ekip filtresi">${filters.map(([k, l, n]) => `<button class="seg-b" type="button" data-team-filter="${k}" aria-pressed="${k === f}">${l} <i>${n}</i></button>`).join('')}</div>
    <div class="dept-grid">${depts || '<article class="kc empty"><h4>Bu filtrede ajan yok</h4></article>'}</div>
  </section>`;
}

const PROJ = { canli: ['live', 'Canlı'], yayinda: ['live', 'Canlı'], live: ['live', 'Canlı'], ready: ['live', 'Canlı'], gelistiriliyor: ['dev', 'Geliştiriliyor'], hata: ['err', 'Hata'], error: ['err', 'Hata'], down: ['err', 'Hata'], beklemede: ['hold', 'Beklemede'] };
const projState = (p) => PROJ[String(p.status || '').toLowerCase()] || ['hold', p.status || 'Durum yok'];
function viewProjects() {
  const db = state.db;
  const f = state.projFilter || 'hepsi';
  const list = db.projects.filter((p) => f === 'hepsi' || projState(p)[0] === f);
  const n = (k) => db.projects.filter((p) => projState(p)[0] === k).length;
  const filters = [['hepsi', 'Hepsi', db.projects.length], ['live', 'Canlı', n('live')], ['dev', 'Geliştirilen', n('dev')], ['err', 'Hata', n('err')]];
  const card = (p) => {
    const url = safeUrl(p.url);
    const [k, text] = projState(p);
    const host = url ? url.replace(/^https?:\/\//, '').replace(/\/$/, '') : 'adres yok';
    return `<article class="kc proj">
      <div class="pv" aria-hidden="true">
        <div class="pv-bar"><i></i><i></i><i></i><span>${esc(host)}</span></div>
        <div class="pv-body"><b>${esc(String(p.name || '?').trim().charAt(0).toUpperCase())}</b><span class="pv-l pv-l1"></span><span class="pv-l pv-l2"></span><span class="pv-l pv-l3"></span></div>
      </div>
      <div class="proj-main">
        <div class="proj-top"><h4>${esc(p.name)}</h4><span class="st-pill st-p-${k}">${esc(text)}</span></div>
        <p class="proj-url">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(host)}</a>` : esc(host)}</p>
        ${p.note ? `<p class="proj-note">${esc(p.note)}</p>` : ''}
        <p class="muted small">${p.kind === 'video' ? 'Video' : 'Web'} · ${esc(ago(p.updatedAt))}</p>
        <div class="row-actions">
          ${url ? `<a class="mini-btn is-primary" href="${esc(url)}" target="_blank" rel="noopener">Aç</a>` : ''}
          <button class="mini-btn" type="button" data-feedback="project:${esc(p.id)}">Geri bildirim yaz</button>
        </div>
      </div>
    </article>`;
  };
  return `<section class="pg">
    ${pgHead('Projeler', `${db.projects.length} proje · ${n('live')} canlı${n('err') ? ` · ${n('err')} hatalı` : ''}`)}
    <div class="seg" role="group" aria-label="Proje filtresi">${filters.map(([k, l, c]) => `<button class="seg-b" type="button" data-proj-filter="${k}" aria-pressed="${k === f}">${l} <i>${c}</i></button>`).join('')}</div>
    ${list.length ? `<div class="proj-grid">${list.map(card).join('')}</div>` : `<article class="kc empty"><h4>${db.projects.length ? 'Bu filtrede proje yok' : 'Proje kaydı yok'}</h4><p>${db.projects.length ? '' : 'Web Geliştirici yayına aldığı her siteyi buraya ekler.'}</p></article>`}
  </section>`;
}

const VIEWS = { team: viewTeam, brief: viewBrief, reports: viewReports, inbox: viewInbox, chat: viewChat, activity: viewActivity, projects: viewProjects };
const NAV_TITLE = { team: 'Ekip', brief: 'Brifing', reports: 'Raporlar', inbox: 'İşler', chat: 'Mesajlar', activity: 'Akış', projects: 'Projeler' };

const SKELETON = '<section class="pg"><div class="sk sk-h"></div><div class="sk sk-p"></div><div class="sk sk-c"></div><div class="sk sk-c"></div></section>';
let lastViewHtml = '';
let lastShown = '';
function renderView() {
  const view = $('#view');
  if (!state.db) { view.innerHTML = SKELETON; return; }
  const html = VIEWS[state.view]();
  // Polling re-renders every 30 s: skip when nothing changed, so a playing video
  // or a half-typed search is not thrown away.
  if (html === lastViewHtml && view.childElementCount) { updateBadge(); return; }
  const ae = document.activeElement;
  const keep = ae && (ae.id === 'task-q' || ae.id === 'chat-input') ? { id: ae.id, at: ae.selectionStart } : null;
  const chatDraft = $('#chat-input') ? $('#chat-input').value : '';
  const oldScroll = $('#chat-scroll');
  const stick = !oldScroll || oldScroll.scrollHeight - oldScroll.scrollTop - oldScroll.clientHeight < 90;
  const keepTop = oldScroll ? oldScroll.scrollTop : 0;
  const shownKey = `${state.view}|${state.openTask || ''}|${state.openReport || ''}`;
  const entering = shownKey !== lastShown;
  lastShown = shownKey;
  lastViewHtml = html;
  view.innerHTML = html;
  view.classList.toggle('is-chat', state.view === 'chat');
  const cs = $('#chat-scroll');
  if (cs) cs.scrollTop = stick ? cs.scrollHeight : keepTop;
  const ci = $('#chat-input');
  if (ci && chatDraft) ci.value = chatDraft;
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.at, keep.at); } catch { /* type=search */ } } }
  document.querySelectorAll('.tab[data-view]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === state.view)));
  const more = $('#tab-more');
  if (more) more.dataset.on = String(['reports', 'activity', 'projects'].includes(state.view));
  view.setAttribute('aria-labelledby', `tab-${state.view}`);
  if (entering) playEnter(view);
  updateBadge();
}

// A short rise-in when a page opens; numbers count up. Skipped for reduced motion.
function playEnter(view) {
  if (REDUCED) return;
  view.classList.remove('is-enter');
  void view.offsetWidth;
  view.classList.add('is-enter');
  clearTimeout(playEnter.t);
  playEnter.t = setTimeout(() => view.classList.remove('is-enter'), 1100);
  view.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count);
    if (!to) return;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 700);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  });
}

function updateBadge() {
  const seen = Number(store.get('office.inboxSeen') || 0);
  const fresh = state.db.inbox.filter((m) => (m.replies || []).some((r) => new Date(r.at).getTime() > seen)).length;
  const b = $('#inbox-badge');
  b.hidden = !fresh;
  b.textContent = fresh ? String(fresh) : '';
  const d = $('#dock-badge');
  d.hidden = !fresh;
  d.textContent = fresh ? String(fresh) : '';
  b.setAttribute('aria-label', fresh ? `${fresh} yeni cevap` : '');
}

// ------------------------------------------------------------------ cards

function openAgentCard(id) {
  const a = AGENT_BY_ID[id];
  if (!a) return;
  state.card = { type: 'agent', id };
  world && world.highlight(id);
  world && world.focusAgent(id);
  const db = state.db;
  const rec = db.agents[id];
  const st = agentStatuses()[id];
  const recent = db.activity.filter((x) => x.agent === id).slice(0, 3);
  const open = db.inbox.filter((m) => (m.agent === id || (m.agents || []).includes(id)) && ['yeni', 'iletildi', 'yapiliyor'].includes(m.status));
  const statusText = a.human ? 'Ofiste' : st === 'working' ? 'Çalışıyor' : st === 'blocked' ? 'Senden bilgi bekliyor' : st === 'done' ? 'Son işi teslim etti' : 'Hazır, iş bekliyor';
  const card = $('#card');
  card.innerHTML = `
    <div class="card-head">
      ${avatar(id, true)}
      <div>
        <h2 class="card-name">${esc(agentName(id))}</h2>
        <p class="card-dept">${esc(DEPT_BY_ID[a.dept].name)}</p>
      </div>
      <button class="card-close" type="button" data-close aria-label="Kartı kapat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8"/></svg></button>
    </div>
    <p class="card-role">${esc(a.role)}</p>
    ${AGENT_MODELS[id] ? `<p class="card-model">Çalıştığı yapay zekâ: <b>${esc(MODEL_LABEL[AGENT_MODELS[id].model])}</b>, ${esc(EFFORT_LABEL[AGENT_MODELS[id].effort])} çaba${AGENT_MODELS[id].xhigh ? ` (${esc(AGENT_MODELS[id].xhigh)}: ekstra yüksek)` : ''}</p>` : ''}
    <p class="card-status"><span class="dot ${st}" aria-hidden="true"></span>${statusText}${rec && rec.note && !a.human ? `, ${esc(rec.note)}` : ''}${rec && !a.human ? ` <span style="color:var(--text-faint)">${esc(ago(rec.at))}</span>` : ''}</p>
    ${open.length ? `<p class="card-sec">Üzerindeki işler</p><ul class="list">${open.map((m) => `<li class="row" style="grid-template-columns:1fr auto"><div><p class="row-title">${esc(m.text)}</p></div><span class="status status-${esc(m.status)}">${esc(INBOX_STATUS[m.status])}</span></li>`).join('')}</ul>` : ''}
    ${recent.length ? `<p class="card-sec">Son işleri</p><ul class="list">${recent.map((x) => `<li class="row" style="grid-template-columns:1fr auto"><div><p class="row-title">${esc(x.title)}</p>${x.project ? `<p class="row-meta">${esc(x.project)}</p>` : ''}</div><span class="row-time">${esc(ago(x.at))}</span></li>`).join('')}</ul>` : ''}
    ${a.human
      ? `<form class="card-form" data-name-form><label class="sr-only" for="founder-name">Adın</label><input id="founder-name" maxlength="40" placeholder="Ofiste görünecek adın" value="${esc(db.founderName || '')}"><button type="submit">Kaydet</button></form>`
      : `<form class="card-form" data-agent-form="${esc(id)}"><label class="sr-only" for="agent-msg">${esc(a.name)} ajanına yaz</label><input id="agent-msg" maxlength="4000" placeholder="${esc(a.name)} ajanına yaz"><button type="submit">Gönder</button></form>`}
  `;
  card.hidden = false;
  syncInsets();
}

const ROOM_PHOTOS = new Set(['yonetim', 'icerik', 'sosyal', 'kurgu', 'satis', 'tasarim', 'gece']);
function openDeptCard(deptId) {
  const d = DEPT_BY_ID[deptId];
  if (!d) return;
  state.card = { type: 'dept', id: deptId };
  world && world.highlight(null);
  world && world.focusDept(deptId);
  const people = AGENTS.filter((a) => a.dept === deptId);
  const st = agentStatuses();
  const working = people.filter((a) => st[a.id] === 'working').length;
  const card = $('#card');
  card.innerHTML = `
    <div class="card-head">
      <span class="avatar avatar-lg" style="--tone:${d.tone}" aria-hidden="true">${people.length}</span>
      <div>
        <h2 class="card-name">${esc(d.name)}</h2>
        <p class="card-dept">${people.length} kişi, ${working ? `${working} tanesi çalışıyor` : 'hepsi hazır'}</p>
      </div>
      <button class="card-close" type="button" data-close aria-label="Kartı kapat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.8"/></svg></button>
    </div>
    ${ROOM_PHOTOS.has(deptId) ? `<img class="room-photo" src="/assets/img/rooms/${deptId}.jpg" alt="${esc(d.name)} odası" loading="lazy" width="1376" height="768">` : ''}
    <ul class="list agent-list" style="margin-top:12px">${people.map((a) => `<li class="row" data-open-agent="${a.id}" tabindex="0" role="button" aria-label="${esc(agentName(a.id))} kartını aç">
      ${avatar(a.id)}
      <div><p class="row-title">${esc(agentName(a.id))}</p><p class="row-meta">${esc(a.role)}</p></div>
    </li>`).join('')}</ul>
  `;
  card.hidden = false;
  syncInsets();
}

function closeCard() {
  state.card = null;
  $('#card').hidden = true;
  world && world.highlight(null);
  syncInsets();
}

// ------------------------------------------------------------------ data

async function refresh({ quiet = false } = {}) {
  try {
    const data = await api('/api/state');
    const prev = state.known;
    state.db = data.db;
    const ids = knownIds(data.db);
    if (prev && !quiet) {
      const newReports = data.db.reports.filter((r) => !prev.has(r.id));
      const newActs = data.db.activity.filter((a) => !prev.has(a.id));
      const newReplies = data.db.inbox.flatMap((m) => (m.replies || []).filter((r) => !prev.has(`${m.id}:${r.at}`)).map((r) => ({ m, r })));
      newReports.slice(0, 2).forEach((r, i) => setTimeout(() => { fly(r.agent, 'kurucu', 'Yeni rapor'); toast(`${agentName(r.agent)}: ${r.title}`); }, i * 900));
      newActs.slice(0, 3).forEach((a, i) => setTimeout(() => fly(a.agent, 'kurucu', 'Teslim'), 400 + i * 700));
      newReplies.slice(0, 2).forEach(({ m, r }) => toast(`${agentName(r.agent)} cevap yazdı: ${r.text.slice(0, 90)}`));
      const newChat = (data.db.chat || []).filter((c) => !prev.has(c.id) && c.from !== 'kurucu' && !c.auto);
      newChat.slice(0, 3).forEach((c, i) => setTimeout(() => { world && world.say(c.from, c.text); toast(`${agentName(c.from)}: ${c.text.slice(0, 90)}`); }, i * 800));
    }
    state.known = ids;
    applyStatuses();
    renderView();
    if (state.card) state.card.type === 'agent' ? openAgentCard(state.card.id) : openDeptCard(state.card.id);
    return data;
  } catch (err) {
    if (err.status === 401) location.reload();
    else if (!quiet) toast('Ofis verisi alınamadı. Bağlantını kontrol et, 30 saniye içinde yeniden denenecek.');
    return null;
  }
}

function knownIds(db) {
  return new Set([
    ...db.reports.map((r) => r.id), ...db.activity.map((a) => a.id),
    ...db.inbox.flatMap((m) => (m.replies || []).map((r) => `${m.id}:${r.at}`)),
    ...(db.chat || []).map((c) => c.id),
  ]);
}

// ------------------------------------------------------------------ attachments
// Files the founder adds to a chat line or a task. Each is uploaded at once in
// 4 MB parts (/api/upload) and sent as { type, url, title, size, mime }.
const MAX_FILE = 150 * 1024 * 1024;
const attach = { chat: [], cmd: [] };
let attachSeq = 0;

function fileType(mime, name) {
  if (/^video\//.test(mime) || /\.(mp4|mov|webm|m4v)$/i.test(name)) return 'video';
  if (/^image\//.test(mime) || /\.(png|jpe?g|gif|webp|avif|heic)$/i.test(name)) return 'image';
  return 'file';
}

function fmtSize(n) {
  if (!n) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0).replace('.', ',')} MB`;
}

async function uploadFile(item, file) {
  const meta = await api('/api/upload', { method: 'POST', body: { name: file.name, type: file.type, size: file.size } });
  for (let n = 0; n < meta.parts; n += 1) {
    const part = file.slice(n * meta.partSize, Math.min(file.size, (n + 1) * meta.partSize));
    let ok = false;
    for (let tryNo = 0; tryNo < 3 && !ok; tryNo += 1) {
      const res = await fetch(`/api/upload?id=${encodeURIComponent(meta.id)}&part=${n}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: part, credentials: 'same-origin',
      }).catch(() => null);
      ok = !!(res && res.ok);
    }
    if (!ok) throw new Error(`${file.name} yüklenemedi.`);
    item.progress = (n + 1) / meta.parts;
    drawAttach(item.slot);
  }
  item.url = meta.url;
  item.done = true;
  drawAttach(item.slot);
}

function addFiles(slot, files) {
  for (const file of [...files]) {
    if (!file || !file.size) continue;
    if (file.size > MAX_FILE) { toast(`${file.name} 150 MB sınırını aşıyor.`); continue; }
    if (attach[slot].length >= 10) { toast('Bir mesaja en fazla 10 dosya eklenir.'); break; }
    const type = fileType(file.type, file.name);
    const item = {
      key: `a${(attachSeq += 1)}`, slot, name: file.name, size: file.size, mime: file.type, type, progress: 0,
      preview: type !== 'file' ? URL.createObjectURL(file) : '',
    };
    item.promise = uploadFile(item, file).catch((err) => { item.error = err.message || 'Yüklenemedi'; drawAttach(slot); });
    attach[slot].push(item);
  }
  drawAttach(slot);
}

function removeAttach(slot, key) {
  const i = attach[slot].findIndex((a) => a.key === key);
  if (i < 0) return;
  const [a] = attach[slot].splice(i, 1);
  if (a.preview) URL.revokeObjectURL(a.preview);
  drawAttach(slot);
}

function attachChips(slot) {
  return attach[slot].map((a) => {
    const pct = Math.round((a.progress || 0) * 100);
    const thumb = a.type === 'image' ? `<img src="${esc(a.preview)}" alt="">`
      : a.type === 'video' ? `<video src="${esc(a.preview)}" muted preload="metadata"></video>`
      : '<span class="att-icon" aria-hidden="true">DOSYA</span>';
    const status = a.error ? 'yüklenemedi' : a.done ? fmtSize(a.size) : `%${pct}`;
    return `<li class="att${a.error ? ' is-error' : a.done ? ' is-done' : ''}">
      <span class="att-thumb">${thumb}</span>
      <span class="att-info"><span class="att-name">${esc(a.name)}</span><span class="att-status">${esc(status)}</span></span>
      ${a.done || a.error ? '' : `<span class="att-bar" style="--p:${pct}%"></span>`}
      <button type="button" class="att-x" data-att-remove="${esc(slot)}:${esc(a.key)}" aria-label="${esc(a.name)} kaldır">×</button>
    </li>`;
  }).join('');
}

function drawAttach(slot) {
  const ul = document.querySelector(`[data-attach-list="${slot}"]`);
  if (ul) { ul.innerHTML = attachChips(slot); ul.hidden = !attach[slot].length; }
}

// Waits for uploads, drops failed ones, empties the slot. null = nothing to send yet.
async function takeAttach(slot) {
  const items = attach[slot];
  if (!items.length) return [];
  if (items.some((a) => !a.done && !a.error)) toast('Dosyalar yükleniyor, bitince gönderilecek.');
  await Promise.all(items.map((a) => a.promise));
  const ok = items.filter((a) => a.done);
  if (ok.length < items.length) toast(`${items.length - ok.length} dosya yüklenemedi, gönderilmedi.`);
  attach[slot] = [];
  for (const a of items) if (a.preview) URL.revokeObjectURL(a.preview);
  drawAttach(slot);
  return ok.map((a) => ({ type: a.type, url: a.url, title: a.name, size: a.size, mime: a.mime }));
}

function attachHtml(a) {
  const url = fileUrl(a.url);
  if (!url) return '';
  const name = esc(a.title || 'Dosya');
  if (a.type === 'image') return `<a class="m-att m-img" href="${esc(url)}" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="${esc(url)}" alt="${name}"></a>`;
  if (a.type === 'video') return `<video class="m-att m-video" controls playsinline preload="metadata" src="${esc(url)}"></video>`;
  return `<a class="m-att m-file" href="${esc(url)}&dl=1" target="_blank" rel="noopener"><span class="att-icon" aria-hidden="true">DOSYA</span><span>${name}<small>${esc(fmtSize(a.size))}</small></span></a>`;
}

// Talk, not work: goes to the chat. A greeting turns the whole office round.
async function sendChat(text, { to, attachments } = {}) {
  const clean = String(text || '').trim();
  if (!clean && !(attachments && attachments.length)) return null;
  try {
    const res = await api('/api/write', { method: 'POST', body: { op: 'chat.add', data: { text: clean, to, attachments } } });
    const out = res.results[0];
    if (out.greeting && world) world.greet(out.replies);
    if (out.task) {
      const team = out.task.agents && out.task.agents.length ? out.task.agents : [out.task.agent];
      team.forEach((a, i) => setTimeout(() => fly('kurucu', a, 'Dosyalı iş'), i * 450));
      toast(`${team.map(agentName).join(', ')} işi dosyalarıyla aldı. İşler'de görünür.`);
    }
    await refresh({ quiet: true });
    state.known = knownIds(state.db);
    if (state.view === 'chat') { renderView(); scrollChat(); }
    return out;
  } catch (err) {
    toast(`Gönderilemedi: ${err.message}`);
    return null;
  }
}

function scrollChat() {
  const v = $('#chat-scroll') || $('#view');
  v.scrollTop = v.scrollHeight;
}

async function sendNote(text, { agent, ref, attachments } = {}) {
  const clean = String(text || '').trim();
  const files = attachments && attachments.length ? attachments : undefined;
  if (!clean && !files) return null;
  if (!ref && !files && greetingKind(clean)) {
    const out = await sendChat(clean, { to: agent });
    return out ? { chat: true, ...out } : null;
  }
  try {
    const res = await api('/api/write', { method: 'POST', body: { op: 'inbox.add', data: { text: clean, agent, ref, attachments: files } } });
    const msg = res.results[0];
    const team = msg.agents && msg.agents.length ? msg.agents : [msg.agent];
    team.forEach((a, i) => setTimeout(() => fly('kurucu', a, i === 0 && team.length > 1 ? 'Ekip işi' : `${founderName()}'dan yeni iş`), i * 450));
    toast(`${team.length > 1 ? `${team.map(agentName).join(', ')} birlikte` : agentName(msg.agent)} işi aldı. ${msg.session ? 'İlgili sohbete iletilecek.' : 'Postacı bir sonraki turda sohbete taşıyacak.'}`);
    await refresh({ quiet: true });
    return msg;
  } catch (err) {
    toast(`Gönderilemedi: ${err.message}`);
    return null;
  }
}

// ------------------------------------------------------------------ clock

function tickClock() {
  const now = istanbulNow();
  $('#clock-time').textContent = now.text;
  const auto = modeForHour(now.h);
  const mode = state.modeOverride || auto;
  $('#clock-mode').textContent = MODE_NAME[mode] + (state.modeOverride ? '' : '');
  $('#clock-chip').setAttribute('aria-label', `İstanbul ${now.text}, ofis ışığı ${MODE_NAME[mode]}. Değiştirmek için bas.`);
  if (mode !== state.mode) {
    state.mode = mode;
    if (document.body.dataset.stage === 'office') document.body.dataset.mode = mode;
    world && world.setMode(mode);
  }
}

// Tell the 3D view how much of the screen the interface covers.
function syncInsets() {
  if (!world) return;
  const panel = $('#panel');
  const card = $('#card');
  const panelOpen = !panel.classList.contains('is-hidden');
  if (window.innerWidth <= 820) world.setInsets({ right: 0, bottom: 0 });
  else world.setInsets({ left: card.hidden ? 0 : card.offsetWidth + 28, right: panelOpen ? panel.offsetWidth + 28 : 0, bottom: 0 });
}

function setPage(on) {
  document.body.dataset.page = on ? 'panel' : '';
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', on ? '#F7F7F5' : '#06070a');
  setMore(false);
  if (on) { setCommand(false); closeCard(); setPanel(true); state.pageSeen = true; lastShown = ''; renderView(); const v = $('#view'); if (v) v.scrollTop = 0; }
  $('#panel-btn').setAttribute('aria-expanded', String(on));
  syncInsets();
}

// "Daha": the three less used pages open as a small sheet above the bottom bar (iPhone).
function setMore(open) {
  const t = $('#tab-more');
  if (!t) return;
  $('.tabs').classList.toggle('more-open', open);
  t.setAttribute('aria-expanded', String(open));
  $('#more-scrim').hidden = !open;
}

function setPanel(open) {
  $('#panel').classList.toggle('is-hidden', !open);
  $('#hud').classList.toggle('panel-hidden', !open);
  $('#panel-btn').setAttribute('aria-expanded', String(open));
  if (open && window.innerWidth <= 820) setCommand(false);
  syncInsets();
}

function setCommand(open) {
  $('#command').hidden = !open;
  $('#write-btn').setAttribute('aria-expanded', String(open));
  if (open) {
    if (window.innerWidth <= 820) setPanel(false);
    $('#command-input').focus();
  }
}
window.addEventListener('resize', () => { if (document.body.dataset.stage === 'office') syncInsets(); });

// ------------------------------------------------------------------ boot

// The lift: doors close on the veil, the floor counts up, a soft chime, the doors open on the office.
function elevatorStart() {
  const el = $('#elevator');
  const floor = $('#elev-floor');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ac = null;
  const tone = (f, at, dur, vol) => {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ac.currentTime + at);
      g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + at);
      o.stop(ac.currentTime + at + dur + 0.05);
    } catch { /* sound is optional */ }
  };
  return {
    show() {
      if (reduced) return;
      floor.textContent = '0';
      el.hidden = false;
      el.classList.remove('is-open');
      void el.offsetWidth;
      el.classList.add('is-on');
    },
    ride() {
      if (reduced) return Promise.resolve();
      return new Promise((resolve) => {
        const top = 24;
        const t0 = performance.now();
        const dur = 3400;
        tone(110, 0, 3.2, 0.05);
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / dur);
          floor.textContent = String(Math.round((1 - Math.pow(1 - k, 2)) * top));
          if (k < 1) requestAnimationFrame(step); else resolve();
        };
        step();
      });
    },
    open() {
      if (reduced || el.hidden) return;
      tone(880, 0, 0.9, 0.08);
      tone(660, 0.35, 1.1, 0.07);
      setTimeout(() => el.classList.add('is-open'), 700);
      setTimeout(() => { el.hidden = true; el.classList.remove('is-on', 'is-open'); }, 2600);
    },
  };
}

function setWalkUi(on) {
  const b = $('#walk-btn');
  b.setAttribute('aria-pressed', String(on));
  $('#walk-label').textContent = on ? 'Üstten bak' : 'Yürü';
}

async function enterOffice() {
  const go = $('#go-btn');
  go.disabled = true;
  try { await api('/api/login', { method: 'POST', body: {} }); await refresh({ quiet: true }); } catch { /* open office */ }
  $('#gate').classList.add('is-leaving');
  const veil = $('#veil');
  const lift = elevatorStart();
  await world.goToOffice({ onVeil: () => { veil.classList.add('is-on'); lift.show(); } });
  setWalkUi(false);
  await lift.ride();
  document.body.dataset.stage = 'office';
  document.body.dataset.mode = state.mode;
  $('#world').classList.add('is-office');
  $('#gate').hidden = true;
  $('#hud').hidden = false;
  setPanel(false);
  applyStatuses();
  renderView();
  requestAnimationFrame(() => {
    veil.classList.remove('is-on');
    $('#hud').classList.add('is-in');
    lift.open();
  });
  setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}

function bind() {
  $('#go-btn').addEventListener('click', enterOffice);
  const logout = async () => {
    try { await api('/api/login', { method: 'DELETE' }); } catch { /* cookie may already be gone */ }
    location.reload();
  };
  $('#logout-btn').addEventListener('click', logout);

  // Tabs
  $('.tabs').addEventListener('click', (e) => {
    if (e.target.closest('#tab-more')) { setMore(!$('.tabs').classList.contains('more-open')); return; }
    const t = e.target.closest('.tab[data-view]');
    if (!t) return;
    setMore(false);
    state.view = t.dataset.view;
    state.openReport = null;
    state.openTask = null;
    if (state.view === 'inbox') store.set('office.inboxSeen', String(Date.now()));
    renderView();
    const v = $('#view');
    if (v) v.scrollTop = 0;
  });
  $('#more-scrim').addEventListener('click', () => setMore(false));
  $('.tabs').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { setMore(false); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const tabs = [...document.querySelectorAll('.tab[data-view]')].filter((x) => x.offsetParent);
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const next = tabs[(i + (fwd ? 1 : tabs.length - 1)) % tabs.length];
    e.preventDefault();
    next.focus();
    next.click();
  });
  // Typing on iPhone: the bottom bar steps aside so the field sits above the keyboard.
  document.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('#panel input')) document.body.dataset.kb = '1'; });
  document.addEventListener('focusout', () => { delete document.body.dataset.kb; });
  const leavePage = () => { setPage(false); setPanel(false); $('#panel-btn').focus(); };
  $('#panel-close').addEventListener('click', leavePage);
  $('#pg-top-close').addEventListener('click', leavePage);
  const writeFromPage = () => { setPage(false); setPanel(false); setCommand(true); };
  $('#pg-write').addEventListener('click', writeFromPage);
  $('#pg-write-side').addEventListener('click', writeFromPage);
  $('#panel-btn').addEventListener('click', () => setPage(document.body.dataset.page !== 'panel'));
  $('#write-btn').addEventListener('click', () => setCommand($('#command').hidden));
  $('#command').addEventListener('keydown', (e) => { if (e.key === 'Escape') { setCommand(false); $('#write-btn').focus(); } });

  // Attachments: picker, remove, drag and drop, pasted images.
  document.addEventListener('change', (e) => {
    const slot = e.target.dataset && e.target.dataset.attachInput;
    if (!slot) return;
    addFiles(slot, e.target.files);
    e.target.value = '';
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-att-remove]');
    if (x) { const [slot, key] = x.dataset.attRemove.split(':'); removeAttach(slot, key); return; }
    const g = e.target.closest('[data-goto-task]');
    if (g) { state.view = 'inbox'; state.openTask = g.dataset.gotoTask; renderView(); $('#view').scrollTop = 0; }
  });
  const dropSlot = (e) => {
    if (e.target.closest && e.target.closest('#command')) return 'cmd';
    if (state.view === 'chat' && e.target.closest && e.target.closest('#view')) return 'chat';
    return null;
  };
  document.addEventListener('dragover', (e) => {
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return;
    if (!dropSlot(e)) return;
    e.preventDefault();
    document.body.classList.add('is-dragging');
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('is-dragging'); });
  document.addEventListener('drop', (e) => {
    document.body.classList.remove('is-dragging');
    const slot = dropSlot(e);
    if (!slot || !e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    addFiles(slot, e.dataTransfer.files);
  });
  document.addEventListener('paste', (e) => {
    const id = document.activeElement && document.activeElement.id;
    const slot = id === 'chat-input' ? 'chat' : id === 'command-input' ? 'cmd' : null;
    const files = e.clipboardData ? [...e.clipboardData.files] : [];
    if (!slot || !files.length) return;
    e.preventDefault();
    addFiles(slot, files);
  });

  // Chat form inside the Mesajlar view
  $('#view').addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-chat-form]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('#chat-input');
    const text = input.value;
    if (!text.trim() && !attach.chat.length) return;
    input.disabled = true;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    const files = await takeAttach('chat');
    input.value = '';
    const out = await sendChat(text, { attachments: files });
    if (!out) { const again = $('#chat-input'); if (again) { again.disabled = false; again.value = text; } if (btn) btn.disabled = false; }
    if (out) { renderView(); scrollChat(); }
    const again = $('#chat-input');
    if (again) again.focus();
  });
  // Ask for a change on a finished (or running) task: it goes back in the queue.
  $('#view').addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-revise]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input');
    if (!input.value.trim()) return;
    form.querySelector('button').disabled = true;
    try {
      await api('/api/write', { method: 'POST', body: { op: 'inbox.update', data: { id: form.dataset.revise, revise: input.value } } });
      toast('Düzenleme isteği iş sırasına döndü.');
      await refresh({ quiet: true });
    } catch (err) { toast(err.message); form.querySelector('button').disabled = false; }
  });
  // A task row opens the chat where the work is done.
  const openTask = (row) => {
    if (!row || !row.dataset.task) return;
    state.taskListScroll = $('#view').scrollTop;
    state.openTask = row.dataset.task;
    renderView();
    $('#view').scrollTop = 0;
  };
  $('#view').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const row = e.target.closest('.task.is-link');
    if (row && e.target === row) { e.preventDefault(); openTask(row); return; }
    const other = e.target.closest('[data-open-report], [data-open-agent]');
    if (other && e.target === other) { e.preventDefault(); other.click(); }
  });
  // Live search: only the list is redrawn, the field keeps focus.
  $('#view').addEventListener('input', (e) => {
    if (e.target.id !== 'task-q') return;
    state.taskQuery = e.target.value;
    const list = $('#task-list');
    if (list) list.innerHTML = taskRows();
    lastViewHtml = '';
  });

  // Panel content actions
  $('#view').addEventListener('click', async (e) => {
    const taskRow = e.target.closest('.task.is-link');
    if (taskRow && !e.target.closest('button, a')) { openTask(taskRow); return; }
    const tg = e.target.closest('[data-toggle]');
    if (tg) {
      const el = tg.closest('[data-xkey]');
      const on = !el.classList.contains('is-open');
      el.classList.toggle('is-open', on);
      tg.setAttribute('aria-expanded', String(on));
      state.open[tg.dataset.toggle] = on;
      lastViewHtml = VIEWS[state.view]();
      return;
    }
    const rep = e.target.closest('[data-open-report]');
    if (rep && !e.target.closest('a')) { state.view = 'reports'; state.openReport = rep.dataset.openReport; renderView(); $('#view').scrollTop = 0; return; }
    const t = e.target.closest('button, [data-open-agent]');
    if (!t) return;
    if (t.dataset.go) { state.view = t.dataset.go; state.openTask = null; state.openReport = null; renderView(); $('#view').scrollTop = 0; return; }
    if (t.dataset.taskStatus) { state.taskStatus = t.dataset.taskStatus; renderView(); return; }
    if (t.dataset.teamFilter) { state.teamFilter = t.dataset.teamFilter; renderView(); return; }
    if (t.dataset.projFilter) { state.projFilter = t.dataset.projFilter; renderView(); return; }
    if (t.dataset.openAgent && document.body.dataset.page === 'panel') { setPage(false); setPanel(false); openAgentCard(t.dataset.openAgent); return; }
    if (t.dataset.ask) { setPage(false); setPanel(false); setCommand(true); $('#command-input').value = t.dataset.ask; $('#command-input').focus(); return; }
    if (t.dataset.filter) { state.reportFilter = t.dataset.filter; renderView(); return; }
    if (t.dataset.taskKind) { state.taskKind = t.dataset.taskKind; renderView(); return; }
    if (t.hasAttribute('data-task-back')) { state.openTask = null; renderView(); $('#view').scrollTop = state.taskListScroll || 0; return; }
    if (t.dataset.openReport) { state.view = 'reports'; state.openReport = t.dataset.openReport; renderView(); $('#view').scrollTop = 0; return; }
    if (t.hasAttribute('data-back')) { state.openReport = null; renderView(); return; }
    if (t.dataset.inbox) {
      t.disabled = true;
      try {
        await api('/api/write', { method: 'POST', body: { op: 'inbox.update', data: { id: t.dataset.inbox, status: t.dataset.set } } });
        toast(t.dataset.set === 'tamam' ? 'İş tamamlandı olarak işaretlendi.' : 'Mesaj arşive taşındı.');
        await refresh({ quiet: true });
      } catch (err) { toast(err.message); t.disabled = false; }
      return;
    }
    if (t.dataset.feedback) {
      const [type, id] = t.dataset.feedback.split(':');
      const holder = t.closest('.row-actions');
      if (holder.querySelector('form')) return;
      const form = document.createElement('form');
      form.className = 'card-form';
      form.style.width = '100%';
      form.innerHTML = `<label class="sr-only" for="fb-${esc(id)}">Geri bildirim</label><input id="fb-${esc(id)}" maxlength="4000" placeholder="Neyi değiştirelim?"><button type="submit">Gönder</button>`;
      holder.appendChild(form);
      form.querySelector('input').focus();
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const text = form.querySelector('input').value;
        if (!text.trim()) return;
        form.querySelector('button').disabled = true;
        const msg = await sendNote(text, { ref: { type, id } });
        if (msg) form.remove();
        else form.querySelector('button').disabled = false;
      });
    }
  });

  // Floor card
  $('#card').addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return closeCard();
    const row = e.target.closest('[data-open-agent]');
    if (row) openAgentCard(row.dataset.openAgent);
  });
  $('#card').addEventListener('keydown', (e) => {
    const row = e.target.closest('[data-open-agent]');
    if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openAgentCard(row.dataset.openAgent); }
    if (e.key === 'Escape') closeCard();
  });
  $('#card').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const input = form.querySelector('input');
    if (form.hasAttribute('data-name-form')) {
      try {
        await api('/api/write', { method: 'POST', body: { op: 'founder.name', data: { name: input.value } } });
        await refresh({ quiet: true });
        toast('Adın kaydedildi.');
      } catch (err) { toast(err.message); }
      return;
    }
    const id = form.dataset.agentForm;
    const btn = form.querySelector('button');
    btn.disabled = true;
    const msg = await sendNote(input.value, { agent: id });
    btn.disabled = false;
    if (msg) input.value = '';
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.card) closeCard(); });

  // Command bar
  $('#command').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#command-input');
    const text = input.value;
    if (!text.trim() && !attach.cmd.length) { input.focus(); return; }
    input.disabled = true;
    const files = await takeAttach('cmd');
    const msg = await sendNote(text, { attachments: files });
    input.disabled = false;
    if (msg) {
      input.value = '';
      state.view = msg.chat ? 'chat' : 'inbox';
      store.set('office.inboxSeen', String(Date.now()));
      renderView();
      setCommand(false);
    } else {
      input.focus();
    }
  });
  $('#suggest').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $('#command-input').value = b.dataset.text;
    $('#command-input').focus();
  });

  // Clock chip previews the other lights; it returns to the real clock after a cycle.
  $('#clock-chip').addEventListener('click', () => {
    const order = ['day', 'evening', 'night'];
    const auto = modeForHour(istanbulNow().h);
    const cur = state.modeOverride || auto;
    const next = order[(order.indexOf(cur) + 1) % 3];
    state.modeOverride = next === auto ? null : next;
    tickClock();
    toast(state.modeOverride ? `Ofis ışığı: ${MODE_NAME[next]} (önizleme)` : `Ofis ışığı İstanbul saatine döndü: ${MODE_NAME[next]}`, 2400);
  });
  $('#home-btn').addEventListener('click', () => { closeCard(); if (world) { world.resetView(); setWalkUi(false); } });
  $('#walk-btn').addEventListener('click', () => {
    if (!world) return;
    closeCard();
    if (world.walking) { world.stopWalk(); setWalkUi(false); } else { world.startWalk(); setWalkUi(true); }
  });
}

async function boot() {
  bind();
  tickClock();
  setInterval(tickClock, 20000);
  try {
    world = await createWorld($('#world'), { onAgent: openAgentCard, onDept: openDeptCard, onSit: () => setWalkUi(false) });
    window.__world = world;
    world.setMode(state.mode);
  } catch (err) {
    console.error(err);
    toast('3D sahne yüklenemedi. Tarayıcın WebGL desteklemiyor olabilir.', 8000);
  }
  $('#go-btn').focus();
  // Seed the "known" set so the first poll does not replay old items.
  if (state.db) {
    state.known = knownIds(state.db);
  }
}

boot();
