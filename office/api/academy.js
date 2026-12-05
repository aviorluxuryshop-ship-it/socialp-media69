import { getAuth, loadDb, send, readBody } from './_lib.js';
import { loadJson, updateJson } from './_store.js';
import {
  emptyAcademy, RATING_CATS, expertiseTags, createExam, answerExam, gradeExam, addUsage, addTeach, currentOf, historyOf, saveVersion, rollback, composePrompt, addLearn, addRating, perfCards, personBlock,
  LEVELS, SKILLS, LEARN_CATS,
} from '../lib/academy.js';
import { AGENTS } from '../lib/roster.js';

// Social accounts belong to one person: only they (and the agents working for them) can read them.
const ACC = 'accounts';
const emptyAcc = () => ({ list: [] });
const PLATFORMS = ['instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin', 'diger'];
const ACC_PERMS = ['paylasim', 'dm', 'yorum', 'reklam', 'trend', 'rakip', 'fikir'];

// Agent Academy: prompts (versioned), learning proposals, ratings, memory, skills, performance.
//   GET  exams | teach | list | prompt&agent[&user] | history&target | perf | me | learn
//   POST save | rollback | learn | learn-decide | rate | skill | profile | memory-add | memory-remove
// Prompts: only the founder edits. Ratings, memory, profile and skills belong to one person
// and are never returned to anyone else; agents read only the person they work for.
const AC = 'academy';
const ids = AGENTS.filter((a) => !a.human).map((a) => a.id);
const fail = (res, code, error) => send(res, code, { error });

