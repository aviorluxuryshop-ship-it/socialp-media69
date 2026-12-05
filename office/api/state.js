import { getAuth, loadDb, send, viewFor } from './_lib.js';

// Office state for the caller: everything for the founder and agents, only the
// opened sections for other accounts.
export default async function handler(req, res) {
  const auth = await getAuth(req);
  if (!auth.who) return send(res, 401, { error: 'Giriş gerekli.' });
  if (auth.member) return send(res, 403, { error: 'Bu anahtar yalnızca kendi işlerini okur (/api/inbox).' });
  try {
    const { db } = await loadDb();
    const who = auth.who;
    const tag = `W/"${db.updatedAt || ''}-${who}-${auth.user ? auth.user.id + (auth.user.role || '') + (auth.user.sections || []).join('') : ''}"`;
    res.setHeader('ETag', tag);
    res.setHeader('Cache-Control', 'private, no-cache');
    if (req.headers['if-none-match'] === tag) { res.statusCode = 304; return res.end(); }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ who, serverTime: new Date().toISOString(), db: viewFor(db, auth) }));
  } catch (err) {
    return send(res, 500, { error: 'Veri okunamadı.', detail: String(err && err.message).slice(0, 200) });
  }
}
