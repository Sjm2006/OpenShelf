import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { getPopularFree, getRecentlyAdded, getRecommendations, loadShelfBooks } from '../api/catalogue.js';
import { CATEGORIES } from '../config/categories.js';
import { useAsync } from '../hooks/useAsync.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';
import Section from '../components/Section.jsx';
import BookGrid from '../components/BookGrid.jsx';
import { EmptyState, ErrorNote, Skeletons } from '../components/States.jsx';

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

function Loadable({ state, n = 6, children, empty }) {
  if (state.loading) return <Skeletons n={n} />;
  if (state.error) return <ErrorNote errors={[{ source: 'ol', error: state.error }]} onRetry={state.reload} />;
  if (!state.data?.length) return empty || null;
  return children(state.data);
}

export default function Home() {
  usePageTitle('My dashboard');
  const { user } = useAuth();
  const lib = useLibrary();
  const nav = useNavigate();
  const [q, setQ] = useState('');

  const featured = useAsync(async () => (await loadShelfBooks()).books.slice(0, 12), []);
  const popular = useAsync(async () => (await getPopularFree()).books.slice(0, 12), []);
  const recent = useAsync(async () => (await getRecentlyAdded()).books.slice(0, 12), []);

  // Recommend from what this reader saved, opened or viewed; otherwise from sensible defaults.
  const interests = useMemo(() => {
    const counts = {};
    [...lib.saved.map((s) => s.book), ...lib.favourites.map((s) => s.book), ...lib.history.map((h) => h.book), ...lib.recent.map((r) => r.book)].forEach((b) => {
      if (b.category) counts[b.category] = (counts[b.category] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
  }, [lib.saved, lib.favourites, lib.history, lib.recent]);
  const recs = useAsync(async (signal) => (await getRecommendations(interests, { signal })).books, [interests.join('|')]);

  const progressById = useMemo(() => Object.fromEntries(lib.continueReading.map((p) => [p.book.id, p])), [lib.continueReading]);
  const resume = lib.continueReading.slice(0, 6);

  const onSearch = (e) => {
    e.preventDefault();
    nav(q.trim() ? `/explore?q=${encodeURIComponent(q.trim())}` : '/explore');
  };

  return (
    <div className="page">
      <PageHeader kicker="Reader dashboard" title={`${greet()}, ${user.name.split(' ')[0]}`} />
      <form onSubmit={onSearch} role="search" className="mt-8 flex max-w-[680px] flex-col gap-3 sm:flex-row">
        <label htmlFor="quick" className="sr-only">Search books</label>
        <div className="field-wrap flex-1"><Search size={17} className="fi" /><input id="quick" className="field has-icon" placeholder="Search by title or author" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button type="submit" className="btn btn-primary btn-lg">Search</button>
      </form>
      <div className="mt-10 grid grid-cols-2 gap-5 md:grid-cols-4">
        <Link to="/library" className="stat"><span className="lbl muted">Saved</span><b>{lib.saved.length}</b></Link>
        <Link to="/library" className="stat"><span className="lbl muted">Favourites</span><b>{lib.favourites.length}</b></Link>
        <Link to="/library" className="stat"><span className="lbl muted">In progress</span><b>{lib.continueReading.length}</b></Link>
        <Link to="/history" className="stat"><span className="lbl muted">Books opened</span><b>{new Set(lib.history.map((h) => h.book.id)).size}</b></Link>
      </div>

      <Section title="Continue reading" kicker="Pick up your place" to="/library" toLabel="My library">
        {resume.length ? (
          <BookGrid books={resume.map((p) => p.book)} progressById={progressById} />
        ) : (
          <EmptyState title="Nothing in progress" action={<Link to="/explore?free=1" className="btn">Find a free book</Link>}>
            When you open a book in the reader, your place is saved here automatically.
          </EmptyState>
        )}
      </Section>

      <Section title="Saved books" kicker="Your library" to="/library">
        {lib.saved.length ? (
          <BookGrid books={lib.saved.slice(0, 6).map((s) => s.book)} />
        ) : (
          <EmptyState title="Your library is empty">Use the bookmark button on any book to keep it here.</EmptyState>
        )}
      </Section>

      <Section title="Featured books" kicker="From the shelf" to="/">
        <Loadable state={featured} n={6}>{(b) => <BookGrid books={b} />}</Loadable>
      </Section>

      <Section title="Recommended discoveries" kicker={interests.length ? `Because you like ${interests.join(', ')}` : 'A place to start'}>
        <Loadable state={recs} n={6} empty={<EmptyState title="No recommendations right now">Try searching to discover more.</EmptyState>}>{(b) => <BookGrid books={b} />}</Loadable>
      </Section>

      <Section title="Recently explored" kicker="Books you looked at">
        {lib.recent.length ? (
          <BookGrid books={lib.recent.slice(0, 6).map((r) => r.book)} />
        ) : (
          <EmptyState title="No books viewed yet">Open any book&rsquo;s page and it will appear here.</EmptyState>
        )}
      </Section>

      <Section title="Popular categories" kicker="Browse by subject" to="/categories">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link key={c.id} to={`/explore?category=${c.id}`} className="chip">{c.label}</Link>
          ))}
        </div>
      </Section>

      <Section title="Popular free reads" kicker="Project Gutenberg" to="/explore">
        <Loadable state={popular} n={6}>{(b) => <BookGrid books={b} />}</Loadable>
      </Section>

      <Section title="Recently added" kicker="New to Project Gutenberg" to="/explore">
        <Loadable state={recent} n={6}>{(b) => <BookGrid books={b} />}</Loadable>
      </Section>
    </div>
  );
}
