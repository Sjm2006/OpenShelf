import { lsGet, lsSet } from './storage.js';
import { hash } from './spine.js';

/**
 * Cover quality rules.
 *  - minW / minH: anything smaller is a catalogue "no cover" placeholder or a tracking pixel, never a real cover.
 *  - idealH: a cover this tall (px, natural size) is sharp at every size OpenShelf draws it. Below it we still
 *    use the best genuine image on offer; we never enlarge it or swap in a different picture.
 */
export const COVER = { minW: 80, minH: 110, idealH: 400, heroH: 800 };

const probes = new Map(); // url -> Promise<{url,w,h}|null>

export function loadImage(url, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let done = false;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      fn(v);
    };
    const t = setTimeout(() => finish(reject, new Error('timeout')), timeout);
    img.decoding = 'async';
    img.onload = () => finish(resolve, { url, w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => finish(reject, new Error('error'));
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

/** Load each URL once per session (the browser cache serves the later <img>); failures resolve to null. */
export function probeImage(url) {
  if (!probes.has(url)) probes.set(url, loadImage(url).catch(() => null));
  return probes.get(url);
}

export const forgetProbe = (url) => probes.delete(url);

const usable = (r, portraitOnly) =>
  !!r && r.w >= COVER.minW && r.h >= COVER.minH && (!portraitOnly || r.h >= r.w * 1.05);

/**
 * Walk candidate URLs (best first). Stops at the first one that reaches `idealH`; otherwise keeps the
 * genuinely largest usable image seen. `onFound` fires every time a better image is found so the UI can
 * show the first good one immediately and upgrade quietly.
 */
export async function findBestCover(urls, { portraitOnly = false, idealH = COVER.idealH, onFound, isCancelled } = {}) {
  let best = null;
  for (const url of urls) {
    if (isCancelled?.()) return best;
    const r = await probeImage(url);
    if (!usable(r, portraitOnly)) continue;
    if (!best || r.w * r.h > best.w * best.h * 1.1) {
      best = r;
      onFound?.(best);
    }
    if (best.h >= idealH) break;
  }
  return best;
}

export const coverUrls = (book) => (book?.coverCandidates?.length ? book.coverCandidates : book?.cover ? [book.cover] : []);
export const coverSig = (urls) => String(hash(urls.join('|')));

// ---- remembered results: skip re-probing books we have already resolved (kept small, in LocalStorage) ----
const KEY = 'openshelf:covers:v1';
const MAX_ENTRIES = 300;
let store = null;
let timer = null;
const load = () => (store ||= lsGet(KEY, {}) || {});
const flush = () => {
  clearTimeout(timer);
  timer = setTimeout(() => lsSet(KEY, store), 1200);
};

export function getKnownCover(id, sig) {
  const e = load()[id];
  return e && e.s === sig ? { url: e.u, w: e.w, h: e.h } : null;
}

export function rememberCover(id, sig, r) {
  const s = load();
  s[id] = { u: r.url, w: r.w, h: r.h, s: sig, t: Date.now() };
  const ids = Object.keys(s);
  if (ids.length > MAX_ENTRIES) {
    ids.sort((a, b) => s[a].t - s[b].t).slice(0, ids.length - MAX_ENTRIES + 30).forEach((k) => delete s[k]);
  }
  flush();
}

export function forgetCover(id, url) {
  const s = load();
  if (s[id]) { delete s[id]; flush(); }
  if (url) forgetProbe(url);
}

const memo = new Map(); // `${id}|${sig}|${portraitOnly}` -> Promise<{url,w,h}|null>

/**
 * Best usable cover among a book's candidates, as {url, w, h} or null. Memoised per book.
 * Used by the landing shelf, which needs the verdict before it draws.
 */
export function resolveCover(book, { portraitOnly = false, idealH = COVER.idealH } = {}) {
  const urls = coverUrls(book);
  const key = `${book.id}|${coverSig(urls)}|${portraitOnly}|${idealH}`;
  if (!memo.has(key)) memo.set(key, findBestCover(urls, { portraitOnly, idealH }));
  return memo.get(key);
}

export function preload(urls) {
  urls.forEach((u) => probeImage(u));
}
