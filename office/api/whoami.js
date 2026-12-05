import { getAuth, send } from './_lib.js';

// Diagnostics for agents: says whether a credential arrived and in what shape,
// never its value.
export default async function handler(req, res) {
  const auth = String(req.headers.authorization || '');
  const parts = auth.trim().split(/\s+/).filter(Boolean);
  return send(res, 200, {
    who: (await getAuth(req)).who,
    authorization: auth ? { words: parts.length, scheme: parts.length > 1 ? parts[0] : null, secretLength: (parts[parts.length - 1] || '').length } : null,
  });
}