export default async function handler(req, res) {
  const auth = await getAuth(req);
  if (!auth.who) return fail(res, 401, 'Giriş gerekli.');
  const url = new URL(req.url, 'http://x');
  const a = url.searchParams.get('a') || '';
  const isFounder = auth.who === 'founder';
  const isAgent = auth.who === 'agent';
  const me = auth.user ? auth.user.id : (isFounder ? 'founder' : null);
  let body = {};
  if (req.method === 'POST') {
    try { body = await readBody(req); } catch { return fail(res, 400, 'JSON okunamadı.'); }
  }
  // Agents name the person they work for; everyone else is only themselves.
  const subject = auth.member ? auth.member : isAgent ? String(body.user || url.searchParams.get('user') || '') || null : me;
  if (auth.member) {
    const ok = req.method === 'GET' ? ['list', 'prompt', 'history', 'tags', ''].includes(a) : ['learn', 'usage-add'].includes(a);
    if (!ok) return fail(res, 403, 'Üye anahtarı bu işleme açık değil.');
  }

  try {
    if (req.method === 'GET') {
      const ac = await loadJson(AC, emptyAcademy);
      if (a === 'list' || a === '') {
        return send(res, 200, {
          levels: LEVELS, skills: SKILLS, ratingCats: RATING_CATS, learnCats: LEARN_CATS,
          master: { v: currentOf(ac, 'master').v, custom: currentOf(ac, 'master').custom },
          agents: ids.map((id) => { const c = currentOf(ac, id); return { id, v: c.v, custom: c.custom, at: c.at || null }; }),
        });
      }
      if (a === 'prompt') {
        const agent = url.searchParams.get('agent') || '';
        if (!ids.includes(agent)) return fail(res, 404, 'Bilinmeyen ajan.');
        const accounts = subject ? (await loadJson(ACC, emptyAcc)).list.filter((x) => x.owner === subject) : [];
        return send(res, 200, {
          agent, version: currentOf(ac, agent).v, master: currentOf(ac, 'master').v,
          expert: currentOf(ac, agent).text, master_text: currentOf(ac, 'master').text,
          prompt: composePrompt(ac, agent, subject, accounts),
        });
      }
      if (a === 'history') {
        const t = url.searchParams.get('target') || '';
        if (t !== 'master' && !ids.includes(t)) return fail(res, 404, 'Bilinmeyen hedef.');
        return send(res, 200, historyOf(ac, t));
      }
      if (a === 'perf') {
        const { db } = await loadDb();
        return send(res, 200, { cards: perfCards(ac, db, ids, isFounder || isAgent ? null : me), scope: isFounder || isAgent ? 'tüm ofis' : 'yalnızca senin puanların' });
      }
      if (a === 'me') {
        if (!subject) return fail(res, 400, 'Kişi yok.');
        return send(res, 200, {
          profile: ac.profiles[subject] || {}, skills: ac.skills[subject] || {}, memory: ac.memory[subject] || [],
          ratings: ac.ratings.filter((r) => r.userId === subject).slice(-50), block: personBlock(ac, subject, null),
        });
      }
      if (a === 'accounts') {
        const mine = subject ? (await loadJson(ACC, emptyAcc)).list.filter((x) => x.owner === subject) : [];
        return send(res, 200, { items: mine, platforms: PLATFORMS, perms: ACC_PERMS });
      }
      if (a === 'exams') {
        return send(res, 200, { items: ac.exams.slice(-60).reverse().map((e) => ({ ...e, answer: isFounder || isAgent ? e.answer : undefined })) });
      }
      if (a === 'teach') return send(res, 200, { items: ac.teach.slice(-60).reverse() });
      if (a === 'tags') return send(res, 200, { tags: Object.fromEntries(ids.map((i) => [i, expertiseTags(i)])) });
      if (a === 'learn') {
        if (!isFounder && !isAgent) return fail(res, 403, 'Yalnızca kurucu görür.');
        return send(res, 200, { items: ac.learn.slice(-100).reverse() });
      }
      return fail(res, 404, 'Bilinmeyen işlem.');
    }

    if (req.method !== 'POST') return fail(res, 405, 'Yöntem desteklenmiyor.');

    if (a === 'save' || a === 'rollback') {
      if (!isFounder) return fail(res, 403, 'Prompt yalnızca kurucu tarafından değiştirilir.');
      const target = String(body.target || '');
      if (target !== 'master' && !ids.includes(target)) return fail(res, 404, 'Bilinmeyen hedef.');
      const out = await updateJson(AC, emptyAcademy, (d) => {
        if (a === 'save') return saveVersion(d, target, body.text, 'founder', body.note);
        rollback(d, target, Number(body.v));
        return Number(body.v);
      });
      return send(res, 200, { ok: true, version: out.result });
    }

    if (a === 'learn') {
      const agent = String(body.agent || '');
      const out = await updateJson(AC, emptyAcademy, (d) => addLearn(d, { agent, category: body.category, text: body.text, by: isAgent ? 'agent' : (me || 'user'), source: body.source }));
      return send(res, 200, { ok: true, duplicate: !out.result, item: out.result });
    }

    if (a === 'learn-decide') {
      if (!isFounder) return fail(res, 403, 'Yalnızca kurucu onaylar.');
      const out = await updateJson(AC, emptyAcademy, (d) => {
        const it = d.learn.find((l) => l.id === body.id);
        if (!it) return null;
        it.status = body.ok ? 'onaylandi' : 'reddedildi';
        it.decidedAt = new Date().toISOString();
        return it;
      });
      return out.result ? send(res, 200, { ok: true, item: out.result }) : fail(res, 404, 'Öğrenim bulunamadı.');
    }

    if (a === 'rate') {
      if (!subject) return fail(res, 400, 'Kişi yok.');
      const out = await updateJson(AC, emptyAcademy, (d) => addRating(d, { userId: subject, agent: String(body.agent || ''), job: body.job, score: body.score, note: body.note, tags: body.tags, cats: body.cats }));
      return send(res, 200, { ok: true, id: out.result.id });
    }

    if (a === 'exam-create') {
      if (!isFounder) return fail(res, 403, 'Sınavı yalnızca kurucu açar.');
      const out = await updateJson(AC, emptyAcademy, (d) => createExam(d, String(body.agent || ''), 'founder'));
      return send(res, 200, { ok: true, exam: out.result });
    }
    if (a === 'exam-answer') {
      if (!isAgent) return fail(res, 403, 'Cevabı ajan yazar.');
      await updateJson(AC, emptyAcademy, (d) => answerExam(d, String(body.id || ''), body.answer));
      return send(res, 200, { ok: true });
    }
    if (a === 'exam-grade') {
      if (!isAgent && !isFounder) return fail(res, 403, 'Değerlendirme kalite ajanı ya da kurucu içindir.');
      const out = await updateJson(AC, emptyAcademy, (d) => gradeExam(d, String(body.id || ''), { score: body.score, notes: body.notes, by: isFounder ? 'founder' : 'kalite' }));
      return send(res, 200, { ok: true, exam: out.result });
    }
    if (a === 'usage-add') {
      if (!isAgent) return fail(res, 403, 'Kullanımı postacı yazar.');
      await updateJson(AC, emptyAcademy, (d) => addUsage(d, body));
      return send(res, 200, { ok: true });
    }
    if (a === 'teach') {
      if (!isAgent) return fail(res, 403, 'Ajanlar arası eğitimi ajan kaydeder.');
      const out = await updateJson(AC, emptyAcademy, (d) => addTeach(d, body));
      return send(res, 200, { ok: true, id: out.result.id });
    }

    if (a === 'acct-add') {
      if (!subject || isAgent) return fail(res, 403, 'Hesabı kişinin kendisi ekler.');
      const platform = PLATFORMS.includes(body.platform) ? body.platform : 'diger';
      const handle = String(body.handle || '').trim().slice(0, 60);
      if (handle.length < 2) return fail(res, 400, 'Hesap adı gerekli.');
      const perms = (Array.isArray(body.perms) ? body.perms : []).filter((x) => ACC_PERMS.includes(x));
      const item = { id: `ac_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, owner: subject, platform, handle, url: String(body.url || '').trim().slice(0, 200) || undefined, perms, at: new Date().toISOString() };
      await updateJson(ACC, emptyAcc, (d) => { d.list.push(item); if (d.list.length > 500) d.list.splice(0, d.list.length - 500); });
      return send(res, 200, { ok: true, id: item.id });
    }
    if (a === 'acct-remove') {
      if (!subject || isAgent) return fail(res, 403, 'Hesabı kişinin kendisi siler.');
      await updateJson(ACC, emptyAcc, (d) => { d.list = d.list.filter((x) => !(x.id === body.id && x.owner === subject)); });
      return send(res, 200, { ok: true });
    }
    if (a === 'skill') {
      if (!subject) return fail(res, 400, 'Kişi yok.');
      if (!SKILLS.includes(body.skill) || !LEVELS.includes(body.level)) return fail(res, 400, 'Beceri ya da seviye geçersiz.');
      await updateJson(AC, emptyAcademy, (d) => { (d.skills[subject] = d.skills[subject] || {})[body.skill] = body.level; });
      return send(res, 200, { ok: true });
    }

    if (a === 'profile') {
      if (!subject) return fail(res, 400, 'Kişi yok.');
      const pick = (k, n) => String(body[k] === undefined ? '' : body[k]).trim().slice(0, n);
      await updateJson(AC, emptyAcademy, (d) => {
        const p = d.profiles[subject] || {};
        for (const [k, n] of [['name', 40], ['style', 300], ['work', 300], ['quality', 300]]) if (body[k] !== undefined) p[k] = pick(k, n);
        if (body.tags !== undefined) p.tags = (Array.isArray(body.tags) ? body.tags : String(body.tags).split(',')).map((x) => String(x).trim().slice(0, 30)).filter(Boolean).slice(0, 8);
        d.profiles[subject] = p;
      });
      return send(res, 200, { ok: true });
    }

    if (a === 'memory-add') {
      if (!subject) return fail(res, 400, 'Kişi yok.');
      const text = String(body.text || '').trim().slice(0, 400);
      if (text.length < 5) return fail(res, 400, 'Metin çok kısa.');
      const out = await updateJson(AC, emptyAcademy, (d) => {
        const list = d.memory[subject] = d.memory[subject] || [];
        const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ');
        if (list.some((m) => norm(m.text) === norm(text))) return null;
        const m = { id: `mm_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, cat: LEARN_CATS.includes(body.cat) ? body.cat : 'yöntem', text, agent: ids.includes(body.agent) ? body.agent : undefined, at: new Date().toISOString() };
        list.push(m);
        if (list.length > 200) list.splice(0, list.length - 200);
        return m;
      });
      return send(res, 200, { ok: true, duplicate: !out.result });
    }

    if (a === 'memory-remove') {
      if (!subject) return fail(res, 400, 'Kişi yok.');
      await updateJson(AC, emptyAcademy, (d) => { d.memory[subject] = (d.memory[subject] || []).filter((m) => m.id !== body.id); });
      return send(res, 200, { ok: true });
    }

    return fail(res, 404, 'Bilinmeyen işlem.');
  } catch (err) {
    return fail(res, 400, String(err && err.message || 'Hata').slice(0, 200));
  }
}
