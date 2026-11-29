import { whoIs, checkPassword, setPassword, send, readBody } from './_lib.js';

// The founder changes the office password from inside the office.
// The same password is what Claude chats send as their bearer credential.
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  if ((await whoIs(req)) !== 'founder') return send(res, 401, { error: 'Önce ofise giriş yap.' });
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'İstek okunamadı.' });
  }
  const next = String(body.next || '');
  if (!(await checkPassword(body.current))) return send(res, 403, { error: 'Mevcut şifre yanlış.' });
  if (next.length < 8) return send(res, 400, { error: 'Yeni şifre en az 8 karakter olmalı.' });
  if (next.length > 128) return send(res, 400, { error: 'Yeni şifre en fazla 128 karakter olabilir.' });
  await setPassword(next);
  return send(res, 200, { ok: true });
}
