import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.jsx';
import { bookPath, readPath } from '../api/normalize.js';

/** Personal reading dashboard: shortcuts to the reader's own activity, plus what they are reading now. */
export default function ReadingSpace() {
  const lib = useLibrary();
  const opened = new Set(lib.history.map((h) => h.book.id)).size;
  const tiles = [
    ['My Library', lib.saved.length, '/library?tab=saved'],
    ['Favourite Books', lib.favourites.length, '/library?tab=favourites'],
    ['Currently Reading', lib.continueReading.length, '/library?tab=reading'],
    ['Bookmarks', lib.allBookmarks.length, '/library?tab=bookmarks'],
    ['Reading History', opened, '/history'],
  ];
  const now = lib.continueReading.slice(0, 3);
  return (
    <section className="panel rs" aria-labelledby="rs-title">
      <div className="rs-head">
        <h2 id="rs-title" className="panel-title">Your Reading Space</h2>
        <p className="m-0 text-[14px] text-muted">Everything you are reading, saved and revisiting.</p>
      </div>
      <div className="rs-grid">
        {tiles.map(([label, n, to]) => (
          <Link key={label} to={to} className="rs-tile"><b>{n}</b><span>{label}</span></Link>
        ))}
        <Link to="/explore" className="rs-tile"><b aria-hidden="true">+</b><span>Find a book</span></Link>
      </div>
      <div className="rs-now">
        <h3>Reading progress</h3>
        {now.length ? now.map((p) => (
          <div key={p.book.id} className="rs-row">
            <div className="rs-title"><Link to={bookPath(p.book)}>{p.book.title}</Link></div>
            {p.percent != null && (
              <div className="rs-bar" role="progressbar" aria-label={`${p.book.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.percent}><i style={{ width: `${p.percent}%` }} /></div>
            )}
            <span className="lbl muted">{p.percent != null ? `${p.percent}%` : `Page ${p.page}`}</span>
            <Link to={readPath(p.book)} className="btn btn-tonal btn-sm">Continue</Link>
          </div>
        )) : <p className="m-0 text-[14px] text-muted">Nothing in progress yet. Open a free book and your place is saved for you.</p>}
      </div>
    </section>
  );
}
