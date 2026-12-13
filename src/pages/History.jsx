import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.jsx';
import { authorLine, bookPath, readPath } from '../api/normalize.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';
import BookCover from '../components/BookCover.jsx';
import { EmptyState } from '../components/States.jsx';

export default function History() {
  usePageTitle('Reading history');
  const lib = useLibrary();
  const fmt = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="page">
      <PageHeader kicker="Recently read" title="Reading history" />
      <div className="mt-8 flex gap-2">{lib.history.length > 0 && <button type="button" className="btn" onClick={() => window.confirm('Clear all reading history?') && lib.clearHistory()}>Clear history</button>}</div>
      <div className="mt-8">
        {lib.history.length ? (
          <ul className="m-0 list-none divide-y divide-ink/15 border-y border-ink/15 p-0">
            {lib.history.map((h) => {
              const p = lib.getProgress(h.book.id);
              return (
                <li key={h.openedAt} className="flex items-center gap-4 py-4">
                  <div className="w-14 shrink-0"><BookCover book={h.book} /></div>
                  <div className="min-w-0 flex-1">
                    <Link to={bookPath(h.book)} className="block truncate font-serif text-[20px] no-underline">{h.book.title}</Link>
                    <p className="m-0 truncate text-[13px] text-muted">{authorLine(h.book)}</p>
                    <p className="lbl m-0 mt-1 muted">{fmt(h.openedAt)}{p?.percent != null ? ` · ${p.percent}% read` : ''}</p>
                  </div>
                  <Link to={readPath(h.book)} className="btn hide-sm">Read again</Link>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => lib.removeHistory(h.openedAt)} aria-label={`Remove ${h.book.title} from history`}>Remove</button>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState title="No reading history" action={<Link to="/explore?free=1" className="btn">Find a free book</Link>}>Books you open in the reader are listed here.</EmptyState>}
      </div>
    </div>
  );
}
