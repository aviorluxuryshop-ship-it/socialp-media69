import { get } from '@vercel/blob';
import { getAuth, send } from './_lib.js';
import { loadMeta, partPath } from './upload.js';

// Serves an uploaded deliverable from the private store. Video players ask for
// byte ranges; each answer covers at most one 4 MB part, which keeps every
// response small and lets the browser seek.
async function readPart(id, n) {
  const r = await get(partPath(id, n), { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) throw new Error('Parça eksik');
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}

export default async function handler(req, res) {
  if (!(await getAuth(req)).who) return send(res, 401, { error: 'Giriş gerekli.' });
  const url = new URL(req.url, 'http://x');
  const meta = await loadMeta(url.searchParams.get('id'));
  if (!meta) return send(res, 404, { error: 'Dosya bulunamadı.' });

  const { size, partSize } = meta;
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
  let start = 0;
  let end = size - 1;
  if (m) {
    if (m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); }
    else { start = Number(m[1] || 0); if (m[2] !== '') end = Math.min(size - 1, Number(m[2])); }
    if (start >= size || start > end) {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.end();
    }
  }
  const n = Math.floor(start / partSize);
  end = Math.min(end, (n + 1) * partSize - 1);
  const partial = Boolean(m) || meta.parts > 1;

  let buf;
  try {
    buf = await readPart(meta.id, n);
  } catch {
    return send(res, 409, { error: 'Dosya yüklemesi henüz bitmedi.' });
  }
  const chunk = buf.subarray(start - n * partSize, end - n * partSize + 1);
  res.statusCode = partial ? 206 : 200;
  res.setHeader('Content-Type', meta.type);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Length', String(chunk.length));
  if (partial) res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  const dl = url.searchParams.get('dl');
  res.setHeader('Content-Disposition', `${dl ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(meta.name)}`);
  return res.end(chunk);
}
