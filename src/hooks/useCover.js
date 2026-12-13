import { useCallback, useEffect, useRef, useState } from 'react';
import { coverSig, coverUrls, findBestCover, forgetCover, getKnownCover, rememberCover } from '../utils/images.js';

const LOADING = { status: 'loading' };
const NONE = { status: 'none' };

/**
 * Resolves the sharpest genuine cover for a book.
 * status: 'loading' | 'ready' ({url,w,h}) | 'none'. Nothing is requested until `enabled` (near the viewport).
 */
export function useCover(book, enabled = true) {
  const urls = coverUrls(book);
  const sig = coverSig(urls);
  const [state, setState] = useState(() => {
    if (!urls.length) return NONE;
    const known = getKnownCover(book.id, sig);
    return known ? { status: 'ready', ...known } : LOADING;
  });
  const [attempt, setAttempt] = useState(0);
  const retried = useRef(false);

  useEffect(() => {
    retried.current = false;
  }, [book.id, sig]);

  useEffect(() => {
    if (!urls.length) { setState(NONE); return undefined; }
    const known = getKnownCover(book.id, sig);
    if (known) { setState({ status: 'ready', ...known }); return undefined; }
    setState(LOADING);
    if (!enabled) return undefined;
    let cancelled = false;
    findBestCover(urls, {
      isCancelled: () => cancelled,
      onFound: (r) => { if (!cancelled) setState({ status: 'ready', ...r }); },
    }).then((best) => {
      if (cancelled) return;
      if (best) rememberCover(book.id, sig, best);
      else setState(NONE);
    });
    return () => { cancelled = true; };
  }, [book.id, sig, enabled, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The <img> itself failed (cache evicted, URL died): forget it and look once more, then fall back. */
  const onError = useCallback(() => {
    forgetCover(book.id, state.url);
    if (!retried.current) { retried.current = true; setAttempt((n) => n + 1); } else setState(NONE);
  }, [book.id, state.url]);

  return { ...state, onError };
}
