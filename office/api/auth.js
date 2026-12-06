import { send, readBody, authCookie, clearAuthCookie, getAuth, enforced } from './_lib.js';
import {
  loadUsers, updateUsers, hashPassword, checkPw, founderExists, pub, sha, newToken, uid, normEmail, validEmail,
  ROLES, SECTIONS, DEFAULT_SECTIONS,
} from './_users.js';

// Accounts: one endpoint, `?a=` picks the action.
//   GET  me | invite&token= | users | push-key
//   POST login | logout | setup | accept | profile | invite-create | invite-revoke | user-update | user-remove
const fail = (res, code, error) => send(res, code, { error });
const LOCK_AFTER = 6;
const LOCK_MS = 10 * 60e3;
const code = () => String(process.env.OFFICE_FOUNDER_CODE || '');
const founderEmail = () => normEmail(process.env.OFFICE_FOUNDER_EMAIL || 'aviorluxuryshop@gmail.com');

function tidyFails(list) {
  const cut = Date.now() - LOCK_MS;
  return (list || []).filter((t) => t > cut);
}

export default async function handler(req, res) {
  const a = new URL(req.url, 'http://x').searchParams.get('a') || (req.query && req.query.a) || '';
  const url = new URL(req.url, 'http://x');
  const auth = await getAuth(req);
  let body = {};
  if (req.method === 'POST') {
    try { body = await readBody(req); } catch { return fail(res, 400, 'JSON okunamadı.'); }
  }
  const me = auth.user || null;
  const isFounder = auth.who === 'founder' && me && me.role === 'founder';

  try {
    if (a === 'me') {
      const { data } = await loadUsers({ fresh: true });
      return send(res, 200, {
        signedIn: Boolean(auth.who), who: auth.who, user: me ? pub(me) : null,
        founderExists: founderExists(data), enforce: enforced(), setupReady: true,
      });
    }

    if (a === 'login' && req.method === 'POST') {
      const email = normEmail(body.email);
      const { data } = await loadUsers({ fresh: true });
      const u = data.users.find((x) => x.email === email);
      if (u && tidyFails(u.fails).length >= LOCK_AFTER) return fail(res, 429, 'Çok fazla deneme. 10 dakika sonra tekrar dene.');
      const ok = u && !u.disabled && await checkPw(u, String(body.password || ''));
      if (!ok) {
        if (u) await updateUsers((d) => { const x = d.users.find((y) => y.id === u.id); if (x) x.fails = [...tidyFails(x.fails), Date.now()]; });
        return fail(res, 401, 'E-posta ya da şifre yanlış.');
      }
      await updateUsers((d) => { const x = d.users.find((y) => y.id === u.id); x.fails = []; x.lastLoginAt = new Date().toISOString(); });
      res.setHeader('Set-Cookie', authCookie(u.id));
      return send(res, 200, { ok: true, user: pub(u) });
    }

    // The member's own postman key: lets the member's Claude account work on that member's jobs only.
    if (a === 'key-status') {
      if (!me) return fail(res, 401, 'Giriş gerekli.');
      const { data } = await loadUsers({ fresh: true });
      const u = data.users.find((x) => x.id === me.id);
      return send(res, 200, { has: Boolean(u && u.keyHash), at: (u && u.keyAt) || null });
    }
    if (a === 'key-create' && req.method === 'POST') {
      if (!me || me.role === 'viewer') return fail(res, 403, 'Bu hesap anahtar alamaz.');
      const token = 'mk_' + newToken();
      await updateUsers((d) => { const x = d.users.find((y) => y.id === me.id); if (x) { x.keyHash = sha(token); x.keyAt = new Date().toISOString(); } });
      return send(res, 200, { ok: true, token });
    }
    if (a === 'key-revoke' && req.method === 'POST') {
      if (!me) return fail(res, 401, 'Giriş gerekli.');
      await updateUsers((d) => { const x = d.users.find((y) => y.id === me.id); if (x) { delete x.keyHash; delete x.keyAt; } });
      return send(res, 200, { ok: true });
    }

    // First choice after sign-in: only look around, or give jobs. Giving jobs needs the two setup steps below.
    if (a === 'mode-set' && req.method === 'POST') {
      if (!me || me.role === 'founder' || me.role === 'ortak' || me.role === 'viewer') return fail(res, 403, 'Bu hesapta seçim yok.');
      const mode = body.mode === 'work' ? 'work' : 'view';
      await updateUsers((d) => { const x = d.users.find((y) => y.id === me.id); if (x) x.mode = mode; });
      return send(res, 200, { ok: true, mode });
    }
    // Setup step confirmed by the member (the second tap, "evet, yaptım"). Claude first, then Chrome.
    if (a === 'onboard-step' && req.method === 'POST') {
      if (!me || me.role === 'founder' || me.role === 'ortak' || me.role === 'viewer') return fail(res, 403, 'Bu hesapta kurulum yok.');
      const step = body.step === 'chrome' ? 'chrome' : 'claude';
      const out = await updateUsers((d) => {
        const x = d.users.find((y) => y.id === me.id);
        if (!x) return { err: 'Hesap yok.' };
        if (step === 'claude' && !x.keyHash) return { err: 'Önce anahtarı oluştur.' };
        if (step === 'chrome' && !(x.onboard && x.onboard.claude)) return { err: 'Önce Claude bağlantısını bitir.' };
        x.onboard = { ...(x.onboard || {}), [step]: new Date().toISOString() };
        return { ok: true };
      });
      return out.result.err ? fail(res, 400, out.result.err) : send(res, 200, { ok: true });
    }

    // The member's own routine trigger: the site fires it the moment the member gives a job (no hourly wait).
    if (a === 'wake-set' && req.method === 'POST') {
      if (!me || me.role === 'founder' || me.role === 'ortak' || me.role === 'viewer') return fail(res, 403, 'Bu hesapta gerekmez.');
      let host = '';
      try { const u = new URL(String(body.url || '')); if (u.protocol === 'https:') host = u.hostname; } catch { /* bad url */ }
      if (!/(^|\.)(anthropic\.com|claude\.ai)$/.test(host)) return fail(res, 400, 'Adres claude.ai ya da anthropic.com olmalı.');
      const token = String(body.token || '').trim();
      if (token.length < 10 || token.length > 400) return fail(res, 400, 'Token geçersiz.');
      await updateUsers((d) => { const x = d.users.find((y) => y.id === me.id); if (x) x.wake = { url: String(body.url).trim().slice(0, 400), token }; });
      return send(res, 200, { ok: true });
    }
    if (a === 'wake-clear' && req.method === 'POST') {
      if (!me) return fail(res, 401, 'Giriş gerekli.');
      await updateUsers((d) => { const x = d.users.find((y) => y.id === me.id); if (x) delete x.wake; });
      return send(res, 200, { ok: true });
    }

    if (a === 'logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', clearAuthCookie());
      return send(res, 200, { ok: true });
    }

    // First start: the founder account is made once, with the setup code only the owner holds.
    if (a === 'setup' && req.method === 'POST') {
      const { data } = await loadUsers({ fresh: true });
      if (founderExists(data)) return fail(res, 409, 'Kurucu hesabı zaten var.');
      if (tidyFails(data.setupFails).length >= LOCK_AFTER) return fail(res, 429, 'Çok fazla deneme. 10 dakika sonra tekrar dene.');
      const email = normEmail(body.email);
      // Founder = the owner's e-mail. Anyone else needs the setup code.
      if (email !== founderEmail() && !(code() && String(body.code || '') === code())) {
        await updateUsers((d) => { d.setupFails = [...tidyFails(d.setupFails), Date.now()]; });
        return fail(res, 403, 'Kurucu hesabı yalnızca kurucunun e-postasıyla açılır.');
      }
      if (!validEmail(email)) return fail(res, 400, 'Geçerli bir e-posta yaz.');
      if (String(body.password || '').length < 8) return fail(res, 400, 'Şifre en az 8 karakter olmalı.');
      const hp = await hashPassword(body.password);
      const user = { id: uid(), email, name: String(body.name || 'Kurucu').trim().slice(0, 40) || 'Kurucu', role: 'founder', ...hp, createdAt: new Date().toISOString() };
      const out = await updateUsers((d) => { if (founderExists(d)) return null; d.users.push(user); return user; });
      if (!out.result) return fail(res, 409, 'Kurucu hesabı zaten var.');
      res.setHeader('Set-Cookie', authCookie(user.id));
      return send(res, 200, { ok: true, user: pub(user) });
    }

    if (a === 'invite' && req.method === 'GET') {
      const t = url.searchParams.get('token') || '';
      const { data } = await loadUsers({ fresh: true });
      const inv = data.invites.find((i) => i.hash === sha(t));
      if (!inv || inv.usedBy || inv.revoked || Date.parse(inv.expiresAt) < Date.now()) return fail(res, 404, 'Davet geçersiz ya da süresi dolmuş.');
      return send(res, 200, { ok: true, email: inv.email || '', role: inv.role });
    }

    if (a === 'accept' && req.method === 'POST') {
      const t = String(body.token || '');
      const email = normEmail(body.email);
      if (!validEmail(email)) return fail(res, 400, 'Geçerli bir e-posta yaz.');
      if (String(body.password || '').length < 8) return fail(res, 400, 'Şifre en az 8 karakter olmalı.');
      const hp = await hashPassword(body.password);
      const out = await updateUsers((d) => {
        const inv = d.invites.find((i) => i.hash === sha(t));
        if (!inv || inv.usedBy || inv.revoked || Date.parse(inv.expiresAt) < Date.now()) return { err: 'Davet geçersiz ya da süresi dolmuş.' };
        if (inv.email && inv.email !== email) return { err: 'Bu davet başka bir e-posta için.' };
        if (d.users.some((u) => u.email === email)) return { err: 'Bu e-posta ile zaten bir hesap var.' };
        const user = { id: uid(), email, name: String(body.name || email.split('@')[0]).trim().slice(0, 40), role: inv.role, sections: inv.sections, ...hp, createdAt: new Date().toISOString(), invitedBy: inv.by };
        d.users.push(user);
        inv.usedBy = user.id;
        inv.usedAt = user.createdAt;
        return { user };
      });
      if (out.result.err) return fail(res, 400, out.result.err);
      res.setHeader('Set-Cookie', authCookie(out.result.user.id));
      return send(res, 200, { ok: true, user: pub(out.result.user) });
    }

    // Everything below needs a signed-in account.
    if (!me) return fail(res, 401, 'Giriş gerekli.');

    if (a === 'push-key' && req.method === 'GET') return send(res, 200, { key: process.env.VAPID_PUBLIC_KEY || '' });

    if (a === 'profile' && req.method === 'POST') {
      const patch = {};
      if (body.name !== undefined) patch.name = String(body.name).trim().slice(0, 40);
      if (body.photo !== undefined) patch.photo = /^file_[a-z0-9]+$/.test(String(body.photo)) ? String(body.photo) : null;
      let hp = null;
      if (body.newPassword) {
        if (!(await checkPw(me, String(body.password || '')))) return fail(res, 401, 'Mevcut şifre yanlış.');
        if (String(body.newPassword).length < 8) return fail(res, 400, 'Yeni şifre en az 8 karakter olmalı.');
        hp = await hashPassword(body.newPassword);
      }
      const out = await updateUsers((d) => { const u = d.users.find((x) => x.id === me.id); Object.assign(u, patch, hp || {}); return u; });
      return send(res, 200, { ok: true, user: pub(out.result) });
    }

    // From here on: founder only. Nobody else can change who has access.
    if (!isFounder) return fail(res, 403, 'Bu işlem yalnızca kurucuya açık.');

    if (a === 'users' && req.method === 'GET') {
      const { data } = await loadUsers({ fresh: true });
      const live = data.invites.filter((i) => !i.usedBy && !i.revoked && Date.parse(i.expiresAt) > Date.now());
      return send(res, 200, {
        users: data.users.map(pub),
        invites: live.map((i) => ({ id: i.id, email: i.email || '', role: i.role, sections: i.sections, createdAt: i.createdAt, expiresAt: i.expiresAt })),
      });
    }

    const cleanSections = (list, role) => {
      const s = Array.isArray(list) ? list.filter((x) => SECTIONS.includes(x)) : null;
      return s && s.length ? s : DEFAULT_SECTIONS[role];
    };

    if (a === 'invite-create' && req.method === 'POST') {
      const role = ROLES.includes(body.role) ? body.role : 'viewer';
      const email = body.email ? normEmail(body.email) : '';
      if (email && !validEmail(email)) return fail(res, 400, 'Geçerli bir e-posta yaz.');
      const token = newToken();
      const now = Date.now();
      const inv = { id: uid(), hash: sha(token), email, role, sections: cleanSections(body.sections, role), by: me.id, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 7 * 864e5).toISOString() };
      await updateUsers((d) => { d.invites.push(inv); d.invites = d.invites.slice(-100); });
      const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
      return send(res, 200, { ok: true, id: inv.id, link: `${origin}/?invite=${token}`, expiresAt: inv.expiresAt });
    }

    if (a === 'invite-revoke' && req.method === 'POST') {
      await updateUsers((d) => { const i = d.invites.find((x) => x.id === body.id); if (i) i.revoked = true; });
      return send(res, 200, { ok: true });
    }

    if (a === 'user-update' && req.method === 'POST') {
      const out = await updateUsers((d) => {
        const u = d.users.find((x) => x.id === body.id);
        if (!u) return { err: 'Kullanıcı bulunamadı.' };
        if (u.role === 'founder') return { err: 'Kurucu hesabı değiştirilemez.' };
        if (body.role !== undefined) { if (!ROLES.includes(body.role)) return { err: 'Geçersiz rol.' }; u.role = body.role; if (body.sections === undefined) u.sections = undefined; }
        if (body.sections !== undefined) u.sections = cleanSections(body.sections, u.role);
        if (body.disabled !== undefined) u.disabled = Boolean(body.disabled);
        return { u };
      });
      if (out.result.err) return fail(res, 400, out.result.err);
      return send(res, 200, { ok: true, user: pub(out.result.u) });
    }

    if (a === 'user-remove' && req.method === 'POST') {
      const out = await updateUsers((d) => {
        const u = d.users.find((x) => x.id === body.id);
        if (!u) return { err: 'Kullanıcı bulunamadı.' };
        if (u.role === 'founder') return { err: 'Kurucu hesabı silinemez.' };
        d.users = d.users.filter((x) => x.id !== body.id);
        return {};
      });
      if (out.result.err) return fail(res, 400, out.result.err);
      return send(res, 200, { ok: true });
    }

    return fail(res, 404, 'Bilinmeyen işlem.');
  } catch (err) {
    return fail(res, 500, String(err && err.message).slice(0, 160));
  }
}
