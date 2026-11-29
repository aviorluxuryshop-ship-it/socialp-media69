// Socialp Media Web Design Office: interface logic.
import { AGENTS, DEPARTMENTS, AGENT_BY_ID, DEPT_BY_ID, OFFICE, greetingKind } from '/lib/roster.js';
import { createWorld } from '/assets/scene.js';

const $ = (sel, root = document) => root.querySelector(sel);
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const POLL_MS = 30000;

const state = {
  db: null,
  view: 'brief',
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

function rowActivity(it) {
  const link = safeUrl(it.link);
  const session = safeUrl(it.session);
  return `<li class="row">
    ${avatar(it.agent)}
    <div>
      <p class="row-title">${esc(it.title)}</p>
      <p class="row-meta">${esc(agentName(it.agent))}${it.project ? `, ${esc(it.project)}` : ''}</p>
      ${it.detail ? `<p class="row-detail">${esc(it.detail)}</p>` : ''}
      <div class="row-actions">
        ${link ? `<a class="mini-btn" href="${esc(link)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Aç</a>` : ''}
        ${session ? `<a class="mini-btn" href="${esc(session)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Sohbete git</a>` : ''}
        <button class="mini-btn" type="button" data-feedback="activity:${esc(it.id)}">Geri bildirim yaz</button>
      </div>
    </div>
    <span class="row-time">${esc(clockTime(it.at))}</span>
  </li>`;
}

function viewBrief() {
  const db = state.db;
  const { h } = istanbulNow();
  const greet = h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler';
  const date = new Intl.DateTimeFormat('tr-TR', { timeZone: OFFICE.timezone, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const today = dayKey(new Date().toISOString());
  const todays = db.activity.filter((a) => dayKey(a.at) === today);
  const latest = db.reports[0];
  const open = db.inbox.filter((m) => ['yeni', 'iletildi', 'yapiliyor'].includes(m.status));

  const metricBlocks = Object.entries(db.metrics || {}).map(([platform, m]) => {
    const vals = Object.entries(m.values || {}).slice(0, 4);
    if (!vals.length) return '';
    return `<h3 class="v-h">${esc(SCOPE[platform] || platform)}${m.handle ? `, ${esc(m.handle)}` : ''}</h3>
      <div class="kpis">${vals.map(([k, v]) => {
        const s = String(v);
        const cls = /^\+/.test(s) ? 'up' : /^[-−]/.test(s) ? 'down' : '';
        return `<div class="kpi"><p class="kpi-label">${esc(k)}</p><p class="kpi-value${cls ? ' ' : ''}">${esc(s)}</p></div>`;
      }).join('')}</div>
      <p class="kpi-note">${esc(m.period || '')}, ${esc(ago(m.at))} güncellendi</p>`;
  }).join('');

  return `
    <h2 class="v-title">${greet}, ${esc(founderName())}</h2>
    <p class="v-sub">${esc(date)}. ${open.length ? `${open.length} iş ajanlarda.` : 'Bekleyen iş yok.'}</p>
    ${latest ? `<article class="lead">
      <p class="lead-meta">${esc(PERIOD[latest.period] || 'Rapor')} rapor, ${esc(agentName(latest.agent))}, ${esc(ago(latest.at))}</p>
      <p class="lead-title">${esc(latest.title)}</p>
      ${latest.summary ? `<p class="lead-body">${esc(latest.summary)}</p>` : ''}
      <button class="lead-open" type="button" data-open-report="${esc(latest.id)}">Raporu oku</button>
    </article>` : `<p class="v-empty"><strong>İlk rapor henüz gelmedi.</strong> Asistan her sabah 08:00'de günlük brifingi buraya bırakır. Hemen istersen aşağıya “günlük rapor ver” yaz.</p>`}
    ${metricBlocks}
    <h3 class="v-h">Bugün yapılanlar</h3>
    ${todays.length ? `<ul class="list">${todays.slice(0, 6).map(rowActivity).join('')}</ul>` : '<p class="v-empty">Bugün henüz kayıt yok. Bir sohbette iş bittiğinde burada görünür.</p>'}
  `;
}

function viewReports() {
  const db = state.db;
  if (state.openReport) {
    const r = db.reports.find((x) => x.id === state.openReport);
    if (r) {
      return `<button class="back" type="button" data-back>Raporlara dön</button>
        <h2 class="v-title">${esc(r.title)}</h2>
        <p class="v-sub">${esc(PERIOD[r.period] || 'Rapor')}, ${esc(SCOPE[r.scope] || r.scope)}, ${esc(agentName(r.agent))}, ${esc(dayLabel(r.at))} ${esc(clockTime(r.at))}</p>
        ${r.metrics && r.metrics.length ? `<div class="kpis" style="margin-bottom:18px">${r.metrics.map((m) => {
          const d = String(m.delta || '');
          const cls = /^\+/.test(d) ? 'up' : /^[-−]/.test(d) ? 'down' : '';
          return `<div class="kpi"><p class="kpi-label">${esc(m.label)}</p><p class="kpi-value">${esc(m.value)}</p>${d ? `<p class="kpi-delta ${cls}">${esc(d)}</p>` : ''}</div>`;
        }).join('')}</div>` : ''}
        ${r.summary ? `<p class="lead-body" style="margin:0 0 16px">${esc(r.summary)}</p>` : ''}
        <div class="md">${md(r.body)}</div>
        <div class="row-actions">
          ${safeUrl(r.session) ? `<a class="mini-btn" href="${esc(r.session)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Sohbete git</a>` : ''}
          <button class="mini-btn" type="button" data-feedback="report:${esc(r.id)}">Geri bildirim yaz</button>
        </div>`;
    }
    state.openReport = null;
  }
  const filters = [['hepsi', 'Hepsi'], ['gunluk', 'Günlük'], ['haftalik', 'Haftalık'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['web', 'Web']];
  const f = state.reportFilter;
  const list = db.reports.filter((r) => f === 'hepsi' || r.period === f || r.scope === f);
  return `
    <h2 class="v-title">Raporlar</h2>
    <p class="v-sub">Günlük brifingler, haftalık analizler ve platform raporları.</p>
    <div class="filters" role="group" aria-label="Rapor filtresi">${filters.map(([k, l]) => `<button class="filter" type="button" data-filter="${k}" aria-pressed="${k === f}">${l}</button>`).join('')}</div>
    ${list.length ? `<ul class="list">${list.map((r) => `<li class="row">
      ${avatar(r.agent)}
      <div>
        <p class="row-title"><button class="lead-open" style="margin:0;text-decoration:none;font-weight:500;text-align:left" type="button" data-open-report="${esc(r.id)}">${esc(r.title)}</button></p>
        <p class="row-meta">${esc(PERIOD[r.period] || 'Rapor')}, ${esc(SCOPE[r.scope] || r.scope)}</p>
        ${r.summary ? `<p class="row-detail">${esc(r.summary)}</p>` : ''}
      </div>
      <span class="row-time">${esc(ago(r.at))}</span>
    </li>`).join('')}</ul>` : `<p class="v-empty">Bu filtrede rapor yok. Aşağıya örneğin “Instagram haftalık analizini ver” yazarsan İstatistik Analisti hazırlar.</p>`}
  `;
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

function taskRows() {
  const db = state.db;
  const q = foldTr(state.taskQuery || '').trim();
  const kind = state.taskKind || 'all';
  let items = db.inbox.filter((m) => m.status !== 'arsiv');
  if (kind !== 'all') items = items.filter((m) => (m.deliverables || []).some((d) => d.type === kind));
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
    const done = m.status === 'tamam';
    const sub = done ? '' : m.status === 'yapiliyor' ? 'yapılıyor' : m.status === 'iletildi' ? 'iletildi' : 'sırada';
    const last = (m.replies || []).slice(-1)[0];
    return `<li class="row task is-link${dim ? ' is-dim' : ''}" data-task="${esc(m.id)}" tabindex="0" role="button" aria-label="${esc(m.text)}: ayrıntılar">
      ${avatar(m.agent)}
      <div>
        <p class="row-title">${highlight(m.text, q)}</p>
        <p class="row-meta">${m.steps ? `Ekip: ${m.steps.map((st) => esc(agentName(st.agent))).join(', ')}` : esc(agentName(m.agent))}${m.project ? `, ${esc(m.project)}` : ''}</p>
        <p class="task-state ${done ? 'is-done' : 'is-open'}">${done ? 'Yapıldı' : `Yapılmadı <span>(${sub})</span>`}${deliverableSummary(m)}</p>
        ${last ? `<p class="row-detail task-last">${esc(agentName(last.agent))}: ${highlight(last.text.slice(0, 140), q)}</p>` : ''}
      </div>
      <span class="row-time">${esc(ago(m.at))}</span>
    </li>`;
  };
  if (!items.length) return `<p class="v-empty">${kind !== 'all' ? `${esc(KIND[kind])} teslim edilmiş iş yok.` : 'Henüz iş yok. "Ofise yaz" ile ne istediğini yaz; doğru ajan işi alır.'}</p>`;
  return `${q ? `<p class="v-sub task-count">${matched.length ? `${matched.length} işte geçiyor` : 'Hiçbir işte geçmiyor'}</p>` : ''}
    <ul class="list">${matched.map((m) => row(m, false)).join('')}${rest.map((m) => row(m, true)).join('')}</ul>`;
}

function deliverableHtml(d) {
  const url = fileUrl(d.url);
  if (!url) return '';
  const title = d.title ? `<p class="dl-title">${esc(d.title)}</p>` : '';
  const by = `<p class="dl-by">${esc(KIND[d.type] || 'Teslimat')}, ${esc(agentName(d.agent))}, ${esc(ago(d.at))}</p>`;
  if (d.type === 'video') return `<figure class="dl dl-video"><video controls playsinline preload="metadata" src="${esc(url)}"${safeUrl(d.poster) ? ` poster="${esc(d.poster)}"` : ''}></video><figcaption>${title}${by}</figcaption></figure>`;
  if (d.type === 'image') return `<figure class="dl dl-image"><a href="${esc(url)}" target="_blank" rel="noopener"><img loading="lazy" decoding="async" src="${esc(url)}" alt="${esc(d.title || 'Görsel')}"></a><figcaption>${title}${by}</figcaption></figure>`;
  if (d.type === 'site') return `<figure class="dl dl-site"><div class="dl-frame"><iframe loading="lazy" src="${esc(url)}" title="${esc(d.title || 'Site önizlemesi')}" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe></div><figcaption>${title}${by}<a class="mini-btn" href="${esc(url)}" target="_blank" rel="noopener">Siteyi aç</a></figcaption></figure>`;
  return `<figure class="dl dl-file"><figcaption>${title}${by}<a class="mini-btn" href="${esc(url)}" target="_blank" rel="noopener">Aç</a></figcaption></figure>`;
}

function viewTask(m) {
  const session = safeUrl(m.session);
  const done = m.status === 'tamam';
  const sub = done ? '' : m.status === 'yapiliyor' ? 'yapılıyor' : m.status === 'iletildi' ? 'iletildi' : 'sırada';
  const dls = m.deliverables || [];
  return `
    <button class="back" type="button" data-task-back>← İşler</button>
    <h2 class="v-title task-title">${esc(m.text)}</h2>
    <p class="v-sub">${m.steps ? `Ekip: ${m.steps.map((st) => esc(agentName(st.agent))).join(', ')}` : esc(agentName(m.agent))}${m.project ? `, ${esc(m.project)}` : ''}, ${esc(ago(m.at))}</p>
    <p class="task-state ${done ? 'is-done' : 'is-open'}">${done ? 'Yapıldı' : `Yapılmadı <span>(${sub})</span>`}</p>
    ${m.steps ? `<ol class="steps">${m.steps.map((st) => `<li class="step is-${esc(st.status)}"><span class="step-mark" aria-hidden="true"></span>${esc(agentName(st.agent))}${st.agent === m.agent ? ' (lider)' : ''}: ${st.status === 'tamam' ? 'yaptı' : st.status === 'yapiliyor' ? 'yapıyor' : 'sırada'}${st.note ? `<span class="step-note">${esc(st.note)}</span>` : ''}</li>`).join('')}</ol>` : ''}
    <p class="card-sec">Teslim edilenler</p>
    ${dls.length ? `<div class="dl-grid">${dls.slice().reverse().map(deliverableHtml).join('')}</div>` : `<p class="v-empty">${done ? 'Bu işe dosya eklenmemiş. Sonuç aşağıdaki cevaplarda.' : 'İş bitince videolar, siteler ya da görseller burada görünür.'}</p>`}
    ${(m.replies || []).length ? `<p class="card-sec">Cevaplar</p>${m.replies.slice().reverse().map((r) => `<p class="reply"><span class="reply-who">${esc(agentName(r.agent))}, ${esc(ago(r.at))}</span>${esc(r.text)}</p>`).join('')}` : ''}
    <div class="row-actions">
      ${session ? `<a class="mini-btn" href="${esc(session)}" target="_blank" rel="noopener">Sohbete git</a>` : ''}
      ${!done ? `<button class="mini-btn" type="button" data-inbox="${esc(m.id)}" data-set="tamam">Yapıldı say</button>` : ''}
      <button class="mini-btn" type="button" data-inbox="${esc(m.id)}" data-set="arsiv">Arşivle</button>
    </div>
  `;
}

function viewInbox() {
  const open = state.openTask && state.db.inbox.find((m) => m.id === state.openTask);
  if (open) return viewTask(open);
  const kinds = [['all', 'Tümü'], ['video', 'Video'], ['site', 'Site'], ['image', 'Görsel']];
  const k = state.taskKind || 'all';
  return `
    <h2 class="v-title">İşler</h2>
    <p class="v-sub">Verdiğin işler. Bir işe dokununca videoları, siteleri ve görselleri açılır.</p>
    <div class="task-search">
      <label class="sr-only" for="task-q">İşlerde ara</label>
      <input id="task-q" type="search" autocomplete="off" placeholder="Ara: video, site adı, müşteri..." value="${esc(state.taskQuery || '')}">
    </div>
    <div class="filters" role="group" aria-label="Teslimat türü">${kinds.map(([key, l]) => `<button class="filter" type="button" data-task-kind="${key}" aria-pressed="${key === k}">${l}</button>`).join('')}</div>
    <div id="task-list">${taskRows()}</div>
  `;
}

// Conversation with the agents: greetings, thanks, questions. Not work.
function viewChat() {
  const db = state.db;
  const items = (db.chat || []).slice(-120);
  const body = items.length ? items.map((c) => {
    const me = c.from === 'kurucu';
    return `<li class="msg ${me ? 'is-me' : ''}">
      ${me ? '' : avatar(c.from)}
      <div class="msg-body">
        ${me ? '' : `<p class="msg-who">${esc(agentName(c.from))}</p>`}
        <p class="msg-text">${esc(c.text)}</p>
        <p class="msg-time">${esc(clockTime(c.at))}${me && !c.answered ? ', cevap bekleniyor' : ''}</p>
      </div>
    </li>`;
  }).join('') : '<li class="v-empty">Henüz konuşma yok. "Günaydın" yaz, ofis karşılık versin.</li>';
  return `
    <h2 class="v-title">Mesajlar</h2>
    <p class="v-sub">Ajanlarla sohbet. Selamlara hemen cevap gelir, diğer sorular postacının turunda cevaplanır.</p>
    <ul class="chat" id="chat-list">${body}</ul>
    <form class="chat-form" data-chat-form>
      <label class="sr-only" for="chat-input">Ajanlara yaz</label>
      <input id="chat-input" maxlength="2000" placeholder="Ajanlara yaz" autocomplete="off">
      <button type="submit">Gönder</button>
    </form>
  `;
}

function viewActivity() {
  const db = state.db;
  if (!db.activity.length) {
    return `<h2 class="v-title">Akış</h2><p class="v-sub">Ajanların yaptığı her iş, saatiyle.</p>
      <p class="v-empty">Akış boş. Herhangi bir sohbette bir iş bittiğinde (bir post, bir site güncellemesi, bir kurgu) buraya düşer.</p>`;
  }
  let html = '<h2 class="v-title">Akış</h2><p class="v-sub">Ajanların yaptığı her iş, saatiyle.</p>';
  let current = '';
  let open = false;
  for (const it of db.activity.slice(0, 150)) {
    const d = dayLabel(it.at);
    if (d !== current) {
      if (open) html += '</ul>';
      html += `<p class="day">${esc(d)}</p><ul class="list">`;
      current = d;
      open = true;
    }
    html += rowActivity(it);
  }
  if (open) html += '</ul>';
  return html;
}

function viewProjects() {
  const db = state.db;
  const label = { canli: 'Canlı', yayinda: 'Canlı', live: 'Canlı', gelistiriliyor: 'Geliştiriliyor', hata: 'Hata', beklemede: 'Beklemede' };
  return `
    <h2 class="v-title">Projeler</h2>
    <p class="v-sub">Siteler ve müşteri işleri, son durumlarıyla.</p>
    ${db.projects.length ? `<ul class="list">${db.projects.map((p) => {
      const url = safeUrl(p.url);
      const st = String(p.status || '').toLowerCase();
      const cls = /hata|down|error/.test(st) ? 'yeni' : /canli|yayinda|live|ready/.test(st) ? 'tamam' : 'iletildi';
      return `<li class="row">
        ${avatar(p.kind === 'video' ? 'editor' : 'webgelistirici')}
        <div>
          <p class="row-title">${esc(p.name)}</p>
          <p class="row-meta">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(url.replace(/^https?:\/\//, ''))}</a>` : 'Adres yok'} ${p.status ? `<span class="status status-${cls}">${esc(label[st] || p.status)}</span>` : ''}</p>
          ${p.note ? `<p class="row-detail">${esc(p.note)}</p>` : ''}
          <div class="row-actions"><button class="mini-btn" type="button" data-feedback="project:${esc(p.id)}">Geri bildirim yaz</button></div>
        </div>
        <span class="row-time">${esc(ago(p.updatedAt))}</span>
      </li>`;
    }).join('')}</ul>` : '<p class="v-empty">Proje kaydı yok. Web Geliştirici yayına aldığı her siteyi buraya ekler.</p>'}
  `;
}

const VIEWS = { brief: viewBrief, reports: viewReports, inbox: viewInbox, chat: viewChat, activity: viewActivity, projects: viewProjects };

let lastViewHtml = '';
function renderView() {
  if (!state.db) return;
  const view = $('#view');
  const html = VIEWS[state.view]();
  // Polling re-renders every 30 s: skip when nothing changed, so a playing video
  // or a half-typed search is not thrown away.
  if (html === lastViewHtml && view.childElementCount) { updateBadge(); return; }
  const active = document.activeElement && document.activeElement.id === 'task-q' ? document.activeElement.selectionStart : null;
  lastViewHtml = html;
  view.innerHTML = html;
  if (active !== null) { const q = $('#task-q'); if (q) { q.focus(); q.setSelectionRange(active, active); } }
  document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === state.view)));
  view.setAttribute('aria-labelledby', `tab-${state.view}`);
  updateBadge();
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

// Talk, not work: goes to the chat. A greeting turns the whole office round.
async function sendChat(text, { to } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  try {
    const res = await api('/api/write', { method: 'POST', body: { op: 'chat.add', data: { text: clean, to } } });
    const out = res.results[0];
    if (out.greeting && world) world.greet(out.replies);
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
  const v = $('#view');
  v.scrollTop = v.scrollHeight;
}

async function sendNote(text, { agent, ref } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  if (!ref && greetingKind(clean)) {
    const out = await sendChat(clean, { to: agent });
    return out ? { chat: true, ...out } : null;
  }
  try {
    const res = await api('/api/write', { method: 'POST', body: { op: 'inbox.add', data: { text: clean, agent, ref } } });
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

async function enterOffice() {
  const go = $('#go-btn');
  go.disabled = true;
  try { await api('/api/login', { method: 'POST', body: {} }); await refresh({ quiet: true }); } catch { /* open office */ }
  $('#gate').classList.add('is-leaving');
  const veil = $('#veil');
  await world.goToOffice({ onVeil: () => veil.classList.add('is-on') });
  document.body.dataset.stage = 'office';
  document.body.dataset.mode = state.mode;
  $('#world').classList.add('is-office');
  $('#gate').hidden = true;
  $('#hud').hidden = false;
  setPanel(window.innerWidth > 820);
  applyStatuses();
  renderView();
  requestAnimationFrame(() => {
    veil.classList.remove('is-on');
    $('#hud').classList.add('is-in');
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
    const t = e.target.closest('.tab');
    if (!t) return;
    state.view = t.dataset.view;
    state.openReport = null;
    state.openTask = null;
    if (state.view === 'inbox') store.set('office.inboxSeen', String(Date.now()));
    renderView();
    if (state.view === 'chat') scrollChat();
  });
  $('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = [...document.querySelectorAll('.tab')];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    next.click();
  });
  $('#panel-close').addEventListener('click', () => { setPanel(false); $('#panel-btn').focus(); });
  $('#panel-btn').addEventListener('click', () => setPanel($('#panel').classList.contains('is-hidden')));
  $('#write-btn').addEventListener('click', () => setCommand($('#command').hidden));
  $('#command').addEventListener('keydown', (e) => { if (e.key === 'Escape') { setCommand(false); $('#write-btn').focus(); } });

  // Chat form inside the Mesajlar view
  $('#view').addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-chat-form]');
    if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input');
    const text = input.value;
    if (!text.trim()) return;
    input.disabled = true;
    const out = await sendChat(text);
    if (out) { renderView(); scrollChat(); }
    const again = $('#chat-input');
    if (again) again.focus();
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
    const row = e.target.closest('.task.is-link');
    if (row && (e.key === 'Enter' || e.key === ' ') && e.target === row) { e.preventDefault(); openTask(row); }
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
    const t = e.target.closest('button, [data-open-agent]');
    if (!t) return;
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
    if (!text.trim()) { input.focus(); return; }
    input.disabled = true;
    const msg = await sendNote(text);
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
  $('#home-btn').addEventListener('click', () => { closeCard(); world && world.resetView(); });
}

async function boot() {
  bind();
  tickClock();
  setInterval(tickClock, 20000);
  try {
    world = await createWorld($('#world'), { onAgent: openAgentCard, onDept: openDeptCard });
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
