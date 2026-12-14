import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { searchCatalogue, SOURCES, getPopularFree, getRecentlyAdded, loadShelfBooks } from '../api/catalogue.js';
import { dedupeKey } from '../api/normalize.js';
import { CATEGORIES, categoryById } from '../config/categories.js';
import { isAbort } from '../api/http.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useAsync } from '../hooks/useAsync.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';
import Section from '../components/Section.jsx';
import BookGrid from '../components/BookGrid.jsx';
import { EmptyState, ErrorNote, Skeletons } from '../components/States.jsx';

const MODES = [['all', 'Title or author'], ['title', 'Title'], ['author', 'Author']];

function Discovery() {
  const featured = useAsync(async () => (await loadShelfBooks()).books, []);
  const popular = useAsync(async () => (await getPopularFree()).books.slice(0, 12), []);
  const recent = useAsync(async () => (await getRecentlyAdded()).books.slice(0, 12), []);
  const block = (s, n) => (s.loading ? <Skeletons n={n} /> : s.error ? <ErrorNote errors={[{ source: 'pg', error: s.error }]} onRetry={s.reload} /> : <BookGrid books={s.data || []} />);
  return (
    <>
      <Section title="Featured books" kicker="Hand-picked across nine subjects">{block(featured, 6)}</Section>
      <Section title="Popular discoveries" kicker="Most downloaded free books">{block(popular, 6)}</Section>
      <Section title="Recently added" kicker="Newest free books">{block(recent, 6)}</Section>
    </>
  );
}

