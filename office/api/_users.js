// Real accounts: a private JSON store (office/users.json) next to the office data.
// Passwords are scrypt hashes; invite tokens are stored as SHA-256 hashes only.
import crypto from 'node:crypto';
import { get, put, head } from '@vercel/blob';

const PATH = 'office/users.json';

export const ROLES = ['ortak', 'admin', 'member', 'viewer'];
export const SECTIONS = ['brief', 'team', 'inbox', 'reports', 'projects', 'calendar', 'give'];
export const ROLE_LABEL = { founder: 'Kurucu', ortak: 'Ortak (kurucuyla eşit)', admin: 'Yönetici', member: 'Ekip üyesi', viewer: 'Görüntüleyici' };
export const DEFAULT_SECTIONS = {
  viewer: ['brief', 'team', 'reports', 'projects', 'calendar'],
  member: ['brief', 'team', 'inbox', 'reports', 'projects', 'calendar', 'give'],
  admin: SECTIONS.slice(),
  ortak: SECTIONS.slice(),
};

const empty = () => ({ v: 1, users: [], invites: [], setupFails: [] });
let cache = { at: 0, value: null };

export const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const normEmail = (e) => String(e || '').trim().toLowerCase().slice(0, 120);
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
export const newToken = () => crypto.randomBytes(24).toString('base64url');
export const uid = () => `u_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;

export async function loadUsers({ fresh = false, forWrite = false } = {}) {
  if (!forWrite && !fresh && cache.value && Date.now() - cache.at < 8000) return { data: cache.value, etag: null };
  let etag = null;
  if (forWrite) {
    try {
      etag = (await head(PATH)).etag || null;
    } catch (err) {
      if (!/not.?found|does not exist|404/i.test(String(err && (err.name + ' ' + err.message)))) throw err;
      return { data: empty(), etag: null };
    }
  }
  let data = empty();
  try {
    const r = await get(PATH, { access: 'private', useCache: false });
    if (r && r.statusCode === 200) data = { ...empty(), ...JSON.parse(await new Response(r.stream).text()) };
  } catch {
    /* none yet */
  }
  if (!forWrite) cache = { at: Date.now(), value: data };
  return { data, etag };
}

export async function updateUsers(mutate) {
  let lastErr;
  for (let i = 0; i < 4; i++) {
    const { data, etag } = await loadUsers({ forWrite: true });
    const result = mutate(data);
    try {
      const opts = { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 0 };
      if (etag) opts.ifMatch = etag;
      await put(PATH, JSON.stringify(data), opts);
      cache = { at: Date.now(), value: data };
      return { data, result };
    } catch (err) {
      lastErr = err;
      if (!/precondition|etag|412|conflict/i.test(String(err && err.message))) throw err;
      await new Promise((r) => setTimeout(r, 120 * (i + 1)));
    }
  }
  throw lastErr;
}

const scrypt = (pw, salt) => new Promise((resolve, reject) =>
  crypto.scrypt(String(pw), salt, 32, (err, key) => (err ? reject(err) : resolve(key.toString('base64url')))));

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('base64url');
  return { salt, hash: await scrypt(pw, salt) };
}

export async function checkPw(user, pw) {
  if (!user || !user.salt || !user.hash) return false;
  const a = Buffer.from(await scrypt(pw, user.salt));
  const b = Buffer.from(user.hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const founderExists = (data) => data.users.some((u) => u.role === 'founder');
export const sectionsFor = (u) => (u.role === 'founder' || u.role === 'ortak' ? [...SECTIONS, 'ai'] : (Array.isArray(u.sections) && u.sections.length ? u.sections.filter((s) => SECTIONS.includes(s)) : DEFAULT_SECTIONS[u.role] || []));

// What the page may see of an account: never the hash, salt or push keys.
export const pub = (u) => ({
  id: u.id, email: u.email, name: u.name, role: u.role, roleLabel: ROLE_LABEL[u.role] || u.role,
  sections: sectionsFor(u), photo: u.photo || null,
  mode: u.mode || null, onboard: { claude: Boolean(u.onboard && u.onboard.claude), chrome: Boolean(u.onboard && u.onboard.chrome) }, keyUsed: Boolean(u.keyUsedAt), wake: Boolean(u.wake), createdAt: u.createdAt, lastLoginAt: u.lastLoginAt || null, disabled: Boolean(u.disabled),
});
