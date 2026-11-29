import { clearCookie, send } from './_lib.js';

// Sign-in happens with a passkey (/api/passkey). This endpoint only signs out.
export default async function handler(req, res) {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearCookie());
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Giriş passkey ile yapılır.' });
}
