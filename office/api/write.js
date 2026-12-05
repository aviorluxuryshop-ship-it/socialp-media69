import { whoIs, updateDb, send, readBody, newId, clip, cap, LIMITS } from './_lib.js';
import { AGENT_BY_ID, routeTeam, greetingKind, greetingReplies } from '../lib/roster.js';

// One endpoint, many small operations. The founder (browser) may write notes to
// the inbox and close them; agents (other Claude chats, bearer token) may write
// everything: activity, reports, metrics, project status, replies.
const FOUNDER_OPS = new Set(['inbox.add', 'inbox.update', 'founder.name', 'chat.add']);

const agentId = (id) => (AGENT_BY_ID[id] ? id : 'asistan');
const STATUSES = new Set(['idle', 'working', 'done', 'blocked']);
const INBOX_STATUSES = new Set(['yeni', 'iletildi', 'yapiliyor', 'takildi', 'tamam', 'arsiv']);

function touchAgent(db, id, status, note, at) {
  db.agents[id] = { status, note: clip(note, 160) || '', at };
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

  'project.upsert'(db, d, at) {
    const key = clip(d.id || d.name, 80);
    if (!key) throw new Error('id ya da name gerekli');
    let p = db.projects.find((x) => x.id === key);
    if (!p) {
      p = { id: key, createdAt: at };
      db.projects.unshift(p);
      cap(db.projects, LIMITS.projects);
    }
    Object.assign(p, {
      name: clip(d.name, 80) || p.name || key,
      url: d.url !== undefined ? clip(d.url, 300) : p.url,
      status: d.status !== undefined ? clip(d.status, 30) : p.status,
      note: d.note !== undefined ? clip(d.note, 400) : p.note,
      kind: d.kind !== undefined ? clip(d.kind, 30) : p.kind,
      session: d.session !== undefined ? clip(d.session, 300) : p.session,
      updatedAt: at,
    });
    return p;
  },

  'agent.set'(db, d, at) {
    const id = agentId(d.agent);
    touchAgent(db, id, STATUSES.has(d.status) ? d.status : 'working', d.note, at);
    return { id, ...db.agents[id] };
  },

  // A note from the founder. Routed to an agent by keywords unless one is named;
  // if it points at an earlier item, the chat that made that item inherits it.
  'inbox.add'(db, d, at) {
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
      attachments: files,
      status: 'yeni',
      replies: [],
    };
    db.inbox.unshift(item);
    cap(db.inbox, LIMITS.inbox);
    for (const a of agents) touchAgent(db, a, 'working', a === routed ? `Yeni iş: ${text.slice(0, 80)}` : `Ekipte: ${text.slice(0, 70)}`, at);
    return item;
  },

  'inbox.update'(db, d, at, who) {
    const m = db.inbox.find((x) => x.id === d.id);
    if (!m) throw new Error('Mesaj bulunamadı.');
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
};

// Starts the postman routine through its API trigger (claude.ai > Routines > API).
// Needs ROUTINE_FIRE_URL and ROUTINE_FIRE_TOKEN in the Vercel project; without them
// the hourly schedule is the only wake-up. Never fails the write.
async function wakePostman() {
  const url = process.env.ROUTINE_FIRE_URL;
  const token = process.env.ROUTINE_FIRE_TOKEN;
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
  const who = await whoIs(req);
  if (!who) return send(res, 401, { error: 'Giriş gerekli.' });
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'JSON okunamadı.' });
  }
  // Accept a single op or a batch: { op, data } or { ops: [{ op, data }, ...] }.
  const list = Array.isArray(body.ops) ? body.ops.slice(0, 50) : [{ op: body.op, data: body.data }];
  for (const { op } of list) {
    if (!OPS[op]) return send(res, 400, { error: `Bilinmeyen işlem: ${op}` });
    if (who === 'founder' && !FOUNDER_OPS.has(op)) return send(res, 403, { error: `Bu işlem ajanlara açık: ${op}` });
  }
  try {
    let wake = false;
    const { result } = await updateDb((db) => {
      const at = new Date().toISOString();
      const out = list.map(({ op, data }) => OPS[op](db, data || {}, at, who));
      // The founder wrote work (a task, a revision, a chat line that is not a greeting):
      // wake the cloud postman, at most once every 30 s.
      const work = who === 'founder' && list.some(({ op, data }, i) => op === 'inbox.add'
        || (op === 'chat.add' && !(out[i] && out[i].greeting))
        || (op === 'inbox.update' && data && data.revise));
      if (work && !(db.postmanWokeAt && Date.parse(at) - Date.parse(db.postmanWokeAt) < 30000)) {
        db.postmanWokeAt = at;
        wake = true;
      }
      return out;
    });
    if (wake) await wakePostman();
    return send(res, 200, { ok: true, results: result });
  } catch (err) {
    return send(res, 400, { error: String(err && err.message).slice(0, 200) });
  }
}
