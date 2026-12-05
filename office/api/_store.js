// Small private JSON documents in Blob (office/<name>.json) with optimistic locking.
// Used for data that must not travel inside db.json (/api/state returns db.json).
import { get, put, head } from '@vercel/blob';

const path = (name) => `office/${name}.json`;
const cache = new Map();

export async function loadJson(name, empty, { fresh = false } = {}) {
  const hit = cache.get(name);
  if (!fresh && hit && Date.now() - hit.at < 5000) return hit.value;
  let value = empty();
  try {
    const r = await get(path(name), { access: 'private', useCache: false });
    if (r && r.statusCode === 200) value = { ...empty(), ...JSON.parse(await new Response(r.stream).text()) };
  } catch { /* none yet */ }
  cache.set(name, { at: Date.now(), value });
  return value;
}

export async function updateJson(name, empty, mutate) {
  let lastErr;
  for (let i = 0; i < 4; i++) {
    let etag = null;
    try {
      etag = (await head(path(name))).etag || null;
    } catch (err) {
      if (!/not.?found|does not exist|404/i.test(String(err && (err.name + ' ' + err.message)))) throw err;
    }
    const data = etag ? await loadJson(name, empty, { fresh: true }) : empty();
    const result = mutate(data);
    try {
      const opts = { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 0 };
      if (etag) opts.ifMatch = etag;
      await put(path(name), JSON.stringify(data), opts);
      cache.set(name, { at: Date.now(), value: data });
      return { data, result };
    } catch (err) {
      lastErr = err;
      if (!/precondition|etag|412|conflict/i.test(String(err && err.message))) throw err;
      await new Promise((r) => setTimeout(r, 120 * (i + 1)));
    }
  }
  throw lastErr;
}
