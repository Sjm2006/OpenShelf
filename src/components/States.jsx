import { WifiOff, SearchX, AlertTriangle } from 'lucide-react';
import { describeError } from '../api/http.js';
import { useOnline } from '../hooks/useOnline.js';

export function Skeletons({ n = 8 }) {
  return (
    <div className="book-grid" aria-busy="true" aria-label="Loading books">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="skeleton cover-skel-card" />
          <div className="skeleton" style={{ height: 16, width: '85%', borderRadius: 6 }} />
          <div className="skeleton" style={{ height: 12, width: '55%', borderRadius: 6 }} />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state flex flex-col items-center gap-3 px-6 py-14 text-center">
      <SearchX size={26} strokeWidth={1.2} />
      <h3 className="h-serif m-0 t-card">{title}</h3>
      {children && <p className="m-0 max-w-[46ch] text-[15.5px] leading-[1.55] text-muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ errors = [], onRetry }) {
  if (!errors.length) return null;
  const names = { ol: 'Open Library', gb: 'Google Books', pg: 'Project Gutenberg' };
  return (
    <div role="status" className="note note-error flex flex-col gap-2">
      <div className="flex items-start gap-2"><AlertTriangle size={16} className="mt-[2px] shrink-0 text-vermilion" />
        <div>
          {errors.map((e) => (
            <p key={e.source} className="m-0"><strong className="font-semibold">{names[e.source] || e.source}:</strong> {describeError(e.error)}</p>
          ))}
          <p className="m-0 mt-1 text-muted">Results from the other catalogues are still shown.</p>
        </div>
      </div>
      {onRetry && <button type="button" className="btn btn-sm self-start" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-[13px] text-paper" style={{ position: 'relative', zIndex: 31 }}>
      <WifiOff size={14} /> You are offline. Saved books and anything already loaded still work.
    </div>
  );
}
