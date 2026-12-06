// Agent Academy core (pure functions, no I/O): version history, prompt composition,
// preference learning from ratings, performance cards. Data lives in office/academy.json.
import { MASTER } from './academy/master.js';
import { EXPERTS } from './academy/experts.js';
import { trainingFor, COMMON } from './training.js';
import { EXAM_TASKS } from './academy/exams.js';
import { memoryBlock } from './brain.js';

export const emptyAcademy = () => ({
  v: 1, master: { versions: [], current: 0 }, agents: {}, learn: [],
  ratings: [], profiles: {}, memory: {}, skills: {},
  exams: [], usage: [], teach: [],
  mem: [], audit: [], selfeval: [], consult: [], research: [], trends: [],
});

export const RATING_CATS = ['Uzmanlık kalitesi', 'Teknik doğruluk', 'Görev tamamlama', 'Problem çözme', 'İletişim kalitesi', 'Ekip çalışması', 'Geri bildirime uyum', 'Gelişim hızı', 'Hata oranı', 'Teslimat güvenilirliği'];

export const LEVELS = ['kötü', 'orta', 'iyi', 'çok iyi'];
export const SKILLS = ['Web tasarımı', 'Web geliştirme', 'Görsel üretimi', 'Video üretimi', 'Kurgu', 'Senaryo ve metin', 'Sosyal medya yönetimi', 'Reklam', 'SEO', 'Marka ve strateji', 'Müşteri iletişimi', 'Veri ve raporlama'];
export const LEARN_CATS = ['teknik', 'yöntem', 'başarılı uygulama', 'hata ve çözüm', 'kurucu tercihi', 'ekip tercihi', 'proje deneyimi', 'gelişim hedefi'];
const MAX_TEXT = 20000;

export const baseText = (target) => (target === 'master' ? MASTER : EXPERTS[target] || '');

// Current text of a prompt: latest saved version, else the built-in v1 text.
export function currentOf(ac, target) {
  const slot = target === 'master' ? ac.master : (ac.agents[target] || { versions: [], current: 0 });
  const v = slot.versions.find((x) => x.v === slot.current);
  return v ? { v: v.v, text: v.text, at: v.at, by: v.by, note: v.note, custom: true } : { v: 0, text: baseText(target), custom: false };
}

export function historyOf(ac, target) {
  const slot = target === 'master' ? ac.master : (ac.agents[target] || { versions: [], current: 0 });
  return { current: slot.current, builtin: baseText(target), versions: slot.versions.map(({ v, at, by, note }) => ({ v, at, by, note, active: v === slot.current })) };
}

export function saveVersion(ac, target, text, by, note) {
  const t = String(text || '').trim();
  if (t.length < 20) throw new Error('Metin çok kısa.');
  if (t.length > MAX_TEXT) throw new Error('Metin çok uzun (en çok 20.000 karakter).');
  if (target !== 'master' && !EXPERTS[target]) throw new Error('Bilinmeyen ajan.');
  const slot = target === 'master' ? ac.master : (ac.agents[target] = ac.agents[target] || { versions: [], current: 0 });
  const v = (slot.versions.reduce((m, x) => Math.max(m, x.v), 0)) + 1;
  slot.versions.push({ v, text: t, at: new Date().toISOString(), by, note: String(note || '').slice(0, 200) });
  if (slot.versions.length > 40) slot.versions.splice(0, slot.versions.length - 40);
  slot.current = v;
  return v;
}

// v = 0 goes back to the built-in text; any other number must exist in the history.
export function rollback(ac, target, v) {
  const slot = target === 'master' ? ac.master : (ac.agents[target] = ac.agents[target] || { versions: [], current: 0 });
  if (v !== 0 && !slot.versions.some((x) => x.v === v)) throw new Error('Bu sürüm yok.');
  slot.current = v;
}

const clip = (s, n) => String(s || '').trim().slice(0, n);

// What one person likes and rejects, derived only from their own ratings (nothing invented).
export function prefsFrom(ac, userId, agent) {
  const mine = ac.ratings.filter((r) => r.userId === userId && (!agent || r.agent === agent) && r.note);
  const liked = mine.filter((r) => r.score >= 4).slice(-8).map((r) => clip(r.note, 160));
  const rejected = mine.filter((r) => r.score <= 2).slice(-8).map((r) => clip(r.note, 160));
  return { liked, rejected };
}

