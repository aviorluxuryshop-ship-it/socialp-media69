import { getAuth, loadDb, updateDb, send, readBody, newId, clip, cap, LIMITS } from './_lib.js';
import { sectionsFor } from './_users.js';
import { saveSub, dropSub, sendPush } from './_push.js';
import { AGENT_BY_ID, routeTeam, greetingKind, greetingReplies } from '../lib/roster.js';

// One endpoint, many small operations. Who may do what:
//   agent    (bearer key or open office) everything an agent does
//   founder  notes, approvals, Socialp AI, events, name; sees all
//   admin / member  notes (İş Ver), events; member edits only by "revise"
//   viewer   nothing, only reading and notification state
const SIGNED = ['founder', 'admin', 'member', 'viewer'];
const STAFF = ['founder', 'admin', 'member'];
const PERMS = {
  'inbox.add': { roles: STAFF, section: 'give' },
  'inbox.update': { roles: STAFF, section: 'inbox' },
  'inbox.share': { roles: STAFF, section: 'inbox' },
  'chat.add': { roles: ['founder'] },
  'founder.name': { roles: ['founder'] },
  'ai.add': { roles: ['founder'] },
  'approval.decide': { roles: ['founder'] },
  'event.add': { roles: STAFF, section: 'calendar', agent: true },
  'event.update': { roles: STAFF, section: 'calendar', agent: true },
  'event.delete': { roles: STAFF, section: 'calendar', agent: true },
  'notif.read': { roles: SIGNED },
  'push.subscribe': { roles: SIGNED },
  'push.unsubscribe': { roles: SIGNED },
};
const HUMAN_ONLY = new Set(['ai.add', 'approval.decide', 'notif.read', 'push.subscribe', 'push.unsubscribe', 'inbox.add', 'inbox.share', 'chat.add', 'founder.name']);

// Who hears about a job: the team if it is shared, else only its owner.
const ownerTo = (m) => (m.vis === 'ekip' ? 'team' : m.owner && m.owner !== 'founder' ? m.owner : 'founder');
const isOwner = (m, actor) => !m.owner || m.owner === actor.id || (m.owner === 'founder' && actor.role === 'founder');
const agentId = (id) => (AGENT_BY_ID[id] ? id : 'asistan');
const STATUSES = new Set(['idle', 'working', 'done', 'blocked']);
const INBOX_STATUSES = new Set(['yeni', 'iletildi', 'yapiliyor', 'takildi', 'tamam', 'arsiv']);

function touchAgent(db, id, status, note, at) {
  db.agents[id] = { status, note: clip(note, 160) || '', at };
}

// A notice for the bell (and web push). `to`: founder, admin (founder + admins) or team (everyone).
// The same key is not repeated within a day.
function notify(db, ctx, n, at) {
  db.notifications = db.notifications || [];
  if (n.key && db.notifications.some((x) => x.key === n.key && Date.parse(at) - Date.parse(x.at) < 864e5)) return null;
  const item = { id: newId('ntf'), at, type: clip(n.type, 20) || 'bilgi', title: clip(n.title, 120) || 'Bildirim', text: clip(n.text, 200), view: clip(n.view, 20) || 'brief', ref: clip(n.ref, 80), key: clip(n.key, 120), to: ['founder', 'admin', 'team'].includes(n.to) || /^u_[a-z0-9]+$/.test(String(n.to)) ? n.to : 'founder' };
  db.notifications.unshift(item);
  cap(db.notifications, LIMITS.notifications);
  if (ctx) ctx.notes.push(item);
  return item;
}

