import { checkPassword, sessionCookie, clearCookie, send, readBody } from './_lib.js';

// Slows down password guessing without needing a store for attempt counts.
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearCookie());
    return send(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'İstek okunamadı.' });
  }
  await pause(400);
  if (!(await checkPassword(body.password))) {
    await pause(800);
    return send(res, 401, { error: 'Şifre yanlış. Tekrar dene.' });
  }
  res.setHeader('Set-Cookie', sessionCookie());
  return send(res, 200, { ok: true });
}
