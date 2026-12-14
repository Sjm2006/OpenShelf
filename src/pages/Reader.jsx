import ThemeToggle from '../components/ThemeToggle.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, ExternalLink, Maximize2, Minimize2, Minus, Plus, X } from 'lucide-react';
import { useBook } from '../hooks/useBook.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { authorLine, bookPath } from '../api/normalize.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import AvailabilityBadge from '../components/AvailabilityBadge.jsx';

const CHUNK = 2600; // characters per "page" in the plain-text reader

function Toolbar({ children }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function PdfView({ url, book, lib, startPage, zoom, setZoom, onFail, onMeta, pageState }) {
  const canvasRef = useRef(null);
  const docRef = useRef(null);
  const [page, setPage] = pageState;
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const taskRef = useRef(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const doc = await pdfjs.getDocument({ url, withCredentials: false }).promise;
        if (dead) return;
        docRef.current = doc;
        setTotal(doc.numPages);
        onMeta(doc.numPages);
        setPage(Math.min(Math.max(1, startPage || 1), doc.numPages));
        setLoading(false);
      } catch (e) {
        if (!dead) onFail(e);
      }
    })();
    return () => { dead = true; docRef.current?.destroy?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  useEffect(() => {
    const doc = docRef.current;
    if (!doc || loading) return undefined;
    let dead = false;
    (async () => {
      try {
        const pg = await doc.getPage(page);
        if (dead) return;
        const dpr = window.devicePixelRatio || 1;
        const base = pg.getViewport({ scale: 1 });
        const avail = Math.min(window.innerWidth - 32, 900);
        const scale = (avail / base.width) * (zoom / 100);
        const vp = pg.getViewport({ scale: scale * dpr });
        const c = canvasRef.current;
        c.width = vp.width; c.height = vp.height;
        c.style.width = `${vp.width / dpr}px`; c.style.height = `${vp.height / dpr}px`;
        taskRef.current?.cancel?.();
        taskRef.current = pg.render({ canvasContext: c.getContext('2d'), viewport: vp });
        await taskRef.current.promise;
        lib.saveProgress(book, { page, total: doc.numPages, mode: 'pdf' });
      } catch (e) {
        if (e?.name !== 'RenderingCancelledException' && !dead) onFail(e);
      }
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, zoom, loading]);

  return (
    <div className="reader-stage" tabIndex={0} aria-label={`Page ${page} of ${total}`}>
      {loading ? <p className="lbl muted" role="status">Loading PDF…</p> : <div className="pdf-canvas-wrap h-fit"><canvas ref={canvasRef} /></div>}
    </div>
  );
}

function TextView({ zoom, url, book, lib, startPage, onFail, pageState, onMeta }) {
  const [page, setPage] = pageState;
  const [pages, setPages] = useState(null);
  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let text = (await res.text()).replace(/\r/g, '');
        const s = text.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i);
        if (s >= 0) text = text.slice(text.indexOf('\n', s) + 1);
        const e = text.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
        if (e >= 0) text = text.slice(0, e);
        const paras = text.trim().split(/\n{2,}/);
        const out = []; let cur = '';
        paras.forEach((p) => {
          if (cur.length + p.length > CHUNK && cur) { out.push(cur); cur = ''; }
          cur += `${cur ? '\n\n' : ''}${p.replace(/\n/g, ' ')}`;
        });
        if (cur) out.push(cur);
        if (!out.length) throw new Error('empty');
        setPages(out); onMeta(out.length);
        setPage(Math.min(Math.max(1, startPage || 1), out.length));
      } catch (e) { if (!ctrl.signal.aborted) onFail(e); }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  useEffect(() => { if (pages) lib.saveProgress(book, { page, total: pages.length, mode: 'text' }); }, [page, pages]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="reader-stage" tabIndex={0}>
      {!pages ? <p className="lbl muted" role="status">Loading text…</p> : (
        <article className="prose-page h-fit w-full max-w-[680px] bg-sheet p-6 md:p-12" style={{ fontSize: `${(19 * zoom) / 100}px`, boxShadow: '0 24px 50px -28px rgba(20,16,10,.5)' }}>{pages[page - 1]}</article>
      )}
    </div>
  );
}

