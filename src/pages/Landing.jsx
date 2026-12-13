import { Link } from 'react-router-dom';
import ShelfHero from '../components/ShelfHero.jsx';
import TopBar from '../components/TopBar.jsx';
import { loadShelfBooks } from '../api/catalogue.js';
import { useAsync } from '../hooks/useAsync.js';
import { useOnline } from '../hooks/useOnline.js';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function Landing() {
  usePageTitle('');
  const online = useOnline();
  const { data, loading, reload } = useAsync(() => loadShelfBooks(), []);
  const books = data?.books || [];

  const foot = (
    <footer className="foot">
      <span>© OpenShelf. A free digital library.</span>
      <span className="hide-sm muted" aria-hidden="true">Drag, scroll or use the arrow keys</span>
      <span style={{ display: 'flex', gap: 10 }}>
        <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>
        <a href="https://books.google.com" target="_blank" rel="noopener noreferrer">Google Books</a>
        <a href="https://www.gutenberg.org" target="_blank" rel="noopener noreferrer">Gutenberg</a>
        <Link to="/about">About</Link>
      </span>
    </footer>
  );

  const notice = data?.usedFallback ? (
    <p className="notice-pill note" role="status">
      {online ? 'The live catalogues could not be reached.' : 'You are offline.'} Showing a bundled sample of public-domain books.
      <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={reload}>Retry</button>
    </p>
  ) : null;

  if (loading || !books.length) {
    return (
      <>
        <TopBar />
        <div style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center' }} role="status" aria-live="polite">
          <p className="kicker m-0">{loading ? 'Stocking the shelf…' : 'No books could be loaded.'}</p>
        </div>
        {!loading && (
          <div style={{ position: 'fixed', left: 0, right: 0, top: '56%', display: 'flex', justifyContent: 'center' }}>
            <button type="button" className="btn" onClick={reload}>Try again</button>
          </div>
        )}
        {foot}
      </>
    );
  }

  return (
    <ShelfHero
      books={books}
      notice={notice}
      chrome={<><TopBar />{foot}</>}
      key={books.length + books[0].id}
    />
  );
}
