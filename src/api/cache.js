import { lsGet, lsSet, lsRemove, lsKeys } from '../utils/storage.js';

const PREFIX = 'openshelf:cache:';
const MAX_ENTRIES = 80;
const mem = new Map();
const inflight = new Map();

function prune() {
  const keys = lsKeys(PREFIX);
  if (keys.length <= MAX_ENTRIES) return;
  const entries = keys.map((k) => ({ k, t: lsGet(k)?.t || 0 })).sort((a, b) => a.t - b.t);
  entries.slice(0, keys.length - MAX_ENTRIES + 10).forEach((e) => lsRemove(e.k));
}

function write(key, value) {
  const entry = { t: Date.now(), v: value };
  mem.set(key, entry);
  if (!lsSet(PREFIX + key, entry)) {
    // Quota exceeded: drop the oldest entries and try once more.
    lsKeys(PREFIX)
      .map((k) => ({ k, t: lsGet(k)?.t || 0 }))
      .sort((a, b) => a.t - b.t)
      .slice(0, 20)
      .forEach((e) => lsRemove(e.k));
    lsSet(PREFIX + key, entry);
  } else {
    prune();
  }
}

function read(key) {
  return mem.get(key) || lsGet(PREFIX + key);
}

/**
 * Cache a loader's result in memory + LocalStorage.
 * - Fresh entries (younger than ttl) are returned without a request.
 * - Concurrent calls for one key share a single request.
 * - If the loader fails and a stale entry exists, the stale entry is returned
 *   (stale-if-error), so a flaky API does not blank the UI.
 */
export async function cached(key, ttlMs, loader) {
  const hit = read(key);
  if (hit && Date.now() - hit.t < ttlMs) return hit.v;
  if (inflight.has(key)) return inflight.get(key);

  const p = (async () => {
    try {
      const value = await loader();
      write(key, value);
      return value;
    } catch (err) {
      if (hit) return hit.v;
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

export function peekCache(key) {
  return read(key)?.v ?? null;
}

export function clearApiCache() {
  mem.clear();
  lsKeys(PREFIX).forEach(lsRemove);
}