export function personBlock(ac, userId, agent) {
  if (!userId) return '';
  const p = ac.profiles[userId] || {};
  const { liked, rejected } = prefsFrom(ac, userId, agent);
  const mem = (ac.memory[userId] || []).filter((m) => !m.agent || m.agent === agent).slice(-15);
  const lines = [];
  if (p.name) lines.push(`Kişi: ${p.name}`);
  if (p.style) lines.push(`İletişim tarzı: ${p.style}`);
  if (p.work) lines.push(`Çalışma tercihi: ${p.work}`);
  if (p.quality) lines.push(`Kalite beklentisi: ${p.quality}`);
  if (liked.length) lines.push('Beğendikleri (puanından): ' + liked.join(' | '));
  if (rejected.length) lines.push('Reddettikleri (puanından): ' + rejected.join(' | '));
  if (mem.length) lines.push('Hafıza: ' + mem.map((m) => `[${m.cat}] ${m.text}`).join(' | '));
  const skills = ac.skills[userId];
  if (skills && Object.keys(skills).length) lines.push('Uzmanlık seviyesi (kendi beyanı): ' + Object.entries(skills).map(([k, v]) => `${k}: ${v}`).join(', '));
  if (!lines.length) return '';
  return 'BU KİŞİ İÇİN ÇALIŞMA PROFİLİ (yalnızca işle ilgili, kişiye özel; başkasına gösterme ve özel hayat hakkında tahmin yürütme):\n' + lines.join('\n');
}

// Final instruction for an agent: master + expert + craft playbook + approved learnings (+ the person).
export function composePrompt(ac, agent, userId, accounts) {
  const master = currentOf(ac, 'master').text;
  const expert = currentOf(ac, agent).text;
  const craft = trainingFor(agent);
  const learned = ac.learn.filter((l) => l.status === 'onaylandi' && l.agent === agent).slice(-30).map((l) => `- [${l.category}] ${l.text}`);
  const parts = [master, `UZMANLIK TALİMATI (${agent})\n${expert}`];
  if (craft && craft.trim()) parts.push(`ZANAAT EĞİTİMİ (başlangıç değerleri, test et)\n${craft}`);
  if (learned.length) parts.push('ONAYLANMIŞ ÖĞRENİMLER\n' + learned.join('\n'));
  const accLines = (accounts || []).map((a) => `- ${a.platform} ${a.handle}${a.url ? ' (' + a.url + ')' : ''}: ${(a.perms || []).join(', ') || 'yalnızca analiz'}`);
  if (accLines.length) parts.push('BU KİŞİNİN SOSYAL HESAPLARI (yalnızca kendi işinde; izin verilen işler. Girişli işlem için BİLGİSAYAR: blocked ile kişinin Chrome oturumunu iste, şifre isteme, paylaşım/DM/yorum/reklam öncesi onay al):\n' + accLines.join('\n'));
  const mem = memoryBlock(ac, agent, userId);
  if (mem) parts.push(mem);
  const who = personBlock(ac, userId, agent);
  if (who) parts.push(who);
  return parts.join('\n\n');
}

export function addLearn(ac, { agent, category, text, by, source }) {
  const t = clip(text, 600);
  if (t.length < 10) throw new Error('Öğrenim çok kısa.');
  if (!EXPERTS[agent]) throw new Error('Bilinmeyen ajan.');
  const cat = LEARN_CATS.includes(category) ? category : 'yöntem';
  // The same lesson is not stored twice.
  const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ');
  if (ac.learn.some((l) => l.agent === agent && l.status !== 'reddedildi' && norm(l.text) === norm(t))) return null;
  const item = { id: `ln_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, agent, category: cat, text: t, status: 'onay_bekliyor', by, source: clip(source, 200), at: new Date().toISOString() };
  ac.learn.push(item);
  if (ac.learn.length > 400) ac.learn.splice(0, ac.learn.length - 400);
  return item;
}

function cleanCats(c) {
  const out = {};
  if (c && typeof c === 'object') for (const k of RATING_CATS) { const n = Math.round(Number(c[k])); if (n >= 1 && n <= 5) out[k] = n; }
  return out;
}

export function addRating(ac, { userId, agent, job, score, note, tags, cats }) {
  const s = Math.round(Number(score));
  if (!(s >= 1 && s <= 5)) throw new Error('Puan 1 ile 5 arasında olmalı.');
  if (!EXPERTS[agent]) throw new Error('Bilinmeyen ajan.');
  const r = { id: `rt_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, userId, agent, job: clip(job, 60) || null, score: s, note: clip(note, 300), tags: Array.isArray(tags) ? tags.slice(0, 6).map((x) => clip(x, 30)) : [], cats: cleanCats(cats), at: new Date().toISOString() };
  ac.ratings.push(r);
  if (ac.ratings.length > 3000) ac.ratings.splice(0, ac.ratings.length - 3000);
  return r;
}