// A deliverable shown on a task: a video, image, site or file. `url` is an
// https address or an uploaded file (/api/file?id=file_...).
const DELIVERABLE_TYPES = new Set(['video', 'image', 'site', 'file', 'link']);
function deliverable(x, at, from) {
  if (!x || typeof x !== 'object') return null;
  const url = String(x.url || (x.file ? `/api/file?id=${x.file}` : ''));
  if (!/^https?:\/\//i.test(url) && !/^\/api\/file\?id=file_[a-z0-9]+$/.test(url)) return null;
  const type = DELIVERABLE_TYPES.has(x.type) ? x.type : 'link';
  return { type, url: clip(url, 500), title: clip(x.title, 160) || '', poster: clip(x.poster, 500), agent: agentId(x.agent || from), at };
}

// Files the founder attaches to a task or a chat line (uploaded via /api/upload).
function attachments(list, at) {
  if (!Array.isArray(list)) return undefined;
  const out = [];
  for (const x of list.slice(0, 10)) {
    const item = deliverable({ ...x, type: DELIVERABLE_TYPES.has(x && x.type) ? x.type : 'file' }, at, 'kurucu');
    if (!item) continue;
    delete item.agent;
    item.size = Number(x.size) > 0 ? Math.round(Number(x.size)) : undefined;
    item.mime = clip(x.mime, 100);
    out.push(item);
  }
  return out.length ? out : undefined;
}

function findRef(db, ref) {
  if (!ref || !ref.id) return null;
  const pool = ref.type === 'report' ? db.reports : ref.type === 'project' ? db.projects : db.activity;
  return pool.find((x) => x.id === ref.id) || null;
}

const OPS = {
  'activity.add'(db, d, at) {
    const item = {
      id: newId('act'), at,
      agent: agentId(d.agent),
      title: clip(d.title, 200) || 'İş güncellendi',
      detail: clip(d.detail, 2000),
      project: clip(d.project, 80),
      link: clip(d.link, 500),
      session: clip(d.session, 300),
      kind: clip(d.kind, 40),
    };
    db.activity.unshift(item);
    cap(db.activity, LIMITS.activity);
    touchAgent(db, item.agent, d.status && STATUSES.has(d.status) ? d.status : 'done', item.title, at);
    return item;
  },

  'report.add'(db, d, at) {
    const item = {
      id: newId('rep'), at,
      agent: agentId(d.agent || 'asistan'),
      period: clip(d.period, 20) || 'ozel',
      scope: clip(d.scope, 30) || 'genel',
      title: clip(d.title, 200) || 'Rapor',
      summary: clip(d.summary, 600),
      body: clip(d.body, 20000),
      metrics: Array.isArray(d.metrics)
        ? d.metrics.slice(0, 12).map((m) => ({
            label: clip(m.label, 60), value: clip(m.value, 40), delta: clip(m.delta, 40),
          }))
        : [],
      session: clip(d.session, 300),
    };
    db.reports.unshift(item);
    cap(db.reports, LIMITS.reports);
    touchAgent(db, item.agent, 'done', item.title, at);
    return item;
  },

  // Correct a report already filed (agents only): any of title, summary, body, metrics.
  'report.update'(db, d, at) {
    const r = db.reports.find((x) => x.id === d.id);
    if (!r) throw new Error('Rapor bulunamadı.');
    if (d.title !== undefined) r.title = clip(d.title, 200);
    if (d.summary !== undefined) r.summary = clip(d.summary, 600);
    if (d.body !== undefined) r.body = clip(d.body, 20000);
    if (Array.isArray(d.metrics)) {
      r.metrics = d.metrics.slice(0, 12).map((m) => ({ label: clip(m.label, 60), value: clip(m.value, 40), delta: clip(m.delta, 40) }));
    }
    r.updatedAt = at;
    return r;
  },

  'metrics.set'(db, d, at) {
    const platform = clip(d.platform, 30);
    if (!platform) throw new Error('platform gerekli');
    db.metrics[platform] = {
      at,
      period: clip(d.period, 40) || 'son 7 gün',
      handle: clip(d.handle, 80),
      values: Object.fromEntries(
        Object.entries(d.values || {}).slice(0, 12).map(([k, v]) => [clip(k, 40), clip(v, 40)]),
      ),
      series: Array.isArray(d.series) ? d.series.slice(0, 60).map(Number).filter(Number.isFinite) : undefined,
    };
    return db.metrics[platform];
  },

  'project.upsert'(db, d, at, who, ctx) {
    const key = clip(d.id || d.name, 80);
    if (!key) throw new Error('id ya da name gerekli');
    let p = db.projects.find((x) => x.id === key);
    if (!p) {
      p = { id: key, createdAt: at };
      db.projects.unshift(p);
      cap(db.projects, LIMITS.projects);
    }
    const was = p.status;
    Object.assign(p, {
      name: clip(d.name, 80) || p.name || key,
      url: d.url !== undefined ? clip(d.url, 300) : p.url,
      status: d.status !== undefined ? clip(d.status, 30) : p.status,
      note: d.note !== undefined ? clip(d.note, 400) : p.note,
      kind: d.kind !== undefined ? clip(d.kind, 30) : p.kind,
      session: d.session !== undefined ? clip(d.session, 300) : p.session,
      updatedAt: at,
    });
    if (p.status && p.status !== was) {
      const st = String(p.status).toLowerCase();
      if (/hata|error|down/.test(st)) notify(db, ctx, { type: 'proje', title: `${p.name}: hata`, text: p.note, view: 'projects', ref: p.id, key: `proj:${p.id}:hata`, to: 'admin' }, at);
      else if (/canli|yayinda|live|ready/.test(st) && was) notify(db, ctx, { type: 'proje', title: `${p.name} canlıda`, text: p.url, view: 'projects', ref: p.id, key: `proj:${p.id}:canli:${at.slice(0, 10)}`, to: 'team' }, at);
    }
    return p;
  },

  'agent.set'(db, d, at) {
    const id = agentId(d.agent);
    touchAgent(db, id, STATUSES.has(d.status) ? d.status : 'working', d.note, at);
    return { id, ...db.agents[id] };
  },

  // A note from the founder. Routed to an agent by keywords unless one is named;
  // if it points at an earlier item, the chat that made that item inherits it.
  'inbox.add'(db, d, at, who, ctx) {
    if (ctx && ctx.actor && ctx.actor.role !== 'founder' && !ctx.actor.ready) throw new Error('İş vermek için önce Profilim > Kurulum adımlarını bitir (Claude ve Chrome).');
    const files = attachments(d.attachments, at);
    const text = clip(d.text, 4000) || (files ? 'Ekteki dosyalar' : '');
    if (!text || !text.trim()) throw new Error('Mesaj boş olamaz.');
    const ref = d.ref && d.ref.id ? { type: clip(d.ref.type, 20) || 'activity', id: clip(d.ref.id, 60) } : undefined;
    const source = findRef(db, ref);
    // One desk or a small team. A named agent or the author of the referenced
    // work leads; otherwise the text decides, and related desks join with a step each.
    const team = routeTeam(text);
    const named = d.agent && AGENT_BY_ID[d.agent] ? d.agent : source && source.agent ? source.agent : null;
    const routed = named || team.lead;
    const agents = named ? [named, ...team.agents.filter((a) => a !== named && a !== 'asistan')].slice(0, team.pipeline ? 5 : 3) : team.agents;
    const steps = agents.length > 1 ? agents.map((a) => ({ agent: a, status: 'bekliyor' })) : undefined;
    const item = {
      id: newId('msg'), at,
      text,
      agent: routed,
      ref,
      session: source && source.session ? source.session : undefined,
      project: source && source.project ? source.project : clip(d.project, 80),
      agents,
      steps,
      priority: d.priority === 'yuksek' ? 'yuksek' : undefined,
      by: ctx && ctx.actor ? ctx.actor.name : undefined,
      owner: ctx && ctx.actor ? ctx.actor.id : 'founder',
      vis: d.vis === 'ekip' ? 'ekip' : 'ozel',
      attachments: files,
      status: 'yeni',
      replies: [],
    };
    db.inbox.unshift(item);
    cap(db.inbox, LIMITS.inbox);
    for (const a of agents) touchAgent(db, a, 'working', a === routed ? `Yeni iş: ${text.slice(0, 80)}` : `Ekipte: ${text.slice(0, 70)}`, at);
    return item;
  },

  // Private by default: only the owner (or everyone, once shared with the team) works on a job.
  'inbox.share'(db, d, at, who, ctx) {
    const m = db.inbox.find((x) => x.id === d.id);
    if (!m) throw new Error('İş bulunamadı.');
    if (ctx && ctx.actor && !isOwner(m, ctx.actor)) throw new Error('Yalnızca işin sahibi paylaşımı değiştirir.');
    m.vis = d.vis === 'ekip' ? 'ekip' : 'ozel';
    if (m.vis === 'ekip') notify(db, ctx, { type: 'bilgi', title: `${(ctx && ctx.actor && ctx.actor.name) || 'Biri'} bir işi ekiple paylaştı`, text: m.text, view: 'inbox', ref: m.id, key: `share_${m.id}`, to: 'team' }, at);
    return { id: m.id, vis: m.vis };
  },

  'inbox.update'(db, d, at, who, ctx) {
    const m = db.inbox.find((x) => x.id === d.id);
    if (!m) throw new Error('Mesaj bulunamadı.');
    if (ctx && ctx.actor && m.vis === 'ozel' && !isOwner(m, ctx.actor)) throw new Error('Bu iş özel, ekiple paylaşılmamış.');
    const was = m.status;
    // Members may only ask for changes; admins and the founder may also close or archive.
    if (ctx && ctx.actor && ctx.actor.role === 'member') d = { id: d.id, revise: d.revise };
    if (d.status && INBOX_STATUSES.has(d.status)) m.status = d.status;
    if (m.status === 'tamam' && m.steps) for (const st of m.steps) st.status = 'tamam';
    // The founder asks for a change: the task goes back to the queue with the note.
    if (who === 'founder' && d.revise && String(d.revise).trim()) {
      m.revisions = m.revisions || [];
      m.revisions.push({ at, text: clip(d.revise, 2000) });
      if (m.revisions.length > 20) m.revisions.splice(0, m.revisions.length - 20);
      m.status = 'yeni';
      m.result = undefined;
      m.blocked = undefined;
      if (m.steps) for (const st of m.steps) st.status = 'bekliyor';
      touchAgent(db, m.agent, 'working', `Düzenleme: ${String(d.revise).slice(0, 70)}`, at);
    }
    if (who === 'agent') {
      // A short answer shown at the top of a finished task.
      if (d.result) m.result = clip(d.result, 400);
      // Pre-project critique and blind-spot audit, written before the work starts.
      if (d.critique) m.critique = clip(d.critique, 800);
      // Hand a part of the job to another agent (it becomes a step; the founder sees who passed it on).
      if (d.delegate && d.delegate.to && AGENT_BY_ID[d.delegate.to] && d.delegate.to !== 'kurucu') {
        m.steps = m.steps || [{ agent: m.agent, status: 'yapiliyor' }];
        if (!m.steps.some((x) => x.agent === d.delegate.to && x.status !== 'tamam')) {
          m.steps.push({ agent: d.delegate.to, status: 'bekliyor', note: clip(`${agentId(d.from || m.agent)} devretti: ${d.delegate.note || ''}`, 300), at });
          touchAgent(db, d.delegate.to, 'working', `Devir: ${String(d.delegate.note || m.text).slice(0, 70)}`, at);
        }
      }
      // Stuck: say why (needs a login, a file, a decision). The founder sees it on the task.
      if (d.blocked) { m.blocked = clip(d.blocked, 300); m.status = 'takildi'; }
      else if (d.status && d.status !== 'takildi') m.blocked = undefined;
      // A team step: { agent, status: bekliyor | yapiliyor | tamam, note }
      if (d.step && m.steps) {
        const st = m.steps.find((x) => x.agent === d.step.agent);
        if (st) {
          if (['bekliyor', 'yapiliyor', 'tamam'].includes(d.step.status)) st.status = d.step.status;
          if (d.step.note) st.note = clip(d.step.note, 300);
          st.at = at;
          touchAgent(db, st.agent, st.status === 'tamam' ? 'done' : 'working', st.note || m.text.slice(0, 80), at);
          if (m.steps.every((x) => x.status === 'tamam')) m.status = 'tamam';
          else if (m.status === 'yeni' || m.status === 'iletildi') m.status = 'yapiliyor';
        }
      }
      const list = Array.isArray(d.deliverables) ? d.deliverables : d.deliverable ? [d.deliverable] : [];
      for (const x of list.slice(0, 20)) {
        const item = deliverable(x, at, d.from || m.agent);
        if (!item) continue;
        m.deliverables = m.deliverables || [];
        if (!m.deliverables.some((y) => y.url === item.url)) m.deliverables.push(item);
      }
      if (m.deliverables && m.deliverables.length > 40) m.deliverables.splice(0, m.deliverables.length - 40);
      if (d.session) m.session = clip(d.session, 300);
      if (d.agent && AGENT_BY_ID[d.agent]) m.agent = d.agent;
      if (d.reply) {
        m.replies = m.replies || [];
        m.replies.push({ at, agent: agentId(d.from || m.agent), text: clip(d.reply, 4000) });
        if (m.replies.length > 30) m.replies.splice(0, m.replies.length - 30);
      }
      if (m.status === 'tamam') touchAgent(db, m.agent, 'done', m.text.slice(0, 80), at);
    }
    if (d.priority && who !== 'agent') m.priority = d.priority === 'yuksek' ? 'yuksek' : undefined;
    if (who === 'agent' && d.qc && typeof d.qc === 'object') {
      const qs = d.qc.status === 'duzeltme' ? 'duzeltme' : 'gecti';
      m.qc = { status: qs, note: clip(d.qc.note, 300) || '', by: agentId(d.qc.by || 'kalite'), at };
      if (qs === 'duzeltme') notify(db, ctx, { type: 'kalite', title: 'Kalite kontrol: düzeltme', text: m.text, view: 'inbox', ref: m.id, key: `qc:${m.id}`, to: m.vis === 'ozel' ? ownerTo(m) : 'admin' }, at);
    }
    if (m.status === 'tamam' && was !== 'tamam') {
      m.doneAt = at;
      if (who === 'agent') notify(db, ctx, { type: 'gorev', title: 'İş tamamlandı', text: m.text, view: 'inbox', ref: m.id, key: `done:${m.id}:${at.slice(0, 13)}`, to: ownerTo(m) }, at);
    }
    if (m.status === 'takildi' && m.blocked && (was !== 'takildi' || d.blocked)) {
      m.blockedAt = at;
      db.errors = db.errors || [];
      if (!db.errors.some((e) => e.task === m.id && e.status === 'acik' && e.reason === m.blocked)) {
        db.errors.unshift({ id: newId('err'), at, task: m.id, title: clip(m.text, 120), agent: m.agent, reason: m.blocked, status: 'acik' });
        cap(db.errors, LIMITS.errors);
      }
      notify(db, ctx, { type: 'hata', title: 'İş takıldı', text: `${clip(m.text, 80)}: ${m.blocked}`, view: 'inbox', ref: m.id, key: `err:${m.id}:${String(m.blocked).slice(0, 24)}`, to: m.vis === 'ozel' ? ownerTo(m) : 'admin' }, at);
    }
    if (was === 'takildi' && m.status !== 'takildi') for (const e of db.errors || []) if (e.task === m.id && e.status === 'acik') { e.status = 'cozuldu'; e.resolvedAt = at; }
    m.updatedAt = at;
    return m;
  },

  // Conversation, not work. A greeting from the founder is answered at once by a
  // few agents; any other line waits for the postman to answer it in an agent's voice.
  // A founder line with files is work: it also opens a task (msg.task) for the postman.
  'chat.add'(db, d, at, who) {
    const files = attachments(d.attachments, at);
    const text = clip(d.text, 2000) || (files ? 'Ekteki dosyalar' : '');
    if (!text || !text.trim()) throw new Error('Mesaj boş olamaz.');
    db.chat = db.chat || [];
    const from = who === 'founder' ? 'kurucu' : agentId(d.agent);
    const to = d.to && AGENT_BY_ID[d.to] ? d.to : undefined;
    const msg = { id: newId('chat'), at, from, to, text, replyTo: clip(d.replyTo, 60), attachments: files };
    db.chat.push(msg);
    if (files && from === 'kurucu') {
      const task = OPS['inbox.add'](db, { text, agent: to, attachments: d.attachments }, at);
      msg.task = task.id;
      msg.answered = true;
      if (db.chat.length > LIMITS.chat) db.chat.splice(0, db.chat.length - LIMITS.chat);
      return { message: msg, greeting: null, replies: [], task };
    }
    const kind = from === 'kurucu' ? greetingKind(text) : null;
    let replies = [];
    if (kind) {
      replies = greetingReplies(kind, Date.parse(at)).map((r, i) => ({
        id: newId('chat'), at: new Date(Date.parse(at) + 600 + i * 700).toISOString(), from: r.agent, text: r.text, replyTo: msg.id, auto: true,
      }));
      db.chat.push(...replies);
      msg.answered = true;
    } else if (from !== 'kurucu' && msg.replyTo) {
      const q = db.chat.find((x) => x.id === msg.replyTo);
      if (q) q.answered = true;
    }
    if (db.chat.length > LIMITS.chat) db.chat.splice(0, db.chat.length - LIMITS.chat);
    return { message: msg, greeting: kind, replies };
  },

  'founder.name'(db, d) {
    db.founderName = clip(d.name, 40) || '';
    return { founderName: db.founderName };
  },
  // Things an agent cannot decide alone: the founder approves or rejects in the panel.
  'approval.add'(db, d, at, who, ctx) {
    const item = { id: newId('apr'), at, agent: agentId(d.agent), title: clip(d.title, 160) || 'Onay gerekiyor', detail: clip(d.detail, 1500), kind: clip(d.kind, 30) || 'islem', task: clip(d.task, 60), status: 'bekliyor' };
    db.approvals = db.approvals || [];
    db.approvals.unshift(item);
    cap(db.approvals, LIMITS.approvals);
    notify(db, ctx, { type: 'onay', title: 'Onayın gerekiyor', text: item.title, view: 'inbox', ref: item.id, key: `appr:${item.id}`, to: 'founder' }, at);
    return item;
  },
  'approval.decide'(db, d, at, who, ctx) {
    const a = (db.approvals || []).find((x) => x.id === d.id);
    if (!a) throw new Error('Onay bulunamadı.');
    if (a.status !== 'bekliyor') throw new Error('Bu onay zaten karara bağlandı.');
    if (d.decision !== 'onaylandi' && d.decision !== 'reddedildi') throw new Error('Karar onaylandi ya da reddedildi olmalı.');
    a.status = d.decision;
    a.decidedAt = at;
    a.decisionNote = clip(d.note, 300);
    return a;
  },
  'approval.ack'(db, d, at) {
    const a = (db.approvals || []).find((x) => x.id === d.id);
    if (!a) throw new Error('Onay bulunamadı.');
    a.handledAt = at;
    if (d.result) a.result = clip(d.result, 300);
    return a;
  },

  // A planned job or an important date. Date is YYYY-MM-DD in Istanbul time.
  'event.add'(db, d, at, who, ctx) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) throw new Error('Tarih YYYY-AA-GG olmalı.');
    const title = clip(d.title, 120);
    if (!title || !title.trim()) throw new Error('Başlık gerekli.');
    const item = { id: newId('evt'), date: d.date, time: /^\d{2}:\d{2}$/.test(String(d.time || '')) ? d.time : undefined, title, note: clip(d.note, 300), kind: ['is', 'yayin', 'toplanti', 'tarih'].includes(d.kind) ? d.kind : 'is', agent: d.agent && AGENT_BY_ID[d.agent] ? d.agent : undefined, by: ctx && ctx.actor ? ctx.actor.name : 'ajan', at };
    db.events = db.events || [];
    db.events.push(item);
    if (db.events.length > LIMITS.events) db.events.splice(0, db.events.length - LIMITS.events);
    return item;
  },
  'event.update'(db, d) {
    const e = (db.events || []).find((x) => x.id === d.id);
    if (!e) throw new Error('Kayıt bulunamadı.');
    if (d.title !== undefined) e.title = clip(d.title, 120) || e.title;
    if (d.note !== undefined) e.note = clip(d.note, 300);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) e.date = d.date;
    if (d.time !== undefined) e.time = /^\d{2}:\d{2}$/.test(String(d.time || '')) ? d.time : undefined;
    if (d.done !== undefined) e.done = Boolean(d.done);
    return e;
  },
  'event.delete'(db, d) {
    db.events = (db.events || []).filter((x) => x.id !== d.id);
    return { id: d.id };
  },

  // Socialp AI: a thread with the founder. The postman answers it (ai.reply) and keeps decisions (ai.remember).
  'ai.add'(db, d, at) {
    const text = clip(d.text, 3000);
    if (!text || !text.trim()) throw new Error('Mesaj boş olamaz.');
    db.ai = db.ai || [];
    const m = { id: newId('ai'), at, from: 'kurucu', text };
    db.ai.push(m);
    if (db.ai.length > LIMITS.ai) db.ai.splice(0, db.ai.length - LIMITS.ai);
    return m;
  },
  'ai.reply'(db, d, at, who, ctx) {
    const text = clip(d.text, 4000);
    if (!text || !text.trim()) throw new Error('Cevap boş olamaz.');
    db.ai = db.ai || [];
    const m = { id: newId('ai'), at, from: 'ai', text, replyTo: clip(d.replyTo, 60), task: clip(d.task, 60), approval: clip(d.approval, 60) };
    db.ai.push(m);
    for (const q of db.ai) if (q.from === 'kurucu' && (!m.replyTo || q.id === m.replyTo)) q.answered = true;
    if (db.ai.length > LIMITS.ai) db.ai.splice(0, db.ai.length - LIMITS.ai);
    notify(db, ctx, { type: 'ai', title: 'Socialp AI cevap yazdı', text: text.slice(0, 120), view: 'ai', key: `ai:${m.id}`, to: 'founder' }, at);
    return m;
  },
  'ai.remember'(db, d, at) {
    const text = clip(d.text, 400);
    if (!text) throw new Error('Metin gerekli.');
    db.decisions = db.decisions || [];
    db.decisions.unshift({ id: newId('dec'), at, text });
    cap(db.decisions, 60);
    return db.decisions[0];
  },

  // A notice from an agent (a delay, an opportunity). Not repeated within a day per key.
  'notify.add'(db, d, at, who, ctx) {
    return notify(db, ctx, { type: d.type, title: d.title, text: d.text, view: d.view, ref: d.ref, key: d.key, to: d.to }, at) || { skipped: true };
  },
  'notif.read'(db, d, at, who, ctx) {
    const key = ctx.actor && ctx.actor.id ? ctx.actor.id : 'founder';
    db.reads = db.reads || {};
    const r = (db.reads[key] = db.reads[key] || { allAt: null, ids: [] });
    if (d.all) { r.allAt = at; r.ids = []; } else if (d.id) { r.ids = [...new Set([...(r.ids || []), String(d.id)])].slice(-300); }
    return { ok: true };
  },
  'push.subscribe'() { return { ok: true }; },
  'push.unsubscribe'() { return { ok: true }; },
};

