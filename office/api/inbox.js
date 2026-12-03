import { whoIs, loadDb, send } from './_lib.js';
import { runFor } from '../lib/models.js';

// Small view for agents and the postman: only what is open, so a check costs a
// few tokens instead of the whole office. {"open":0} means: nothing to do.
//   open  = tasks still to do (yeni, iletildi, yapiliyor), revisions included
//   chat  = founder lines nobody answered yet (greetings are answered by the office)
const OPEN = new Set(['yeni', 'iletildi', 'yapiliyor']);
const cut = (t, n) => String(t || '').slice(0, n);

export default async function handler(req, res) {
  if (!(await whoIs(req))) return send(res, 401, { error: 'Giriş gerekli.' });
  try {
    const { db } = await loadDb();
    // ?pc=1: jobs the cloud postman could not do and marked as needing the computer.
    if (req.query && req.query.pc) {
      const pc = db.inbox.filter((m) => m.status === 'takildi' && /^BİLGİSAYAR/i.test(m.blocked || '')).map((m) => ({
        id: m.id, agent: m.agent, run: runFor(m.agent), text: m.text, blocked: m.blocked,
        attachments: m.attachments ? m.attachments.map((a) => ({ type: a.type, title: a.title, url: a.url })) : undefined,
        revisions: m.revisions && m.revisions.length ? m.revisions.map((r) => cut(r.text, 500)) : undefined,
      }));
      return send(res, 200, { open: pc.length, tasks: pc });
    }
    const tasks = db.inbox.filter((m) => OPEN.has(m.status)).map((m) => ({
      id: m.id, status: m.status, agent: m.agent, run: runFor(m.agent), text: m.text, project: m.project || undefined,
      steps: m.steps ? m.steps.map((s) => ({ agent: s.agent, status: s.status, run: runFor(s.agent) })) : undefined,
      attachments: m.attachments ? m.attachments.map((a) => ({ type: a.type, title: a.title, url: a.url })) : undefined,
      revisions: m.revisions && m.revisions.length ? m.revisions.map((r) => cut(r.text, 500)) : undefined,
      lastReply: m.replies && m.replies.length ? cut(m.replies[m.replies.length - 1].text, 300) : undefined,
      session: m.session || undefined,
    }));
    const chat = (db.chat || []).filter((c) => c.from === 'kurucu' && !c.answered && !c.auto && !c.task)
      .map((c) => ({ id: c.id, to: c.to || undefined, text: cut(c.text, 500) }));
    return send(res, 200, { open: tasks.length, tasks, chat });
  } catch (err) {
    return send(res, 500, { error: 'Veri okunamadı.' });
  }
}
