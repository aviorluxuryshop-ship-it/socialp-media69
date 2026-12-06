// Shared server helpers: auth (one password for the founder, one bearer token for
// agents in other chats) and the office database, a single private JSON blob.
import crypto from 'node:crypto';
import { get, head, put } from '@vercel/blob';
import { loadUsers, founderExists, sectionsFor, sha as shaHex } from './_users.js';

const DB_PATH = 'office/db.json';
const COOKIE = 'office_session';
const SESSION_HOURS = 12;

export const LIMITS = { activity: 500, reports: 200, inbox: 300, projects: 200, chat: 400, ai: 300, events: 400, errors: 200, notifications: 200, approvals: 200 };

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

function secret() {
  const s = process.env.OFFICE_SECRET;
  if (!s) throw new Error('OFFICE_SECRET is not set');
  return s;
}

// The password the founder sets inside the office lives as a scrypt hash in its
// own private blob (never in db.json, which /api/state returns). Until one is set,
// OFFICE_PASSWORD from the Vercel environment is the password.
const AUTH_PATH = 'office/auth.json';
let authCache = { at: 0, value: undefined };

async function storedAuth() {
  if (authCache.value !== undefined && Date.now() - authCache.at < 30000) return authCache.value;
  let value = null;
  try {
    const r = await get(AUTH_PATH, { access: 'private', useCache: false });
    if (r && r.statusCode === 200) value = JSON.parse(await new Response(r.stream).text());
  } catch {
    value = null;
  }
  authCache = { at: Date.now(), value };
  return value;
}

const scrypt = (pw, salt) => new Promise((resolve, reject) =>
  crypto.scrypt(String(pw), salt, 32, (err, key) => (err ? reject(err) : resolve(key.toString('base64url')))));

export async function checkPassword(input) {
  if (typeof input !== 'string' || !input) return false;
  const auth = await storedAuth();
  if (auth && auth.hash && auth.salt) return safeEqual(await scrypt(input, auth.salt), auth.hash);
  const pw = process.env.OFFICE_PASSWORD;
  return Boolean(pw) && safeEqual(input, pw);
}

export async function setPassword(next) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const value = { salt, hash: await scrypt(next, salt), at: new Date().toISOString() };
  await put(AUTH_PATH, JSON.stringify(value), {
    access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60,
  });
  authCache = { at: Date.now(), value };
}

function sign(exp) {
  return crypto.createHmac('sha256', secret()).update(`office:${exp}`).digest('base64url');
}

