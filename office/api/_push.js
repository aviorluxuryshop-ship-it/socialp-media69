// Web push: subscriptions live in their own private file, never in the office data
// the pages read. Sending is best effort and never fails a write.
import { get, put, head } from '@vercel/blob';
import { loadUsers } from './_users.js';

const PATH = 'office/push.json';
const opts = { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 0 };

async function load(forWrite) {
  let etag = null;
  if (forWrite) {
    try { etag = (await head(PATH)).etag || null; } catch (e) { if (!/not.?found|does not exist|404/i.test(String(e && (e.name + ' ' + e.message)))) throw e; return { data: { subs: [] }, etag: null }; }
  }
  try {
    const r = await get(PATH, { access: 'private', useCache: false });
    if (r && r.statusCode === 200) return { data: { subs: [], ...JSON.parse(await new Response(r.stream).text()) }, etag };
  } catch { /* none */ }
  return { data: { subs: [] }, etag };
}

async function update(mutate) {
  for (let i = 0; i < 4; i++) {
    const { data, etag } = await load(true);
    const r = mutate(data);
    try { await put(PATH, JSON.stringify(data), etag ? { ...opts, ifMatch: etag } : opts); return r; } catch (e) {
      if (!/precondition|etag|412|conflict/i.test(String(e && e.message))) throw e;
      await new Promise((ok) => setTimeout(ok, 100 * (i + 1)));
    }
  }
  return null;
}

export const pushReady = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export async function saveSub(userKey, sub) {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys) throw new Error('Geçersiz abonelik.');
  return update((d) => {
    d.subs = d.subs.filter((s) => s.sub.endpoint !== sub.endpoint);
    d.subs.push({ userKey, sub: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } }, at: new Date().toISOString() });
    d.subs = d.subs.slice(-200);
    return true;
  });
}

export const dropSub = (endpoint) => update((d) => { d.subs = d.subs.filter((s) => s.sub.endpoint !== endpoint); return true; });

// notes: notification items. Who gets one follows its `to`: founder, admin (founder + admins), team (everyone).
export async function sendPush(notes) {
  if (!pushReady() || !notes.length) return;
  try {
    const webpush = (await import('web-push')).default;
    webpush.setVapidDetails('https://socialp-office.vercel.app', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    const { data: users } = await loadUsers({ fresh: true });
    const { data } = await load(false);
    const dead = [];
    for (const n of notes) {
      const targets = new Set(users.users.filter((u) => !u.disabled && (n.to === 'team' || u.id === n.to || (n.to === 'admin' && (u.role === 'admin' || u.role === 'founder' || u.role === 'ortak')) || (n.to === 'founder' && (u.role === 'founder' || u.role === 'ortak')))).map((u) => u.id));
      if (n.to === 'founder' || n.to === 'admin') targets.add('founder');
      const payload = JSON.stringify({ title: n.title, body: n.text || '', tag: n.key || n.id, ring: Boolean(n.ring), url: `/?view=${n.view || 'brief'}${n.ref ? `&ref=${encodeURIComponent(n.ref)}` : ''}&n=${n.id}` });
      await Promise.all(data.subs.filter((s) => targets.has(s.userKey)).map(async (s) => {
        try { await webpush.sendNotification(s.sub, payload, { TTL: 3600 }); } catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) dead.push(s.sub.endpoint); }
      }));
    }
    for (const ep of dead) await dropSub(ep);
  } catch { /* push is optional */ }
}
