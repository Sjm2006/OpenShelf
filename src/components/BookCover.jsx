import { useEffect, useRef, useState } from 'react';
import { palette, shortTitle } from '../utils/spine.js';
import { authorLine } from '../api/normalize.js';
import { useCover } from '../hooks/useCover.js';

/** Typeset stand-in for books whose catalogues have no usable cover. Clearly labelled, never a fake cover. */
function CoverFallback({ book }) {
  const c = palette(book);
  return (
    <div className="cover-fallback" style={{ '--bg': c.bg, '--fg': c.fg }} role="img" aria-label={`No cover available for ${book.title}`}>
      <span className="cf-author">{authorLine(book, 1)}</span>
      <span className="cf-title">{shortTitle(book.title, 70)}</span>
      <span className="cf-note">Cover unavailable</span>
    </div>
  );
}

/**
 * A book's real catalogue cover, shown at its true aspect ratio (never cropped, stretched or enlarged).
 * Candidates are only fetched once the cover is near the viewport (or `eager`), the sharpest genuine one wins,
 * and a typeset fallback appears if nothing usable exists. No broken-image icons.
 */
export default function BookCover({ book, eager = false, className = '' }) {
  const frame = useRef(null);
  const [near, setNear] = useState(eager);

  useEffect(() => {
    if (eager || near) return undefined;
    const el = frame.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [eager, near]);

  const cover = useCover(book, eager || near);

  return (
    <div className={`cover ${className}`}>
      <div className="cover-frame" ref={frame} data-state={cover.status} aria-busy={cover.status === 'loading'}>
        {cover.status === 'ready' && (
          <span className="cover-book" style={{ '--r': (cover.w / cover.h).toFixed(4) }}>
            <img
              src={cover.url}
              width={cover.w}
              height={cover.h}
              alt={`Cover of ${book.title}`}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={cover.onError}
            />
          </span>
        )}
        {cover.status === 'loading' && <span className="cover-skeleton skeleton" aria-hidden="true" />}
        {cover.status === 'none' && <CoverFallback book={book} />}
      </div>
    </div>
  );
}
