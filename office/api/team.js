import crypto from 'node:crypto';
import { getAuth, send, readBody } from './_lib.js';
import { loadUsers, pub } from './_users.js';
import { loadJson, updateJson } from './_store.js';
import { emptyAcademy } from '../lib/academy.js';
import { sendPush } from './_push.js';

// Team chat and calls between people (agents do not use this).
//   GET  members | messages&ch=&after= | call&ch=
//   POST send {ch,text} | call-start {ch,mode:audio|video}
// Channels: "genel" (everyone) and "dm:<idA>:<idB>" (only those two).
// Calls use Jitsi Meet (free, peer-to-peer in the browser, no server of ours, no Claude use).
// The room name is an HMAC of the channel, so only people who can open the channel get it.
const FILE = 'team';
const empty = () => ({ v: 1, messages: [], prefs: {}, board: [] });
const BOARD_MAX = 2500;
const RING_MS = 60000;
const MAX = 600;
const fail = (res, code, error) => send(res, code, { error });
const dm = (a, b) => `dm:${[a, b].sort().join(':')}`;

function allowed(ch, me) {
  if (ch === 'genel') return true;
  const m = /^dm:([^:]+):([^:]+)$/.exec(ch);
  return Boolean(m && (m[1] === me || m[2] === me) && dm(m[1], m[2]) === ch);
}

