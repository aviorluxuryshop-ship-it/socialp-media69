import { sessionCookie, clearCookie, clearAuthCookie, send, readBody } from './_lib.js';
import { loadUsers, founderExists } from './_users.js';

// Old open-office sign-in. Once the founder account exists it is closed: people
// sign in with their account (/api/auth?a=login).
export default async function handler(req, res) {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', [clearCookie(), clearAuthCookie()]);
    return send(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  try { await readBody(req); } catch { return send(res, 400, { error: 'İstek okunamadı.' }); }
  const { data } = await loadUsers({ fresh: true });
  if (founderExists(data)) return send(res, 403, { error: 'Hesabınla giriş yap.' });
  res.setHeader('Set-Cookie', sessionCookie());
  return send(res, 200, { ok: true });
}
