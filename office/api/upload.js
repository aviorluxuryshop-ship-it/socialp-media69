import { get, put } from '@vercel/blob';
import { getAuth, send, readBody, newId, clip } from './_lib.js';

// Deliverables (videos, images, files) made on the founder's computer or in other
// chats. A function body is capped near 4.5 MB, so files arrive in 4 MB parts:
//   POST /api/upload            { name, type, size }  -> { id, partSize, parts, url }
//   PUT  /api/upload?id=&part=n  raw bytes (Content-Type: application/octet-stream)
// The file is then served by /api/file?id=... (with Range support for video).
export const PART_SIZE = 4 * 1024 * 1024;
const MAX_SIZE = 150 * 1024 * 1024;
const metaPath = (id) => `office/files/${id}/meta.json`;
export const partPath = (id, n) => `office/files/${id}/${n}`;

export async function loadMeta(id) {
  if (!/^file_[a-z0-9]+$/.test(String(id || ''))) return null;
  try {
    const r = await get(metaPath(id), { access: 'private', useCache: false });
    if (r && r.statusCode === 200) return JSON.parse(await new Response(r.stream).text());
  } catch {
    /* missing */
  }
  return null;
}

async function rawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = [];
  let total = 0;
  for await (const c of req) {
    total += c.length;
    if (total > PART_SIZE) throw new Error('Parça 4 MB sınırını aşıyor.');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

const BLOB_OPTS = { access: 'private', allowOverwrite: true, addRandomSuffix: false };

export default async function handler(req, res) {
  if (!(await getAuth(req)).who) return send(res, 401, { error: 'Giriş gerekli.' });
  const url = new URL(req.url, 'http://x');

  if (req.method === 'POST') {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { error: 'JSON okunamadı.' });
    }
    const size = Number(body.size);
    if (!Number.isFinite(size) || size <= 0) return send(res, 400, { error: 'size gerekli (bayt).' });
    if (size > MAX_SIZE) return send(res, 413, { error: 'Dosya 150 MB sınırını aşıyor.' });
    const meta = {
      id: newId('file'),
      name: clip(body.name, 120) || 'dosya',
      type: clip(body.type, 80) || 'application/octet-stream',
      size,
      partSize: PART_SIZE,
      parts: Math.ceil(size / PART_SIZE),
      at: new Date().toISOString(),
    };
    await put(metaPath(meta.id), JSON.stringify(meta), { ...BLOB_OPTS, contentType: 'application/json' });
    return send(res, 200, { id: meta.id, partSize: PART_SIZE, parts: meta.parts, url: `/api/file?id=${meta.id}` });
  }

  if (req.method === 'PUT') {
    const meta = await loadMeta(url.searchParams.get('id'));
    if (!meta) return send(res, 404, { error: 'Dosya bulunamadı. Önce POST ile başlat.' });
    const n = Number(url.searchParams.get('part'));
    if (!Number.isInteger(n) || n < 0 || n >= meta.parts) return send(res, 400, { error: `part 0..${meta.parts - 1} olmalı.` });
    let buf;
    try {
      buf = await rawBody(req);
    } catch (err) {
      return send(res, 413, { error: err.message });
    }
    const want = n === meta.parts - 1 ? meta.size - n * PART_SIZE : PART_SIZE;
    if (buf.length !== want) return send(res, 400, { error: `Parça ${n} için ${want} bayt bekleniyordu, ${buf.length} geldi.` });
    await put(partPath(meta.id, n), buf, { ...BLOB_OPTS, contentType: 'application/octet-stream' });
    return send(res, 200, { ok: true, part: n, parts: meta.parts });
  }

  return send(res, 405, { error: 'POST ya da PUT kullan.' });
}