export default function Explore() {
  usePageTitle('Explore books');
  const [params, setParams] = useSearchParams();
  const { prefs } = useLibrary();
  const q = params.get('q') || '';
  const mode = params.get('mode') || 'all';
  const category = params.get('category') || '';
  const source = params.get('source') || 'all';
  const freeOnly = params.has('free') ? params.get('free') === '1' : prefs.freeOnly;

  const avail = params.get('avail') || (freeOnly ? 'full' : 'all');
  const year = params.get('year') || '';
  const lang = params.get('lang') || 'en';
  const setAvail = (v) => patch({ avail: v, free: v === 'full' ? '1' : '0' });
  const [input, setInput] = useState(q);
  const debounced = useDebounce(input, 450);
  useEffect(() => { setInput(q); }, [q]);

  const patch = useCallback((changes) => {
    setParams((p) => {
      const n = new URLSearchParams(p);
      Object.entries(changes).forEach(([k, v]) => (v === '' || v == null ? n.delete(k) : n.set(k, v)));
      return n;
    }, { replace: true });
  }, [setParams]);

  // Commit the debounced text to the URL (so searches are linkable and back-button friendly).
  useEffect(() => {
    if (debounced === input && debounced.trim() !== q.trim()) patch({ q: debounced.trim().slice(0, 120) });
  }, [debounced, input]); // eslint-disable-line react-hooks/exhaustive-deps

  const trimmed = q.trim();
  const tooShort = trimmed.length === 1;
  const active = !tooShort && (trimmed.length >= 2 || !!category) || avail !== 'all';

  const [st, setSt] = useState({ books: [], page: 1, hasMore: false, loading: false, more: false, errors: [], fallback: false, done: false });
  const reqId = useRef(0);

  const run = useCallback(async (page, append) => {
    const id = ++reqId.current;
    setSt((s) => ({ ...s, loading: !append, more: append, errors: append ? s.errors : [] }));
    const ctrl = new AbortController();
    try {
      const r = await searchCatalogue({ q: trimmed, mode, category, source, freeOnly: avail === 'full', avail, year, lang, page, signal: ctrl.signal });
      if (id !== reqId.current) return;
      setSt((s) => {
        let books = r.books;
        if (append) {
          const seen = new Set(s.books.map(dedupeKey));
          books = [...s.books, ...r.books.filter((b) => !seen.has(dedupeKey(b)))];
        }
        return { books, page, hasMore: r.hasMore, loading: false, more: false, errors: r.errors, fallback: r.usedFallback, done: true };
      });
    } catch (e) {
      if (id !== reqId.current || isAbort(e)) return;
      setSt((s) => ({ ...s, loading: false, more: false, errors: [{ source: 'ol', error: e }], done: true }));
    }
  }, [trimmed, mode, category, source, avail, year, lang]);

  useEffect(() => {
    if (!active) { reqId.current += 1; setSt((s) => ({ ...s, books: [], done: false, loading: false })); return; }
    run(1, false);
  }, [active, run]);

  const cat = categoryById(category);
  const heading = useMemo(() => (cat ? cat.label : trimmed ? `Results for “${trimmed}”` : 'Explore books'), [cat, trimmed]);
  const clear = () => { setInput(''); setParams({}, { replace: true }); };

  return (
    <div className="page">
      <PageHeader kicker="Open Library, Google Books and Project Gutenberg" title={heading}>
        {cat && <p className="lede m-0 max-w-[52ch]">{cat.blurb}</p>}
      </PageHeader>

      <form role="search" onSubmit={(e) => { e.preventDefault(); patch({ q: input.trim().slice(0, 120) }); }} className="mt-8 grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
        <div className="field-wrap md:col-span-1">
          <label htmlFor="q" className="sr-only">Search books</label>
          <Search size={17} className="fi" />
          <input id="q" className="field has-icon has-clear" placeholder="Search by title or author" value={input} onChange={(e) => setInput(e.target.value)} maxLength={120} autoComplete="off" aria-describedby={tooShort ? 'q-hint' : undefined} />
          {input && <button type="button" onClick={() => { setInput(''); patch({ q: '' }); }} className="icon-btn clear-btn" aria-label="Clear search"><X size={16} /></button>}
        </div>
        <label className="sr-only" htmlFor="mode">Search in</label>
        <select id="mode" className="field md:w-[170px]" value={mode} onChange={(e) => patch({ mode: e.target.value === 'all' ? '' : e.target.value })}>
          {MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="sr-only" htmlFor="cat">Category</label>
        <select id="cat" className="field md:w-[200px]" value={category} onChange={(e) => patch({ category: e.target.value })}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="src">Catalogue</label>
        <select id="src" className="field md:w-[180px]" value={source} onChange={(e) => patch({ source: e.target.value === 'all' ? '' : e.target.value })}>
          <option value="all">All catalogues</option>
          {SOURCES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="button" className={`btn btn-sm ${avail === 'full' ? 'btn-primary' : ''}`} aria-pressed={avail === 'full'} onClick={() => setAvail(avail === 'full' ? 'all' : 'full')}>Full books available free</button>
        <select aria-label="Availability" className="field !w-auto" value={avail} onChange={(e) => setAvail(e.target.value)}>
          {[['all', 'Any availability'], ['full', 'Free to read'], ['preview', 'Preview'], ['borrow', 'Borrow'], ['none', 'Unavailable']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="Language" className="field !w-auto" value={lang} onChange={(e) => patch({ lang: e.target.value })}>
          {[['en', 'English'], ['hi', 'Hindi'], ['bn', 'Bengali'], ['fr', 'French'], ['de', 'German'], ['es', 'Spanish']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input type="number" aria-label="Published in or after year" placeholder="From year" className="field !w-[130px]" value={year} onChange={(e) => patch({ year: e.target.value })} />
        {(trimmed || category || source !== 'all') && <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>Clear all filters</button>}
      </div>
      {tooShort && <p id="q-hint" className="err" role="status">Type at least 2 characters to search.</p>}

      <div className="mt-10" aria-live="polite">
        {!active ? (
          <Discovery />
        ) : (
          <>
            <ErrorNote errors={st.errors} onRetry={() => run(1, false)} />
            {st.fallback && (
              <p className="note m-0 mb-5" role="status">
                None of the live catalogues responded, so this is the small bundled sample of public-domain books matching your search.
              </p>
            )}
            {st.loading ? (
              <Skeletons n={10} />
            ) : st.books.length ? (
              <>
                <p className="m-0 mb-6 mt-6 text-[14px] text-muted">{st.books.length} result{st.books.length === 1 ? '' : 's'} shown</p>
                <BookGrid books={st.books} />
                {st.hasMore && (
                  <div className="mt-10 flex justify-center">
                    <button type="button" className="btn btn-lg" onClick={() => run(st.page + 1, true)} disabled={st.more} data-loading={st.more || undefined}>{st.more ? 'Loading…' : 'Load more books'}</button>
                  </div>
                )}
              </>
            ) : st.done && !st.errors.length ? (
              <EmptyState title="No books found" action={<button type="button" className="btn" onClick={clear}>Clear filters</button>}>
                Nothing matched {trimmed ? `“${trimmed}”` : 'these filters'}. Check the spelling, try the author&rsquo;s surname, or search all catalogues{freeOnly ? ' and untick “Free full text only”' : ''}.
              </EmptyState>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
