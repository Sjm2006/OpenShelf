import { useEffect, useState } from 'react';
import { enrichBook, getBook, getKnownBook } from '../api/catalogue.js';
import { isAbort } from '../api/http.js';

/**
 * Load one book: show anything already known instantly, fetch the catalogue record,
 * then enrich it (description, year, free edition) in the background.
 */
export function useBook(source, key) {
  const id = `${source}:${key}`;
  const [state, setState] = useState(() => ({ book: getKnownBook(id), loading: !getKnownBook(id), enriching: true, error: null }));

  useEffect(() => {
    const ctrl = new AbortController();
    const known = getKnownBook(id);
    setState({ book: known, loading: !known, enriching: true, error: null });
    (async () => {
      try {
        const base = await getBook(source, key, { signal: ctrl.signal });
        if (ctrl.signal.aborted) return;
        if (!base) { setState({ book: null, loading: false, enriching: false, error: new Error('not-found') }); return; }
        setState({ book: base, loading: false, enriching: true, error: null });
        const rich = await enrichBook(base, { signal: ctrl.signal });
        if (!ctrl.signal.aborted) setState({ book: rich, loading: false, enriching: false, error: null });
      } catch (e) {
        if (ctrl.signal.aborted || isAbort(e)) return;
        setState((s) => ({ book: s.book, loading: false, enriching: false, error: s.book ? null : e }));
      }
    })();
    return () => ctrl.abort();
  }, [id, source, key]);

  return state;
}