// Performance card per agent. Real data only: below 3 ratings it says so instead of scoring.
export function perfCards(ac, db, agentIds, viewerId) {
  const out = {};
  for (const id of agentIds) {
    const rs = ac.ratings.filter((r) => r.agent === id && (!viewerId || r.userId === viewerId));
    const jobs = (db.inbox || []).filter((m) => m.agent === id || (m.steps || []).some((s) => s.agent === id));
    const done = jobs.filter((m) => m.status === 'tamam').length;
    const qc = jobs.filter((m) => m.qc && m.qc.status);
    const qcPass = qc.filter((m) => m.qc.status === 'gecti').length;
    const enough = rs.length >= 3;
    out[id] = {
      ratings: rs.length,
      avg: enough ? Math.round((rs.reduce((a, r) => a + r.score, 0) / rs.length) * 10) / 10 : null,
      jobs: jobs.length, done,
      doneRate: jobs.length >= 3 ? Math.round((done / jobs.length) * 100) : null,
      qcChecked: qc.length, qcPassRate: qc.length >= 3 ? Math.round((qcPass / qc.length) * 100) : null,
      note: enough ? '' : 'Yeterli değerlendirme yok (en az 3 puan gerekir).',
      trend: enough ? rs.slice(-10).map((r) => r.score) : [],
      cats: Object.fromEntries(RATING_CATS.map((k) => { const v = rs.filter((r) => r.cats && r.cats[k]).map((r) => r.cats[k]); return [k, v.length >= 3 ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null]; })),
      exam: lastExam(ac, id),
      usage: usageOf(ac, id),
    };
  }
  return out;
}

export const COMMON_RULES = COMMON;

// ---- exams: monthly practical test, graded by the quality agent (or the founder) ----
export function lastExam(ac, agent) {
  const done = (ac.exams || []).filter((e) => e.agent === agent && e.status === 'tamam');
  const e = done[done.length - 1];
  return e ? { id: e.id, score: e.score, at: e.gradedAt } : null;
}

export function createExam(ac, agent, by) {
  if (!EXAM_TASKS[agent]) throw new Error('Bu ajan için sınav yok.');
  if ((ac.exams || []).some((e) => e.agent === agent && e.status !== 'tamam' && e.status !== 'iptal')) throw new Error('Bu ajanın açık bir sınavı var.');
  const e = { id: `ex_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, agent, task: EXAM_TASKS[agent], status: 'bekliyor', by, at: new Date().toISOString() };
  ac.exams.push(e);
  if (ac.exams.length > 200) ac.exams.splice(0, ac.exams.length - 200);
  return e;
}

export function answerExam(ac, id, answer) {
  const e = ac.exams.find((x) => x.id === id);
  if (!e || e.status !== 'bekliyor') throw new Error('Sınav cevap beklemiyor.');
  const t = clip(answer, 12000);
  if (t.length < 40) throw new Error('Cevap çok kısa.');
  e.answer = t; e.status = 'degerlendirme'; e.answeredAt = new Date().toISOString();
  return e;
}

export function gradeExam(ac, id, { score, notes, by }) {
  const e = ac.exams.find((x) => x.id === id);
  if (!e || e.status !== 'degerlendirme') throw new Error('Sınav değerlendirme beklemiyor.');
  const n = Math.round(Number(score));
  if (!(n >= 0 && n <= 100)) throw new Error('Puan 0 ile 100 arasında olmalı.');
  e.score = n; e.notes = clip(notes, 1500); e.gradedBy = by; e.gradedAt = new Date().toISOString(); e.status = 'tamam';
  return e;
}

// ---- usage log (the postman reports what a job cost; no report = no number) ----
export function addUsage(ac, { agent, model, tokens, costUsd, job }) {
  if (!EXPERTS[agent]) throw new Error('Bilinmeyen ajan.');
  const t = Number(tokens); const c = Number(costUsd);
  if (!(t > 0) && !(c > 0)) throw new Error('Token ya da maliyet gerekli.');
  ac.usage.push({ agent, model: clip(model, 30), tokens: t > 0 ? Math.round(t) : null, costUsd: c > 0 ? Math.round(c * 10000) / 10000 : null, job: clip(job, 60) || null, at: new Date().toISOString() });
  if (ac.usage.length > 4000) ac.usage.splice(0, ac.usage.length - 4000);
}
export function usageOf(ac, agent) {
  const u = (ac.usage || []).filter((x) => x.agent === agent);
  if (!u.length) return null;
  return { n: u.length, tokens: u.reduce((a, x) => a + (x.tokens || 0), 0), costUsd: Math.round(u.reduce((a, x) => a + (x.costUsd || 0), 0) * 100) / 100 };
}

// ---- agent-to-agent teaching, kept as a record ----
export function addTeach(ac, { from, to, topic, text }) {
  if (!EXPERTS[from] || !EXPERTS[to] || from === to) throw new Error('Ajanlar geçersiz.');
  const t = clip(text, 1500);
  if (t.length < 20) throw new Error('Eğitim metni çok kısa.');
  const item = { id: `th_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`, from, to, topic: clip(topic, 80), text: t, at: new Date().toISOString() };
  ac.teach.push(item);
  if (ac.teach.length > 400) ac.teach.splice(0, ac.teach.length - 400);
  return item;
}

// What an agent is good at: the UZMANLIK line of its prompt, split into tags.
export function expertiseTags(agent) {
  const m = /UZMANLIK:\s*([^\n]+)/i.exec(baseText(agent));
  return m ? m[1].replace(/\.$/, '').split(/[,;]/).map((x) => x.trim()).filter(Boolean) : [];
}
