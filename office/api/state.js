import { whoIs, loadDb, send } from './_lib.js';

// Whole office state for the signed-in founder or an agent with the bearer token.
export default async function handler(req, res) {
  const who = await whoIs(req);
  if (!who) return send(res, 401, { error: 'Giriş gerekli.' });
  try {
    const { db } = await loadDb();
    return send(res, 200, { who, serverTime: new Date().toISOString(), db });
  } catch (err) {
    return send(res, 500, { error: 'Veri okunamadı.', detail: String(err && err.message).slice(0, 200) });
  }
}
