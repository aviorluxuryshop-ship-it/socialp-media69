import { whoIs, send } from './_lib.js';

// Diagnostics for agents: says whether a credential arrived and in what shape,
// never its value.
export default function handler(req, res) {
  const auth = String(req.headers.authorization || '');
  const parts = auth.trim().split(/\s+/).filter(Boolean);
  return send(res, 200, {
    who: whoIs(req),
    authorization: auth ? { words: parts.length, scheme: parts.length > 1 ? parts[0] : null, secretLength: (parts[parts.length - 1] || '').length } : null,
  });
}
