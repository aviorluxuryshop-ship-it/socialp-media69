import { getAuth, loadDb, send } from './_lib.js';
import { runFor } from '../lib/models.js';
import { trainingFor, musicSkipped } from '../lib/training.js';
import { loadJson } from './_store.js';
import { loadUsers, updateUsers } from './_users.js';
import { emptyAcademy, composePrompt } from '../lib/academy.js';
import { trendDue } from '../lib/brain.js';
const emptyAcc = () => ({ list: [] });

// Small view for agents and the postman: only what is open, so a check costs a
// few tokens instead of the whole office. {"open":0} means: nothing to do.
//   open  = tasks still to do (yeni, iletildi, yapiliyor), revisions included
//   chat  = founder lines nobody answered yet (greetings are answered by the office)
const OPEN = new Set(['yeni', 'iletildi', 'yapiliyor']);
const cut = (t, n) => String(t || '').slice(0, n);

export default async function handler(req, res) {
  const auth = await getAuth(req);
  if (!auth.who) return send(res, 401, { error: 'Giriş gerekli.' });
  // A member's postman sees only that member's jobs; the office postman skips member jobs
  // (so each person's work runs on their own Claude account and limit).
  const member = auth.member || null;
  let founderId = ''; const equal = new Set();
  try { const { data } = await loadUsers(); const f = data.users.find((u) => u.role === 'founder'); founderId = f ? f.id : ''; data.users.forEach((u) => { if (u.role === 'ortak') equal.add(u.id); }); } catch { /* no accounts yet */ }
  if (member) {
    try {
      const { data: ud } = await loadUsers();
      const u = ud.users.find((x) => x.id === member);
      if (u && !u.keyUsedAt) await updateUsers((d) => { const x = d.users.find((y) => y.id === member); if (x && !x.keyUsedAt) x.keyUsedAt = new Date().toISOString(); });
    } catch { /* not critical */ }
  }
  const inScope = (m) => (member ? m.owner === member : !(m.owner && m.owner !== 'founder' && m.owner !== founderId && !equal.has(m.owner)));
  try {
    // ?training=<agent>: that agent's training text (kept out of the normal list to save tokens).
    if (req.query && req.query.training) {
      const agent = String(req.query.training);
      const who = member || (req.query.user ? String(req.query.user) : null);
      // Academy: master + expert + craft playbook + approved learnings (+ the person via ?user=).
      try {
        const ac = await loadJson('academy', emptyAcademy);
        return send(res, 200, { agent, training: composePrompt(ac, agent, who, who ? (await loadJson('accounts', emptyAcc)).list.filter((x) => x.owner === who) : null) });
      } catch { return send(res, 200, { agent, training: trainingFor(agent) }); }
    }
    const { db } = await loadDb();
    // ?pc=1: jobs the cloud postman could not do and marked as needing the computer.
    if (req.query && req.query.pc) {
      const pc = db.inbox.filter((m) => inScope(m) && m.status === 'takildi' && /^BİLGİSAYAR/i.test(m.blocked || '')).map((m) => ({
        id: m.id, agent: m.agent, run: runFor(m.agent), text: m.text, blocked: m.blocked,
        attachments: m.attachments ? m.attachments.map((a) => ({ type: a.type, title: a.title, url: a.url })) : undefined,
        revisions: m.revisions && m.revisions.length ? m.revisions.map((r) => cut(r.text, 500)) : undefined,
      }));
      return send(res, 200, { open: pc.length, tasks: pc });
    }
    const tasks = db.inbox.filter((m) => inScope(m) && OPEN.has(m.status)).map((m) => ({
      id: m.id, status: m.status, agent: m.agent, critique: m.critique || undefined, owner: m.owner || undefined, run: runFor(m.agent), text: m.text, project: m.project || undefined, skipMusic: musicSkipped(m.text) || undefined,
      steps: m.steps ? m.steps.map((s) => ({ agent: s.agent, status: s.status, run: runFor(s.agent) })) : undefined,
      next: m.steps ? (m.steps.find((s) => s.status !== 'tamam') || {}).agent : undefined,
      attachments: m.attachments ? m.attachments.map((a) => ({ type: a.type, title: a.title, url: a.url })) : undefined,
      revisions: m.revisions && m.revisions.length ? m.revisions.map((r) => cut(r.text, 500)) : undefined,
      lastReply: m.replies && m.replies.length ? cut(m.replies[m.replies.length - 1].text, 300) : undefined,
      session: m.session || undefined,
    }));
    const chat = member ? [] : (db.chat || []).filter((c) => c.from === 'kurucu' && !c.answered && !c.auto && !c.task)
      .map((c) => ({ id: c.id, to: c.to || undefined, text: cut(c.text, 500) }));
    // Socialp AI: unanswered founder lines, with the recent thread and the decisions kept so far.
    const aiAll = member ? [] : db.ai || [];
    const aiPending = aiAll.filter((c) => c.from === 'kurucu' && !c.answered).map((c) => ({ id: c.id, text: cut(c.text, 1500) }));
    const ai = aiPending.length ? {
      pending: aiPending,
      thread: aiAll.slice(-12).map((c) => ({ from: c.from, text: cut(c.text, 400) })),
      decisions: (db.decisions || []).slice(0, 20).map((d) => cut(d.text, 300)),
    } : undefined;
    // Approvals the founder decided that an agent has not acted on yet.
    const approvals = member ? [] : (db.approvals || []).filter((a) => a.status !== 'bekliyor' && !a.handledAt).map((a) => ({
      id: a.id, agent: a.agent, title: a.title, detail: cut(a.detail, 400), status: a.status, note: a.decisionNote || undefined, task: a.task || undefined,
    }));
    // Academy exams: an agent has to answer (bekliyor), then the quality agent grades (degerlendirme).
    let exams;
    if (!member) try {
      const ac = await loadJson('academy', emptyAcademy);
      const ex = (ac.exams || []).filter((e) => e.status === 'bekliyor' || e.status === 'degerlendirme');
      if (ex.length) exams = ex.map((e) => ({ id: e.id, agent: e.status === 'bekliyor' ? e.agent : 'kalite', examOf: e.agent, step: e.status === 'bekliyor' ? 'cevapla' : 'degerlendir', task: e.task, answer: e.status === 'degerlendirme' ? cut(e.answer, 6000) : undefined, run: runFor(e.status === 'bekliyor' ? e.agent : 'kalite') }));
    } catch { /* academy not readable: skip exams */ }
    // Trend Avcısı: her 2 günde bir kendiliğinden araştırma (tasarım/video/metin ajanları sonucu prompta alır).
    let routine;
    if (!member) try {
      const ac = await loadJson('academy', emptyAcademy);
      if (trendDue(ac)) routine = [{ id: 'trend-hunt', agent: 'trend', run: runFor('trend'), text: 'İki günlük trend taraması: kurucunun nişinde (web tasarım, sosyal medya ajansı, lüks/premium markalar) yükselen format, ses, görsel dil, kanca ve konuları kaynak linkiyle bul. 5-10 madde. Bitince POST /api/academy?a=trend-add {items:[{kind:format|ses|gorsel|kanca|konu, text, link, platform}]}. Kaynaksız madde yazma.' }];
    } catch { /* academy not readable: skip */ }
    return send(res, 200, { open: tasks.length + aiPending.length + approvals.length + (exams ? exams.length : 0) + (routine ? 1 : 0), sequential: true, routine, exams, tasks, chat, ai, approvals: approvals.length ? approvals : undefined });
  } catch (err) {
    return send(res, 500, { error: 'Veri okunamadı.' });
  }
}