export function sessionCookie() {
  // A browser-session cookie (no Max-Age): closing the browser ends it, and the
  // page asks for the password on every visit anyway. Hard limit: 12 hours.
  const exp = Date.now() + SESSION_HOURS * 3600e3;
  const value = `${exp}.${sign(exp)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

function readCookie(req) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
}

// Who is calling. Order: agent key (Bearer), account cookie, the old open-office
// cookie (only while no founder account exists), then anonymous. Anonymous callers
// are treated as agents until OFFICE_ENFORCE=1 closes the API.
export const enforced = () => process.env.OFFICE_ENFORCE === '1';
const USER_COOKIE = 'office_user';
const USER_DAYS = 30;
const userSig = (id, exp) => crypto.createHmac('sha256', secret()).update(`user:${id}:${exp}`).digest('base64url');

export function authCookie(id) {
  const exp = Date.now() + USER_DAYS * 864e5;
  return `${USER_COOKIE}=${id}.${exp}.${userSig(id, exp)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${USER_DAYS * 86400}`;
}
export const clearAuthCookie = () => `${USER_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

function readNamed(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

export async function getAuth(req) {
  const bearer = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (bearer) {
    const keys = [process.env.OFFICE_API_KEY, process.env.OFFICE_AGENT_TOKEN].filter(Boolean);
    try { if (keys.some((k) => safeEqual(bearer[1].trim(), k))) return { who: 'agent' }; } catch { /* fall through */ }
    // A member's own postman key (mk_...): an agent that only sees and works on that member's jobs.
    const tok = bearer[1].trim();
    if (/^mk_[A-Za-z0-9_-]{20,}$/.test(tok)) {
      const { data: ud } = await loadUsers();
      const hash = shaHex(tok);
      const owner = ud.users.find((u) => u.keyHash && u.keyHash === hash && !u.disabled);
      if (owner) return { who: 'agent', member: owner.id };
    }
  }
  const { data } = await loadUsers();
  const [id, exp, sig] = readNamed(req, USER_COOKIE).split('.');
  if (id && exp && sig && Number(exp) > Date.now()) {
    try {
      if (safeEqual(sig, userSig(id, exp))) {
        const user = data.users.find((u) => u.id === id);
        if (user && !user.disabled) return { who: user.role === 'founder' || user.role === 'ortak' ? 'founder' : 'user', user };
      }
    } catch { /* bad cookie */ }
  }
  if (!founderExists(data)) {
    const [e2, s2] = readCookie(req).split('.');
    try { if (e2 && s2 && Number(e2) > Date.now() && safeEqual(s2, sign(e2))) return { who: 'founder', user: null, legacy: true }; } catch { /* ignore */ }
  }
  return enforced() ? { who: null } : { who: 'agent', anon: true };
}

export async function whoIs(req) {
  return (await getAuth(req)).who;
}

// The office data a given caller may see. Agents and the founder get everything;
// other accounts only the sections the founder opened for them.
// A private job (vis "ozel") is seen only by its owner, the founder's included. Jobs from before
// this rule have no vis and stay visible to everyone, as they were.
export const jobVisible = (m, me) => !(m.vis === 'ozel' && m.owner && m.owner !== me);

export function viewFor(db, auth) {
  const own = auth.user ? auth.user.id : 'founder';
  const reads = { [own]: (db.reads || {})[own] || {} };
  if (auth.who === 'agent') return { ...db, reads: {} };
  if (auth.who === 'founder') return { ...db, reads, inbox: (db.inbox || []).filter((m) => (m.owner === 'founder' && !(auth.user && auth.user.role === 'ortak' && m.vis === 'ozel')) || jobVisible(m, own)),
    errors: (db.errors || []).filter((e) => { const j = (db.inbox || []).find((x) => x.id === e.task); return !j || (j.owner === 'founder' && !(auth.user && auth.user.role === 'ortak' && j.vis === 'ozel')) || jobVisible(j, own); }),
    notifications: (db.notifications || []).filter((n) => ['founder', 'admin', 'team'].includes(n.to) || n.to === own) };
  const u = auth.user;
  const sec = new Set(sectionsFor(u));
  const mine = (n) => (n.to === 'team' || n.to === u.id || (n.to === 'admin' && u.role === 'admin'));
  const strip = (list) => (list || []).map(({ session, ...rest }) => rest);
  // üye kendi hesabını ekleyene kadar marka/kurucu verisini görmez
  const brandHidden = u.role === 'member';
  const out = {
    ...db,
    reads,
    chat: [], ai: [], decisions: [], approvals: [],
    errors: u.role === 'admin' ? (db.errors || []).filter((e) => { const j = (db.inbox || []).find((x) => x.id === e.task); return !j || jobVisible(j, u.id); }) : [],
    inbox: sec.has('inbox') ? strip((db.inbox || []).filter((m) => jobVisible(m, u.id))) : [],
    reports: sec.has('reports') && !brandHidden ? strip(db.reports) : [],
    metrics: (sec.has('reports') || sec.has('brief')) && !brandHidden ? db.metrics : {},
    projects: sec.has('projects') && !brandHidden ? strip(db.projects) : [],
    events: sec.has('calendar') ? db.events || [] : [],
    activity: brandHidden ? [] : strip(db.activity),
    notifications: (db.notifications || []).filter(mine),
  };
  return out;
}

export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

export function emptyDb() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    founderName: '',
    agents: {},
    activity: [],
    reports: [],
    inbox: [],
    chat: [],
    projects: [],
    metrics: {},
    ai: [],
    decisions: [],
    approvals: [],
    events: [],
    errors: [],
    notifications: [],
    reads: {},
  };
}

// For writes the ETag comes from head(): the storage response of get() carries
// it in a different format, and a conditional put() rejects that one.
export async function loadDb({ forWrite = false } = {}) {
  let etag = null;
  if (forWrite) {
    try {
      etag = (await head(DB_PATH)).etag || null;
    } catch (err) {
      if (!/not.?found|does not exist|404/i.test(String(err && (err.name + ' ' + err.message)))) throw err;
      return { db: emptyDb(), etag: null };
    }
  }
  const r = await get(DB_PATH, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return { db: emptyDb(), etag: null };
  const text = await new Response(r.stream).text();
  return { db: { ...emptyDb(), ...JSON.parse(text) }, etag };
}

async function saveDb(db, etag) {
  db.updatedAt = new Date().toISOString();
  const opts = {
    access: 'private',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  };
  if (etag) opts.ifMatch = etag;
  await put(DB_PATH, JSON.stringify(db), opts);
}

// Read, apply mutate(db), write back; retries when another writer got in first.
export async function updateDb(mutate) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    const { db, etag } = await loadDb({ forWrite: true });
    const result = mutate(db);
    try {
      await saveDb(db, etag);
      return { db, result };
    } catch (err) {
      lastErr = err;
      const msg = String(err && err.message);
      if (!/precondition|etag|412|conflict/i.test(msg)) throw err;
      await new Promise((r) => setTimeout(r, 120 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;

export function clip(value, max) {
  if (value === undefined || value === null) return undefined;
  return String(value).slice(0, max);
}

export function cap(list, max) {
  if (list.length > max) list.length = max;
  return list;
}
