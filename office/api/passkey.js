import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import {
  whoIs, send, readBody, sessionCookie, challengeCookie, clearChallengeCookie, readChallenge,
  loadPasskeys, savePasskeys, safeEqualStr, RP_ID, ORIGIN,
} from './_lib.js';

// Founder sign-in with a passkey. The very first passkey can only be created with
// the one-time setup code (OFFICE_SETUP_CODE, readable only in the Vercel project
// settings); after that, new passkeys can be added only from a signed-in session.
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (u8) => Buffer.from(u8).toString('base64url');
const u8 = (s) => new Uint8Array(Buffer.from(s, 'base64url'));
const USER_ID = new TextEncoder().encode('socialp-founder');

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { credentials } = await loadPasskeys();
    return send(res, 200, { registered: credentials.length > 0, setupReady: Boolean(process.env.OFFICE_SETUP_CODE) });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Use GET or POST.' });
  let body;
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: 'İstek okunamadı.' });
  }
  const store = await loadPasskeys();
  const who = await whoIs(req);

  try {
    if (body.action === 'register-options') {
      let kind;
      if (store.credentials.length === 0) {
        const code = process.env.OFFICE_SETUP_CODE;
        if (!code) return send(res, 503, { error: 'Kurulum kodu ayarlı değil.' });
        await pause(400);
        if (typeof body.setupCode !== 'string' || !safeEqualStr(body.setupCode.trim(), code)) {
          await pause(800);
          return send(res, 401, { error: 'Kurulum kodu yanlış.' });
        }
        kind = 'setup';
      } else if (who === 'founder') {
        kind = 'add';
      } else {
        return send(res, 403, { error: 'Yeni passkey sadece ofisin içinden eklenir.' });
      }
      const options = await generateRegistrationOptions({
        rpName: 'Socialp Media Web Design Office',
        rpID: RP_ID,
        userName: 'kurucu',
        userDisplayName: 'Kurucu',
        userID: USER_ID,
        attestationType: 'none',
        excludeCredentials: store.credentials.map((c) => ({ id: c.id, transports: c.transports })),
        authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
      });
      res.setHeader('Set-Cookie', challengeCookie(kind, options.challenge));
      return send(res, 200, { options });
    }

    if (body.action === 'register-verify') {
      const setup = readChallenge(req, 'setup');
      const add = readChallenge(req, 'add');
      // Setup works only while there is still no passkey; adding needs the founder.
      const challenge = setup && store.credentials.length === 0 ? setup : add && who === 'founder' ? add : null;
      if (!challenge) return send(res, 403, { error: 'Kayıt süresi doldu ya da izin yok. Baştan dene.' });
      const v = await verifyRegistrationResponse({
        response: body.response, expectedChallenge: challenge, expectedOrigin: ORIGIN, expectedRPID: RP_ID, requireUserVerification: true,
      });
      if (!v.verified || !v.registrationInfo) return send(res, 400, { error: 'Passkey doğrulanamadı.' });
      const { credential } = v.registrationInfo;
      store.credentials.push({
        id: credential.id, publicKey: b64(credential.publicKey), counter: credential.counter,
        transports: credential.transports || [], name: String(body.name || '').slice(0, 40) || 'Cihaz', at: new Date().toISOString(),
      });
      await savePasskeys(store);
      res.setHeader('Set-Cookie', [clearChallengeCookie(), sessionCookie()]);
      return send(res, 200, { ok: true });
    }

    if (body.action === 'login-options') {
      if (store.credentials.length === 0) return send(res, 409, { error: 'Henüz passkey yok.' });
      const options = await generateAuthenticationOptions({
        rpID: RP_ID,
        allowCredentials: store.credentials.map((c) => ({ id: c.id, transports: c.transports })),
        userVerification: 'required',
      });
      res.setHeader('Set-Cookie', challengeCookie('login', options.challenge));
      return send(res, 200, { options });
    }

    if (body.action === 'login-verify') {
      const challenge = readChallenge(req, 'login');
      if (!challenge) return send(res, 403, { error: 'Giriş süresi doldu. Tekrar dene.' });
      const id = body.response && body.response.id;
      const cred = store.credentials.find((c) => c.id === id);
      if (!cred) return send(res, 401, { error: 'Bu passkey ofiste kayıtlı değil.' });
      const v = await verifyAuthenticationResponse({
        response: body.response, expectedChallenge: challenge, expectedOrigin: ORIGIN, expectedRPID: RP_ID, requireUserVerification: true,
        credential: { id: cred.id, publicKey: u8(cred.publicKey), counter: cred.counter, transports: cred.transports },
      });
      if (!v.verified) return send(res, 401, { error: 'Passkey doğrulanamadı.' });
      cred.counter = v.authenticationInfo.newCounter;
      cred.lastUsed = new Date().toISOString();
      await savePasskeys(store);
      res.setHeader('Set-Cookie', [clearChallengeCookie(), sessionCookie()]);
      return send(res, 200, { ok: true });
    }
  } catch (err) {
    return send(res, 400, { error: String(err && err.message).slice(0, 200) });
  }
  return send(res, 400, { error: 'Bilinmeyen işlem.' });
}