export default async function handler(req, res) {
  const auth = await getAuth(req);
  if (auth.who !== 'founder' && auth.who !== 'user') return fail(res, 401, 'Giriş gerekli.');
  const me = auth.user ? auth.user.id : 'founder';
  const myName = auth.user ? auth.user.name : 'Kurucu';
  const url = new URL(req.url, 'http://x');
  const a = url.searchParams.get('a') || '';
  let body = {};
  if (req.method === 'POST') {
    try { body = await readBody(req); } catch { return fail(res, 400, 'JSON okunamadı.'); }
  }
  try {
    if (a === 'members') {
      const { data } = await loadUsers();
      const ac = await loadJson('academy', emptyAcademy);
      const list = data.users.filter((u) => !u.disabled).map((u) => { const p = pub(u); return { id: p.id, name: p.name, role: p.role, photo: p.photo, tags: (ac.profiles[p.id] || {}).tags || [] }; });
      return send(res, 200, { me, members: list });
    }
    if (a === 'messages') {
      const ch = url.searchParams.get('ch') || 'genel';
      if (!allowed(ch, me)) return fail(res, 403, 'Bu sohbete erişimin yok.');
      const after = url.searchParams.get('after') || '';
      const t = await loadJson(FILE, empty);
      let list = t.messages.filter((m) => m.ch === ch);
      if (after) { const i = list.findIndex((m) => m.id === after); if (i >= 0) list = list.slice(i + 1); } else list = list.slice(-80);
      const now = Date.now();
      const typing = Object.entries((t.typing && t.typing[ch]) || {}).filter(([id, at]) => id !== me && now - at < 6000).map(([id]) => id);
      return send(res, 200, { ch, messages: list, seen: (t.seen && t.seen[ch]) || {}, typing });
    }
    if (a === 'calls') {
      const t = await loadJson(FILE, empty);
      return send(res, 200, { calls: t.messages.filter((m) => m.call && allowed(m.ch, me)).slice(-25).reverse().map((m) => ({ id: m.id, ch: m.ch, mode: m.call, name: m.name, at: m.at })) });
    }
    if (a === 'board') {
      const t = await loadJson(FILE, empty);
      const b = t.board || [];
      const from = Math.max(0, Number(url.searchParams.get('from')) || 0);
      return send(res, 200, { total: b.length, epoch: (t.boardEpoch || 0), strokes: from > b.length ? b : b.slice(from) });
    }
    if (a === 'prefs') {
      const t = await loadJson(FILE, empty);
      return send(res, 200, { calls: !(t.prefs && t.prefs[me] && t.prefs[me].calls === false) });
    }
    if (a === 'ring') {
      const t = await loadJson(FILE, empty);
      if (t.prefs && t.prefs[me] && t.prefs[me].calls === false) return send(res, 200, { ring: null });
      const now = Date.now();
      const m = [...t.messages].reverse().find((x) => x.call && x.userId !== me && now - Date.parse(x.at) < RING_MS && allowed(x.ch, me));
      return send(res, 200, { ring: m ? { id: m.id, ch: m.ch, mode: m.call, name: m.name, at: m.at } : null });
    }
    if (a === 'call') {
      const ch = url.searchParams.get('ch') || 'genel';
      if (!allowed(ch, me)) return fail(res, 403, 'Bu sohbete erişimin yok.');
      const key = process.env.OFFICE_SECRET || '';
      if (!key) return fail(res, 500, 'Sunucu ayarı eksik.');
      const room = 'socialp-' + crypto.createHmac('sha256', key).update('call:' + ch).digest('hex').slice(0, 20);
      return send(res, 200, { room, url: `https://meet.jit.si/${room}` });
    }
    if (req.method !== 'POST') return fail(res, 405, 'Yöntem desteklenmiyor.');
    if (auth.user && auth.user.role === 'viewer') return fail(res, 403, 'Görüntüleyici yazamaz.');
    if (a === 'seen' || a === 'typing') {
      const ch = String(body.ch || 'genel');
      if (!allowed(ch, me)) return fail(res, 403, 'Bu sohbete erişimin yok.');
      await updateJson(FILE, empty, (d) => {
        if (a === 'seen') { d.seen = d.seen || {}; d.seen[ch] = d.seen[ch] || {}; d.seen[ch][me] = String(body.id || '').slice(0, 40); }
        else { d.typing = d.typing || {}; d.typing[ch] = d.typing[ch] || {}; d.typing[ch][me] = Date.now(); }
      });
      return send(res, 200, { ok: true });
    }
    if (a === 'board-add') {
      const add = (Array.isArray(body.strokes) ? body.strokes : []).slice(0, 20).map((k) => (k && /^file_[a-z0-9]+$/.test(String(k.img || '')) ? { img: k.img, x: Math.min(1, Math.max(0, Number(k.x) || 0)), y: Math.min(1, Math.max(0, Number(k.y) || 0)), w: Math.min(1, Math.max(0.02, Number(k.w) || 0.3)), h: Math.min(1, Math.max(0.02, Number(k.h) || 0.3)), by: me } : { c: String(k.c || '#111').slice(0, 9), w: Math.min(40, Math.max(1, Number(k.w) || 3)), p: (Array.isArray(k.p) ? k.p : []).slice(0, 600).map((q) => [Math.round(Math.min(1, Math.max(0, Number(q[0]) || 0)) * 10000) / 10000, Math.round(Math.min(1, Math.max(0, Number(q[1]) || 0)) * 10000) / 10000]), by: me })).filter((k) => k.img || k.p.length);
      await updateJson(FILE, empty, (d) => { d.board = (d.board || []).concat(add); if (d.board.length > BOARD_MAX) { d.board = d.board.slice(-BOARD_MAX); d.boardEpoch = (d.boardEpoch || 0) + 1; } });
      return send(res, 200, { ok: true });
    }
    if (a === 'board-clear') {
      await updateJson(FILE, empty, (d) => { d.board = []; d.boardEpoch = (d.boardEpoch || 0) + 1; });
      return send(res, 200, { ok: true });
    }
    if (a === 'react') {
      const em = String(body.emoji || '').slice(0, 8);
      if (!em) return fail(res, 400, 'Emoji yok.');
      let ok = false;
      await updateJson(FILE, empty, (d) => { const m = d.messages.find((x) => x.id === body.id && allowed(x.ch, me)); if (!m) return; ok = true; m.reacts = m.reacts || {}; const l = m.reacts[em] || []; m.reacts[em] = l.includes(me) ? l.filter((x) => x !== me) : l.concat(me); if (!m.reacts[em].length) delete m.reacts[em]; });
      return ok ? send(res, 200, { ok: true }) : fail(res, 404, 'Mesaj yok.');
    }
    if (a === 'prefs') {
      const on = body.calls !== false;
      await updateJson(FILE, empty, (d) => { d.prefs = d.prefs || {}; d.prefs[me] = { ...(d.prefs[me] || {}), calls: on }; });
      return send(res, 200, { ok: true, calls: on });
    }
    if (a === 'send' || a === 'call-start') {
      const ch = String(body.ch || 'genel');
      if (!allowed(ch, me)) return fail(res, 403, 'Bu sohbete erişimin yok.');
      let text = String(body.text || '').trim().slice(0, 2000);
      let call;
      if (a === 'call-start') {
        call = body.mode === 'video' ? 'video' : 'audio';
        text = `${myName} ${call === 'video' ? 'görüntülü' : 'sesli'} arama başlattı.`;
      }
      const f = body.file && /^file_[a-z0-9]+$/.test(String(body.file.id || '')) ? { id: body.file.id, name: String(body.file.name || 'dosya').slice(0, 120), type: String(body.file.type || '').slice(0, 80), size: Number(body.file.size) || 0, kind: ['voice'].includes(body.file.kind) ? body.file.kind : '' } : null;
      if (f && !text) text = f.kind === 'voice' ? 'Sesli mesaj' : f.name;
      if (!text) return fail(res, 400, 'Boş mesaj.');
      const msg = { id: `tm_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`, ch, userId: me, name: myName, text, call, file: f || undefined, at: new Date().toISOString() };
      await updateJson(FILE, empty, (d) => { d.messages.push(msg); if (d.messages.length > MAX) d.messages.splice(0, d.messages.length - MAX); });
      if (!call && /@/.test(text)) {
        try {
          const { data } = await loadUsers();
          const low = text.toLowerCase();
          const hit = data.users.filter((u) => !u.disabled && u.id !== me && allowed(ch, u.id) && low.includes('@' + String(u.name).toLowerCase()));
          if (hit.length) await sendPush(hit.map((u) => ({ id: msg.id, to: u.id, key: `men-${msg.id}-${u.id}`, title: `${myName} seni etiketledi`, text: text.slice(0, 100), view: 'team' })));
        } catch { /* push is optional */ }
      }
      if (call) {
        try {
          const { data } = await loadUsers();
          const t = await loadJson(FILE, empty);
          const ids = ['founder', ...data.users.filter((u) => !u.disabled).map((u) => u.id)].filter((id) => id !== me && allowed(ch, id) && !(t.prefs && t.prefs[id] && t.prefs[id].calls === false));
          await sendPush(ids.map((id) => ({ id: msg.id, to: id, key: `call-${msg.id}`, title: 'Socialp Media arıyor', text: `${myName} ${call === 'video' ? 'görüntülü' : 'sesli'} arama`, view: 'team', ring: true })));
        } catch { /* push is optional */ }
      }
      return send(res, 200, { ok: true, message: msg });
    }
    return fail(res, 404, 'Bilinmeyen işlem.');
  } catch (err) {
    return fail(res, 500, String(err && err.message || 'Hata').slice(0, 160));
  }
}
