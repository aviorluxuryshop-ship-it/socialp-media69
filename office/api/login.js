import { sessionCookie, clearCookie, send, readBody } from './_lib.js';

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
  // No password: the page signs the founder in directly.
  res.setHeader('Set-Cookie', sessionCookie());
  return send(res, 200, { ok: true });
}
