// Shared server helpers: auth (the founder's passkey session cookie) and the office
// database, a single private JSON blob.
import crypto from 'node:crypto';
import { get, head, put } from '@vercel/blob';

const DB_PATH = 'office/db.json';
const COOKIE = 'office_session';
const SESSION_HOURS = 12;

export const LIMITS = { activity: 500, reports: 200, inbox: 300, projects: 200, chat: 400 };

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

function secret() {
  const s = process.env.OFFICE_SECRET;
  if (!s) throw new Error('OFFICE_SECRET is not set');
  return s;
}

function sign(exp) {
  return crypto.createHmac('sha256', secret()).update(`office:${exp}`).digest('base64url');
}

export function sessionCookie() {
  // A browser-session cookie (no Max-Age): closing the browser ends it, and the
  // page asks for the passkey on every visit anyway. Hard limit: 12 hours.
  const exp = Date.now() + SESSION_HOURS * 3600e3;
  const value = `${exp}.${sign(exp)}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function readCookie(req, name = COOKIE) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

// Returns 'founder' (a valid session cookie, issued only after a passkey check) or null.
export async function whoIs(req) {
  const c = readCookie(req);
  const [exp, sig] = c.split('.');
  if (exp && sig && Number(exp) > Date.now()) {
    try {
      if (safeEqual(sig, sign(exp))) return 'founder';
    } catch {
      return null;
    }
  }
  return null;
}

// --- Passkeys (WebAuthn) ---------------------------------------------------
// The relying party is the production host; passkeys are bound to it.
export const RP_ID = process.env.OFFICE_RP_ID || 'socialp-office.vercel.app';
export const ORIGIN = process.env.OFFICE_ORIGIN || `https://${RP_ID}`;

// The challenge rides in a short-lived signed cookie, so no store is needed for it.
const CHALLENGE_COOKIE = 'office_challenge';

export function challengeCookie(kind, challenge) {
  const exp = Date.now() + 5 * 60e3;
  const body = `${kind}.${exp}.${challenge}`;
  const sig = crypto.createHmac('sha256', secret()).update(`challenge:${body}`).digest('base64url');
  return `${CHALLENGE_COOKIE}=${body}.${sig}; Path=/api/passkey; HttpOnly; Secure; SameSite=Strict; Max-Age=300`;
}

export const clearChallengeCookie = () => `${CHALLENGE_COOKIE}=; Path=/api/passkey; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function readChallenge(req, kind) {
  const parts = readCookie(req, CHALLENGE_COOKIE).split('.');
  if (parts.length !== 4) return null;
  const [k, exp, challenge, sig] = parts;
  if (k !== kind || !(Number(exp) > Date.now())) return null;
  const want = crypto.createHmac('sha256', secret()).update(`challenge:${k}.${exp}.${challenge}`).digest('base64url');
  return safeEqual(sig, want) ? challenge : null;
}

export const safeEqualStr = (a, b) => safeEqual(a, b);

// Registered passkeys live in their own private blob, never in db.json.
const PASSKEYS_PATH = 'office/passkeys.json';

export async function loadPasskeys() {
  try {
    const r = await get(PASSKEYS_PATH, { access: 'private', useCache: false });
    if (r && r.statusCode === 200) {
      const v = JSON.parse(await new Response(r.stream).text());
      return Array.isArray(v.credentials) ? v : { credentials: [] };
    }
  } catch {
    /* none yet */
  }
  return { credentials: [] };
}

export async function savePasskeys(value) {
  await put(PASSKEYS_PATH, JSON.stringify(value), {
    access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60,
  });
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
      if (!/not.?found|404/i.test(String(err && (err.name + err.message)))) throw err;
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
