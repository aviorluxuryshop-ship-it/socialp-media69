import { whoIs, loadDb, send } from './_lib.js';

// Whole office state for the signed-in founder or an agent with the bearer token.
export default async function handler(req, res) {
  const who = await whoIs(req);
  if (!who) return send(res, 401, { error: 'Giriş gerekli.' });
  try {
    const { db } = await loadDb();
    // Unchanged data: answer 304 without a body (the page polls every 30 s).
    const tag = `W/"${db.updatedAt || ''}-${who}"`;
    res.setHeader('ETag', tag);
    res.setHeader('Cache-Control', 'private, no-cache');
    if (req.headers['if-none-match'] === tag) { res.statusCode = 304; return res.end(); }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ who, serverTime: new Date().toISOString(), db }));
  } catch (err) {
    return send(res, 500, { error: 'Veri okunamadı.', detail: String(err && err.message).slice(0, 200) });
  }
}
