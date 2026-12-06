// Socialp ortak zekâ katmanı (saf fonksiyonlar, I/O yok): 7 kategorili hafıza, geri bildirim motoru,
// öz değerlendirme, ajanlar arası danışma, araştırma doğrulama, trend özeti, gelişim ölçüleri.
// Veri `academy` belgesinde (ac.mem, ac.audit, ac.selfeval, ac.consult, ac.research, ac.trends).
// Kural: gerçek veri yoksa sayı yok; tek sinyal genellenmez; marka standardı kurucu onayı olmadan değişmez.
export const MEM_SCOPES = {
  kurum: 'Kurumsal hafıza',
  kullanici: 'Kullanıcı hafızası',
  marka: 'Marka hafızası',
  meslek: 'Mesleki hafıza',
  gorev: 'Görev hafızası',
  geri: 'Geri bildirim hafızası',
  ekip: 'Ortak ekip hafızası',
};
const clip = (s, n) => String(s || '').trim().slice(0, n);
const id = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(16).slice(2, 6)}`;
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const now = () => new Date().toISOString();

export function brainInit(ac) {
  ac.mem = ac.mem || []; ac.audit = ac.audit || []; ac.selfeval = ac.selfeval || [];
  ac.consult = ac.consult || []; ac.research = ac.research || []; ac.trends = ac.trends || [];
  return ac;
}

export function audit(ac, who, what, ref) {
  brainInit(ac);
  ac.audit.push({ at: now(), who: clip(who, 40), what: clip(what, 200), ref: ref || undefined });
  if (ac.audit.length > 800) ac.audit.splice(0, ac.audit.length - 800);
}

// Who may read which memory. Agents only see what their job needs: private scopes need the owner.
export function canRead(m, { viewer, agent, owner, founder }) {
  if (m.status === 'silindi') return false;
  if (founder) return true;
  if (m.status !== 'aktif') return false;
  if (m.scope === 'kurum' || m.scope === 'marka' || m.scope === 'ekip') return true;
  if (m.scope === 'meslek') return !m.agent || m.agent === agent;
  if (m.scope === 'kullanici' || m.scope === 'geri' || m.scope === 'gorev') {
    if (m.owner && m.owner !== (owner || viewer)) return false;
    return !m.agent || !agent || m.agent === agent || m.scope === 'kullanici';
  }
  return false;
}

// Add a memory. Returns { item, duplicate, pending } where pending = needs founder approval (marka).
export function memAdd(ac, { scope, agent, owner, text, source, tags, by, founder, kind }) {
  brainInit(ac);
  if (!MEM_SCOPES[scope]) throw new Error('Hafıza kategorisi geçersiz.');
  const t = clip(text, kind === 'talimat' ? 1500 : 500);
  if (t.length < 8) throw new Error('Hafıza metni çok kısa.');
  const dup = ac.mem.find((m) => m.status !== 'silindi' && m.scope === scope && (m.agent || '') === (agent || '') && (m.owner || '') === (owner || '') && norm(m.text) === norm(t));
  if (dup) { dup.seen = (dup.seen || 1) + 1; dup.lastAt = now(); return { item: dup, duplicate: true }; }
  const needsOk = scope === 'marka' && !founder;
  const item = { id: id('mm'), scope, agent: agent || undefined, owner: owner || undefined, text: t, source: clip(source, 200) || undefined, tags: (tags || []).slice(0, 6).map((x) => clip(x, 24)), kind: kind || undefined, status: needsOk ? 'onay_bekliyor' : 'aktif', seen: 1, by: clip(by, 40), at: now(), history: [] };
  ac.mem.push(item);
  if (ac.mem.length > 3000) ac.mem.splice(0, ac.mem.length - 3000);
  audit(ac, by, `hafıza eklendi [${scope}]${needsOk ? ' (onay bekliyor)' : ''}`, item.id);
  return { item, pending: needsOk };
}

// Edit keeps the old text in `history` so old and new can be compared.
export function memUpdate(ac, mid, { text, by, founder, owner }) {
  const m = (ac.mem || []).find((x) => x.id === mid);
  if (!m || m.status === 'silindi') throw new Error('Kayıt bulunamadı.');
  if (!founder && !(m.owner && m.owner === owner)) throw new Error('Bu kaydı düzeltme yetkin yok.');
  if (m.scope === 'marka' && !founder) throw new Error('Marka standardını yalnızca kurucu değiştirir.');
  const t = clip(text, 500);
  if (t.length < 8) throw new Error('Metin çok kısa.');
  m.history.push({ text: m.text, at: m.lastAt || m.at, by: m.by });
  if (m.history.length > 10) m.history.shift();
  m.text = t; m.lastAt = now(); m.by = clip(by, 40); m.status = 'aktif';
  audit(ac, by, 'hafıza düzeltildi', m.id);
  return m;
}
export function memRemove(ac, mid, { by, founder, owner }) {
  const m = (ac.mem || []).find((x) => x.id === mid);
  if (!m) throw new Error('Kayıt bulunamadı.');
  if (!founder && !(m.owner && m.owner === owner)) throw new Error('Bu kaydı silme yetkin yok.');
  if (m.scope === 'marka' && !founder) throw new Error('Marka standardını yalnızca kurucu siler.');
  m.status = 'silindi'; m.lastAt = now();
  audit(ac, by, 'hafıza silindi', m.id);
}
export function memSearch(ac, ctx, { q, scope, agent, limit }) {
  const words = norm(q).split(' ').filter((w) => w.length > 1);
  const out = (ac.mem || []).filter((m) => canRead(m, ctx) && (!scope || m.scope === scope) && (!agent || m.agent === agent)
    && (!words.length || words.every((w) => norm(m.text + ' ' + (m.tags || []).join(' ')).includes(w))));
  return out.slice(-(limit || 60)).reverse();
}

// ---- Geri bildirim motoru: puan notundan sorumlu ajanları ve dersleri çıkarır ----
const BLAME = [
  ['muzik', /m[uü]zi[kğg]|şarkı|sarki|ses seçimi|parça/i, 'müzik seçimi'],
  ['ses', /ses efekt|whoosh|ses seviye|ses dengesi|mix|kulak/i, 'ses tasarımı'],
  ['editor', /ge[cç]i[sş]|ritim|kurgu|kesim|tempo|yava[sş]|[cç]ok h[ıi]zl[ıi]|jump cut|altyaz[ıi]/i, 'kurgu ve ritim'],
  ['renk', /renk|ışık|isik|kontrast|ton |lut|soluk/i, 'renk ve ışık'],
  ['kapak', /kapak|thumbnail|ilk kare/i, 'kapak'],
  ['karusel', /karusel|slayt|swipe/i, 'karusel'],
  ['gorsel', /g[oö]rsel|tasar[ıi]m|logo|tipografi|font|yap[ıa]y? zek/i, 'görsel tasarım'],
  ['caption', /caption|a[cç][ıi]klama|hashtag|metin|yaz[ıi]m|ton /i, 'metin ve caption'],
  ['senaryo', /senaryo|hikaye|hikâye|konu[sş]ma|anlat[ıi]m|mesaj/i, 'senaryo'],
  ['kanca', /kanca|hook|ilk saniye|giriş|giris/i, 'kanca'],
  ['webtasarim', /site|sayfa|arayüz|arayuz|ux|ui /i, 'web arayüzü'],
  ['reklam', /reklam|b[uü]t[cç]e|hedef kitle/i, 'reklam'],
];
export function blameFrom(note, agent) {
  const t = String(note || '');
  const found = BLAME.filter(([, re]) => re.test(t)).map(([a, , topic]) => ({ agent: a, topic }));
  if (agent && !found.some((f) => f.agent === agent)) found.unshift({ agent, topic: 'genel' });
  return found.slice(0, 4);
}

// After a rating: write feedback memories per responsible agent, owner-private. One signal = weak.
export function learnFromRating(ac, { userId, agent, score, note, job }) {
  brainInit(ac);
  const n = clip(note, 260);
  if (!n) return [];
  const polarity = score >= 4 ? 'iyi' : score <= 2 ? 'kotu' : 'orta';
  if (polarity === 'orta') return [];
  const out = [];
  for (const b of blameFrom(n, agent)) {
    const text = `${polarity === 'iyi' ? 'Beğenildi' : 'Düzelt'} (${b.topic}, puan ${score}/5): ${n}`;
    const r = memAdd(ac, { scope: 'geri', agent: b.agent, owner: userId, text, source: job ? `iş ${job}` : 'puan', tags: [b.topic, polarity], by: 'sistem', founder: true, kind: polarity });
    out.push(r.item);
  }
  return out;
}

// Same topic + same polarity from the same person: 1 = tek sinyal, 2 = ilk tekrar, 3+ = güçlü tercih.
export function signalsFor(ac, owner, agent) {
  const list = (ac.mem || []).filter((m) => m.scope === 'geri' && m.status === 'aktif' && m.owner === owner && m.agent === agent);
  const by = {};
  for (const m of list) { const k = `${(m.tags || [])[0] || 'genel'}|${m.kind}`; (by[k] = by[k] || []).push(m); }
  return Object.entries(by).map(([k, ms]) => {
    const [topic, kind] = k.split('|');
    return { topic, kind, n: ms.length, strength: ms.length >= 3 ? 'guclu' : ms.length === 2 ? 'tekrar' : 'tek', last: ms[ms.length - 1].text };
  });
}

// ---- Öz değerlendirme ----
export function addSelfEval(ac, d) {
  brainInit(ac);
  const agent = clip(d.agent, 30);
  if (!agent) throw new Error('Ajan gerekli.');
  const ev = {
    id: id('se'), agent, job: clip(d.job, 60) || undefined, owner: clip(d.owner, 60) || undefined,
    goalMet: ['evet', 'kismen', 'hayir'].includes(d.goalMet) ? d.goalMet : 'kismen',
    right: clip(d.right, 300), improve: clip(d.improve, 300), expectation: Math.min(5, Math.max(1, Math.round(Number(d.expectation) || 3))),
    next: clip(d.next, 300), notDone: clip(d.notDone, 300), at: now(),
  };
  ac.selfeval.push(ev);
  if (ac.selfeval.length > 1500) ac.selfeval.splice(0, ac.selfeval.length - 1500);
  // Lessons become the agent's own task memory (owner-private).
  if (ev.next) memAdd(ac, { scope: 'gorev', agent, owner: ev.owner, text: `Sonraki işte: ${ev.next}`, source: ev.job ? `öz değerlendirme ${ev.job}` : 'öz değerlendirme', by: agent, founder: true, tags: ['öz'] });
  if (ev.improve) memAdd(ac, { scope: 'meslek', agent, text: `Geliştirilecek: ${ev.improve}`, source: 'öz değerlendirme', by: agent, founder: true, tags: ['öz'] });
  return ev;
}

// ---- Ajanlar arası danışma: iş başına bir çift için en çok 2 talep, tek cevap, sonra kapanır ----
export function consultOpen(ac, { from, to, job, kind, text }) {
  brainInit(ac);
  if (!from || !to || from === to) throw new Error('Ajanlar geçersiz.');
  const t = clip(text, 700);
  if (t.length < 15) throw new Error('Danışma metni çok kısa; somut soru yaz.');
  const same = ac.consult.filter((c) => c.job === (job || null) && c.from === from && c.to === to);
  if (same.length >= 2) throw new Error('Bu iş ve çift için danışma sınırı doldu (2).');
  const c = { id: id('cs'), from, to, job: job || null, kind: ['inceleme', 'gorus', 'itiraz'].includes(kind) ? kind : 'gorus', text: t, status: 'acik', at: now() };
  ac.consult.push(c);
  if (ac.consult.length > 800) ac.consult.splice(0, ac.consult.length - 800);
  return c;
}
export function consultReply(ac, cid, { by, text, agree }) {
  const c = (ac.consult || []).find((x) => x.id === cid);
  if (!c || c.status !== 'acik') throw new Error('Danışma açık değil.');
  if (by !== c.to) throw new Error('Yanıtı yalnızca danışılan ajan yazar.');
  c.reply = clip(text, 900); c.agree = agree === false ? false : true; c.status = 'kapali'; c.repliedAt = now();
  return c; // tek yanıt: tartışma uzamaz; ayrılık varsa kurucuya `approval.add` ile gider.
}

// ---- Araştırma: kaynaksız ya da tek kaynaklı bilgi üretime girmez ----
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export function researchAdd(ac, { agent, topic, claim, sources }) {
  brainInit(ac);
  const src = (Array.isArray(sources) ? sources : []).map((s) => ({ url: clip(s.url || s, 300), kind: ['resmi', 'platform', 'uzman', 'blog', 'diger'].includes(s.kind) ? s.kind : 'diger' })).filter((s) => host(s.url));
  const hosts = new Set(src.map((s) => host(s.url)));
  const c = clip(claim, 600);
  if (c.length < 15) throw new Error('Bulgu çok kısa.');
  const prior = (ac.mem || []).find((m) => m.status === 'aktif' && m.scope === 'meslek' && m.agent === agent && norm(m.tags && m.tags[0]) === norm(topic));
  const r = {
    id: id('rs'), agent, topic: clip(topic, 80), claim: c, sources: src.slice(0, 6),
    status: hosts.size >= 2 ? 'kalite_bekliyor' : 'dogrulanmadi',
    conflictsWith: prior ? prior.id : undefined, at: now(),
  };
  ac.research.push(r);
  if (ac.research.length > 600) ac.research.splice(0, ac.research.length - 600);
  return r;
}
// Kalite ajanı ya da kurucu karar verir; yalnızca onaylanan bulgu mesleki hafızaya girer.
export function researchDecide(ac, rid, { ok, by, note }) {
  const r = (ac.research || []).find((x) => x.id === rid);
  if (!r || r.status !== 'kalite_bekliyor') throw new Error('Bulgu karar beklemiyor (2 farklı kaynak şart).');
  r.status = ok ? 'dogrulandi' : 'reddedildi'; r.decidedBy = by; r.note = clip(note, 300); r.decidedAt = now();
  if (ok) {
    if (r.conflictsWith) { const old = ac.mem.find((m) => m.id === r.conflictsWith); if (old) { old.status = 'eski'; old.lastAt = now(); } }
    memAdd(ac, { scope: 'meslek', agent: r.agent, text: `${r.claim} (doğrulandı ${r.decidedAt.slice(0, 10)})`, source: r.sources.map((s) => s.url).join(' '), tags: [r.topic, 'araştırma'], by: by, founder: true });
  }
  audit(ac, by, `araştırma ${ok ? 'doğrulandı' : 'reddedildi'}: ${r.topic}`, r.id);
  return r;
}

// ---- Trend özeti: Trend Avcısı 2 günde bir yazar; video/görsel/metin ajanları prompta alır ----
export const TREND_EVERY_DAYS = 2;
export const TREND_USERS = ['kanca', 'senaryo', 'caption', 'editor', 'muzik', 'ses', 'renk', 'karusel', 'kapak', 'gorsel', 'planlayici', 'reklam', 'webtasarim', 'referans', 'rakip'];
export function trendAdd(ac, { items, by }) {
  brainInit(ac);
  const list = (Array.isArray(items) ? items : []).slice(0, 12).map((x) => ({
    kind: ['format', 'ses', 'gorsel', 'kanca', 'konu', 'diger'].includes(x.kind) ? x.kind : 'diger',
    text: clip(x.text, 260), link: clip(x.link, 300) || undefined, platform: clip(x.platform, 20) || undefined,
  })).filter((x) => x.text.length >= 8);
  if (!list.length) throw new Error('Trend maddesi yok (kaynaklı, en az 1).');
  const t = { id: id('tr'), at: now(), by: clip(by, 30), items: list };
  ac.trends.push(t);
  if (ac.trends.length > 60) ac.trends.splice(0, ac.trends.length - 60);
  return t;
}
export const lastTrend = (ac) => (ac.trends || [])[(ac.trends || []).length - 1] || null;
export function trendDue(ac, nowMs = Date.now()) {
  const t = lastTrend(ac);
  return !t || nowMs - Date.parse(t.at) >= TREND_EVERY_DAYS * 86400000;
}
export function trendBlock(ac, agent) {
  if (!TREND_USERS.includes(agent)) return '';
  const t = lastTrend(ac);
  if (!t) return '';
  const age = Math.floor((Date.now() - Date.parse(t.at)) / 86400000);
  const stale = age > 6 ? ' (ESKİ: kullanmadan önce doğrula)' : '';
  return `GÜNCEL TREND ÖZETİ (Trend Avcısı, ${t.at.slice(0, 10)}${stale}; işe uyanı seç, her işe zorla koyma, kopyalama):\n` + t.items.map((x) => `- [${x.kind}${x.platform ? '/' + x.platform : ''}] ${x.text}${x.link ? ' ' + x.link : ''}`).join('\n');
}

// ---- Prompta girecek hafıza bloğu (yetki süzgeçli, kısa) ----
export function memoryBlock(ac, agent, owner) {
  const ctx = { agent, owner, viewer: owner };
  const pick = (scope, n) => (ac.mem || []).filter((m) => m.scope === scope && m.kind !== 'talimat' && canRead(m, ctx) && (scope !== 'geri' || (m.owner === owner && m.agent === agent))).slice(-n);
  const parts = [];
  const line = (m) => `- ${m.text}`;
  const tal = (ac.mem || []).filter((m) => m.kind === 'talimat' && m.status === 'aktif' && (m.scope === 'kurum' || (m.scope === 'meslek' && m.agent === agent))).slice(-25);
  if (tal.length) parts.push(`KURUCUNUN TALİMATI (kesin uy; diğer her şeyin önünde):\n${tal.map(line).join('\n')}`);
  for (const [scope, n, title] of [['kurum', 8, 'KURUM HAFIZASI'], ['marka', 10, 'MARKA HAFIZASI (kurucu onaylı standart; değiştirme)'], ['ekip', 8, 'ORTAK EKİP HAFIZASI'], ['meslek', 10, 'MESLEK HAFIZAN (doğrulanmış)']]) {
    const l = pick(scope, n); if (l.length) parts.push(`${title}\n${l.map(line).join('\n')}`);
  }
  if (owner) {
    const g = pick('gorev', 6); if (g.length) parts.push(`GÖREV HAFIZAN (bu kişiyle)\n${g.map(line).join('\n')}`);
    const sig = signalsFor(ac, owner, agent);
    if (sig.length) parts.push('GERİ BİLDİRİM SİNYALLERİ (bu kişi; "tek" = zayıf, genelleme yapma; "tekrar/güçlü" = tercih):\n' + sig.map((s) => `- ${s.kind === 'iyi' ? 'Beğenir' : 'Reddeder'}: ${s.topic} [${s.strength}, ${s.n}x] son: ${s.last.slice(0, 140)}`).join('\n'));
  }
  const tb = trendBlock(ac, agent);
  if (tb) parts.push(tb);
  return parts.length ? parts.join('\n\n') : '';
}

// ---- Gelişim ölçüleri: yalnızca gerçek kayıttan; yetersizse null ----
export function growthCard(ac, db, agent) {
  const rs = (ac.ratings || []).filter((r) => r.agent === agent);
  const half = (a) => (a.length ? a.reduce((s, r) => s + r.score, 0) / a.length : null);
  const last5 = rs.slice(-5); const prev5 = rs.slice(-10, -5);
  const dir = rs.length >= 6 && prev5.length >= 3 ? (half(last5) - half(prev5) > 0.4 ? 'yukseliyor' : half(last5) - half(prev5) < -0.4 ? 'dusuyor' : 'sabit') : null;
  const jobs = (db.inbox || []).filter((m) => m.agent === agent || (m.steps || []).some((s) => s.agent === agent));
  const qc = jobs.filter((m) => m.qc && m.qc.status);
  const qcPass = qc.length >= 3 ? Math.round((qc.filter((m) => m.qc.status === 'gecti').length / qc.length) * 100) : null;
  const ex = (ac.exams || []).filter((e) => e.agent === agent && e.status === 'tamam').slice(-1)[0];
  const errs = {};
  for (const m of (ac.mem || [])) if (m.scope === 'geri' && m.agent === agent && m.kind === 'kotu' && m.status === 'aktif') { const k = (m.tags || [])[0] || 'genel'; errs[k] = (errs[k] || 0) + 1; }
  const repeated = Object.entries(errs).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => ({ topic: k, n }));
  const fresh = (ac.mem || []).filter((m) => m.scope === 'meslek' && m.agent === agent && m.status === 'aktif' && (m.tags || []).includes('araştırma')).slice(-1)[0];
  const collab = (ac.consult || []).filter((c) => c.from === agent || c.to === agent).length + (ac.teach || []).filter((t) => t.from === agent || t.to === agent).length;
  const evidence = rs.length + (ex ? 1 : 0) + qc.length;
  // Seviye: tek ölçüye değil, yeterli kanıtta birleşik doğrulamaya bağlı.
  let level = null;
  if (rs.length >= 5 && qcPass !== null) {
    const avg = half(rs); const exs = ex ? ex.score : null;
    const score = (avg / 5) * 50 + (qcPass / 100) * 30 + (exs !== null ? (exs / 100) * 20 : 10);
    level = score >= 85 ? 'uzman' : score >= 70 ? 'ileri' : score >= 50 ? 'orta' : 'gelisiyor';
  }
  return {
    level, levelNote: level ? '' : 'Seviye için en az 5 puan + 3 kalite kontrolü gerekir.',
    successRate: jobs.length >= 3 ? Math.round((jobs.filter((m) => m.status === 'tamam').length / jobs.length) * 100) : null,
    avg: rs.length >= 3 ? Math.round(half(rs) * 10) / 10 : null, dir, qcPass, repeated,
    knowledgeAt: fresh ? (fresh.lastAt || fresh.at) : null, collab, evidence,
    selfEvals: (ac.selfeval || []).filter((s) => s.agent === agent).length,
  };
}