// Starts the postman routine through its API trigger (claude.ai > Routines > API).
// Needs ROUTINE_FIRE_URL and ROUTINE_FIRE_TOKEN in the Vercel project; without them
// the hourly schedule is the only wake-up. Never fails the write.
async function wakePostman(own) {
  const url = own ? own.url : process.env.ROUTINE_FIRE_URL;
  const token = own ? own.token : process.env.ROUTINE_FIRE_TOKEN;
  if (!url || !token) return;
  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'anthropic-beta': 'experimental-cc-routine-2026-04-01',
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: 'Ofiste yeni iş var. /api/inbox oku.' }),
      signal: AbortSignal.timeout(3500),
    });
  } catch {
    /* the schedule still catches it */
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const auth = await getAuth(req);
  if (!auth.who) return send(res, 401, { error: 'Giriş gerekli.' });
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'JSON okunamadı.' });
  }
  const human = auth.who !== 'agent';
  if (auth.member) {
    // The member's postman may only update that member's own jobs.
    for (const { op, data } of (Array.isArray(body.ops) ? body.ops.slice(0, 50) : [{ op: body.op, data: body.data }])) {
      if (op !== 'inbox.update') return send(res, 403, { error: 'Üye anahtarı yalnızca iş günceller (inbox.update).' });
      const { db: cur } = await loadDb();
      const job = cur.inbox.find((x) => x.id === (data && data.id));
      if (!job || job.owner !== auth.member) return send(res, 403, { error: 'Bu iş senin değil.' });
    }
  }
  const role = !human ? 'agent' : auth.who === 'founder' ? 'founder' : auth.user.role;
  const ready = !auth.user || auth.user.role === 'founder' || Boolean(auth.user.mode === 'work' && auth.user.onboard && auth.user.onboard.claude && auth.user.onboard.chrome);
  const actor = human ? { id: auth.user ? auth.user.id : 'founder', name: (auth.user && auth.user.name) || 'Kurucu', role, ready } : null;
  const sections = human ? new Set(auth.user ? sectionsFor(auth.user) : ['brief', 'team', 'inbox', 'reports', 'projects', 'calendar', 'give', 'ai']) : null;
  // Accept a single op or a batch: { op, data } or { ops: [{ op, data }, ...] }.
  const list = Array.isArray(body.ops) ? body.ops.slice(0, 50) : [{ op: body.op, data: body.data }];
  for (const { op } of list) {
    if (!OPS[op]) return send(res, 400, { error: `Bilinmeyen işlem: ${op}` });
    if (!human) {
      if (HUMAN_ONLY.has(op)) return send(res, 403, { error: `Bu işlem yalnızca hesapla giriş yapanlara açık: ${op}` });
      continue;
    }
    const perm = PERMS[op];
    if (!perm) return send(res, 403, { error: `Bu işlem ajanlara açık: ${op}` });
    if (!perm.roles.includes(role)) return send(res, 403, { error: 'Bu işlem için yetkin yok.' });
    if (perm.section && !sections.has(perm.section)) return send(res, 403, { error: 'Bu bölüme erişimin yok.' });
  }
  // Jobs are given from a computer only (members and admins; the founder is exempt).
  if (human && role !== 'founder' && list.some((x) => x.op === 'inbox.add') && /Android|iPhone|iPad|iPod|Mobile/i.test(String(req.headers['user-agent'] || ''))) {
    return send(res, 403, { error: 'İş yalnızca bilgisayardan verilir.' });
  }
  try {
    let wake = false;
    const ctx = { actor, notes: [] };
    const { result } = await updateDb((db) => {
      ctx.notes.length = 0;
      const at = new Date().toISOString();
      const out = list.map(({ op, data }) => OPS[op](db, data || {}, at, human ? 'founder' : 'agent', ctx));
      // A person wrote work (a task, a revision, a chat line that is not a greeting, a Socialp AI
      // message, an approval decision): wake the cloud postman, at most once every 30 s.
      const work = human && list.some(({ op, data }, i) => op === 'inbox.add' || op === 'ai.add' || op === 'approval.decide'
        || (op === 'chat.add' && !(out[i] && out[i].greeting))
        || (op === 'inbox.update' && data && data.revise));
      if (work && !(db.postmanWokeAt && Date.parse(at) - Date.parse(db.postmanWokeAt) < 30000)) {
        db.postmanWokeAt = at;
        wake = true;
      }
      return out;
    });
    for (const { op, data } of list) {
      if (op === 'push.subscribe') await saveSub(actor.id, data && data.subscription);
      if (op === 'push.unsubscribe' && data && data.endpoint) await dropSub(String(data.endpoint));
    }
    if (ctx.notes.length) await sendPush(ctx.notes.slice());
    // A member's job wakes that member's own Claude routine (if set), never the office postman.
    if (wake) await wakePostman(role !== 'founder' && auth.user ? auth.user.wake || { url: '', token: '' } : null);
    return send(res, 200, { ok: true, results: result });
  } catch (err) {
    return send(res, 400, { error: String(err && err.message).slice(0, 200) });
  }
}