function FrameView({ opt, onFail }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 9000); return () => clearTimeout(t); }, [opt.url]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="m-0 border-b border-ink/15 bg-sheet px-4 py-2 text-[13px]" role="note">
        {opt.full ? 'Provider’s own reader, shown inside OpenShelf. Page tracking is not available here.' : 'This is a limited preview from the provider, not the complete book.'}
        {slow && <> If the page stays blank, the provider is blocking embedding: <a className="underline" href={opt.url} target="_blank" rel="noopener noreferrer">open it on {opt.provider}</a>.</>}
      </p>
      <iframe title={opt.label} src={opt.url} className="min-h-0 w-full flex-1 border-0 bg-white" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-forms" onError={onFail} />
    </div>
  );
}

export default function Reader() {
  const { source, key } = useParams();
  const { book, loading, error } = useBook(source, decodeURIComponent(key));
  const lib = useLibrary();
  usePageTitle(book ? `Reading ${book.title}` : 'Reader');

  const options = useMemo(() => (book?.readOptions || []).filter((o) => ['pdf', 'text', 'frame', 'gb-embed'].includes(o.kind)), [book]);
  const [optIdx, setOptIdx] = useState(0);
  const [failed, setFailed] = useState({});
  const [zoom, setZoom] = useState(() => lib.prefs.defaultZoom || 100);
  const pageState = useState(1);
  const [page, setPage] = pageState;
  const [total, setTotal] = useState(0);
  const [fs, setFs] = useState(false);
  const root = useRef(null);
  const logged = useRef('');

  const usable = options.filter((_, i) => !failed[options[i].url]);
  const opt = usable[Math.min(optIdx, usable.length - 1)] || null;
  const saved = book ? lib.getProgress(book.id) : null;
  const marks = book ? lib.getBookmarks(book.id) : [];
  const isMarked = marks.some((m) => m.page === page);
  const paged = opt && (opt.kind === 'pdf' || opt.kind === 'text');

  useEffect(() => {
    if (book && opt && logged.current !== book.id) { logged.current = book.id; lib.addHistory(book, opt.kind); }
  }, [book, opt]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTotal(0); }, [opt?.url]);

  const go = useCallback((n) => setPage((p) => Math.min(Math.max(1, typeof n === 'function' ? n(p) : n), total || 1)), [total, setPage]);
  useEffect(() => {
    const onKey = (e) => {
      if (!paged || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go((p) => p + 1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') go((p) => p - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paged, go]);
  useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  const toggleFs = () => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.().catch(() => {}));
  const fail = (url) => () => setFailed((f) => ({ ...f, [url]: true }));

  const shell = (inner) => <div className="reader-page" ref={root}>{inner}</div>;
  if (loading) return shell(<p className="lbl m-auto text-cobalt" role="status">Opening book…</p>);
  if (error || !book) return shell(<div className="m-auto text-center"><p className="font-serif text-[26px]">This book could not be loaded.</p><Link to="/explore" className="btn mt-4">Back to Explore</Link></div>);

  const original = book.links?.[0]?.url || book.sourceUrl;
  const noRead = !opt;
  return shell(
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/20 bg-paper px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link to={bookPath(book)} className="tool-btn" aria-label="Close reader and return to book"><X size={16} /></Link>
          <div className="min-w-0"><p className="m-0 truncate font-serif text-[18px] leading-tight">{book.title}</p><p className="lbl m-0 mt-1 muted truncate">{authorLine(book)}</p></div>
          <AvailabilityBadge availability={opt && !opt.full ? { level: 'preview', label: 'Preview only', note: 'Not the complete book' } : book.availability} className="hidden sm:inline-flex" />
        </div>
        <Toolbar>
          {usable.length > 1 && (
            <select className="field !h-8 !w-auto text-[13px]" aria-label="Reading format" value={Math.min(optIdx, usable.length - 1)} onChange={(e) => { setOptIdx(Number(e.target.value)); setPage(1); }}>
              {usable.map((o, i) => <option key={o.url} value={i}>{o.label}</option>)}
            </select>
          )}
          {opt?.kind === 'pdf' && (
            <>
              <button type="button" className="tool-btn" onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="Zoom out"><Minus size={14} /></button>
              <span className="lbl w-10 text-center" aria-live="polite">{zoom}%</span>
              <button type="button" className="tool-btn" onClick={() => setZoom((z) => Math.min(300, z + 25))} aria-label="Zoom in"><Plus size={14} /></button>
            </>
          )}
          {paged && total > 0 && (
            <button type="button" className="tool-btn" aria-pressed={isMarked} aria-label={isMarked ? `Remove bookmark on page ${page}` : `Bookmark page ${page}`} onClick={() => lib.toggleBookmark(book, page)}>{isMarked ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}</button>
          )}
          <button type="button" className="tool-btn" onClick={toggleFs} aria-label={fs ? 'Exit full screen' : 'Full screen'}>{fs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
          <ThemeToggle />
          <a className="btn btn-sm" href={original} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} /> Original source</a>
        </Toolbar>
      </header>

      {noRead ? (
        <div className="reader-stage items-center">
          <div className="panel max-w-[520px] p-8 text-center">
            <h1 className="h-serif m-0 t-section">Can’t be read here.</h1>
            <p className="mt-4 text-[15px] leading-[1.55]">
              {options.length ? 'The free readers for this book could not be loaded (the provider may block in-browser access).' : `${book.availability?.note || 'No free online edition was found for this book.'}`} OpenShelf never shows a preview as if it were the whole book, so please use the provider’s own page.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {(book.links || []).map((l) => <a key={l.url} className="btn btn-tonal" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
              <Link to={bookPath(book)} className="btn">Back to book</Link>
            </div>
          </div>
        </div>
      ) : opt.kind === 'pdf' ? (
        <PdfView key={opt.url} url={opt.url} book={book} lib={lib} startPage={saved?.mode === 'pdf' ? saved.page : 1} zoom={zoom} setZoom={setZoom} onFail={fail(opt.url)} onMeta={setTotal} pageState={pageState} />
      ) : opt.kind === 'text' ? (
        <TextView zoom={zoom} key={opt.url} url={opt.url} book={book} lib={lib} startPage={saved?.mode === 'text' ? saved.page : 1} onFail={fail(opt.url)} onMeta={setTotal} pageState={pageState} />
      ) : (
        <FrameView key={opt.url} opt={opt} onFail={fail(opt.url)} />
      )}

      {paged && total > 0 && (
        <footer className="flex flex-wrap items-center justify-center gap-3 border-t border-ink/20 bg-paper px-4 py-3">
          <button type="button" className="tool-btn" onClick={() => go((p) => p - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft size={16} /></button>
          <label className="lbl flex items-center gap-2">Page
            <input type="number" min={1} max={total} value={page} onChange={(e) => go(Number(e.target.value) || 1)} className="field !h-8 !w-16 !px-2 text-center" aria-label="Page number" />
            of {total}
          </label>
          <button type="button" className="tool-btn" onClick={() => go((p) => p + 1)} disabled={page >= total} aria-label="Next page"><ChevronRight size={16} /></button>
          <div className="mx-2 h-[3px] w-40 bg-ink/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((page / total) * 100)} aria-label="Reading progress"><div className="h-full bg-cobalt" style={{ width: `${(page / total) * 100}%` }} /></div>
          <span className="lbl muted">{Math.round((page / total) * 100)}%</span>
          {marks.length > 0 && (
            <select className="field !h-8 !w-auto text-[13px]" aria-label="Jump to bookmark" value="" onChange={(e) => e.target.value && go(Number(e.target.value))}>
              <option value="">Bookmarks ({marks.length})</option>
              {marks.map((m) => <option key={m.page} value={m.page}>Page {m.page}</option>)}
            </select>
          )}
        </footer>
      )}
    </>,
  );
}
