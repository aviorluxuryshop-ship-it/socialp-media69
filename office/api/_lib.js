// Shared server helpers: auth (one password for the founder, one bearer token for
// agents in other chats) and the office database, a single private JSON blob.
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

// Returns 'founder' (browser session), 'agent' (bearer token from a Claude chat) or null.
// Agents send OFFICE_AGENT_TOKEN, or the office password itself, as a bearer token;
// in Claude cloud sessions the network proxy adds that header, the chat never sees it.
export async function whoIs(req) {
  const auth = String(req.headers.authorization || '').trim();
  if (auth) {
    // Accept "Bearer <secret>", "<scheme> <secret>" or the bare secret.
    const given = auth.includes(' ') ? auth.slice(auth.lastIndexOf(' ') + 1) : auth;
    const token = process.env.OFFICE_AGENT_TOKEN;
    if ((token && safeEqual(given, token)) || (await checkPassword(given))) return 'agent';
  }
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
