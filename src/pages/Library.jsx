import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.jsx';
import { bookPath, readPath } from '../api/normalize.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';
import BookGrid from '../components/BookGrid.jsx';
import { EmptyState } from '../components/States.jsx';

export default function Library() {
  usePageTitle('My library');
  const lib = useLibrary();
  const [params] = useSearchParams();
  const initial = params.get('tab');
  const [tab, setTab] = useState(['saved', 'favourites', 'reading', 'bookmarks'].includes(initial) ? initial : 'saved');
  const progressById = Object.fromEntries(lib.continueReading.map((p) => [p.book.id, p]));
  const tabs = [['saved', 'Saved', lib.saved.length], ['favourites', 'Favourites', lib.favourites.length], ['reading', 'Continue reading', lib.continueReading.length], ['bookmarks', 'Bookmarks', lib.allBookmarks.length]];
  const list = tab === 'saved' ? lib.saved : lib.favourites;
  const toggle = tab === 'saved' ? lib.toggleSaved : lib.toggleFavourite;
  return (
    <div className="page">
      <PageHeader kicker="Your personal shelf" title="My library" />
      <div className="seg mt-8" role="tablist" aria-label="Library sections">
        {tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label} ({n})</button>)}
      </div>
      <div className="mt-10">
        {(tab === 'saved' || tab === 'favourites') && (list.length ? (
          <BookGrid books={list.map((e) => e.book)} progressById={progressById} footer={(b) => <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => toggle(b)}>Remove from {tab === 'saved' ? 'my library' : 'favourites'}</button>} />
        ) : <EmptyState title={tab === 'saved' ? 'No saved books yet' : 'No favourites yet'} action={<Link to="/explore" className="btn">Explore books</Link>}>Use the bookmark or heart on any book to keep it here.</EmptyState>)}
        {tab === 'reading' && (lib.continueReading.length ? (
          <BookGrid books={lib.continueReading.map((p) => p.book)} progressById={progressById} footer={(b) => (
            <div className="flex gap-3"><Link to={readPath(b)} className="btn btn-tonal">Continue</Link><button type="button" className="btn btn-ghost btn-sm" onClick={() => lib.clearProgress(b.id)}>Clear progress</button></div>
          )} />
        ) : <EmptyState title="Nothing in progress">Open a free book in the reader and your place is saved automatically.</EmptyState>)}
        {tab === 'bookmarks' && (lib.allBookmarks.length ? (
          <ul className="m-0 list-none divide-y divide-ink/15 border-y border-ink/15 p-0">
            {lib.allBookmarks.map((m) => (
              <li key={`${m.bookId}-${m.page}`} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div><Link to={bookPath(m.book)} className="font-serif text-[20px] no-underline">{m.book.title}</Link><p className="lbl m-0 mt-1 muted">Page {m.page} · {new Date(m.createdAt).toLocaleDateString()}</p></div>
                <div className="flex gap-2"><Link to={readPath(m.book)} className="btn btn-tonal" onClick={() => lib.saveProgress(m.book, { page: m.page, total: lib.getProgress(m.bookId)?.total, mode: lib.getProgress(m.bookId)?.mode || 'pdf' })}>Go to page</Link><button type="button" className="btn" onClick={() => lib.toggleBookmark(m.book, m.page)}>Remove</button></div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No bookmarks">Use the bookmark button in the reader to mark a page.</EmptyState>)}
      </div>
    </div>
  );
}
