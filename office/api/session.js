import { whoIs, send } from './_lib.js';

// Lets the page ask "am I signed in?" without a 401 in the browser console.
export default async function handler(req, res) {
  const who = await whoIs(req);
  return send(res, 200, { signedIn: who === 'founder' || who === 'agent' });
}
