import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../config/categories.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { palette } from '../utils/spine.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';

export default function Categories() {
  usePageTitle('Categories');
  const lib = useLibrary();
  const mine = useMemo(() => {
    const counts = {};
    [...lib.saved, ...lib.favourites, ...lib.history, ...lib.recent].forEach((e) => {
      const c = CATEGORIES.find((x) => x.label.toLowerCase() === (e.book.category || '').toLowerCase());
      if (c) counts[c.id] = (counts[c.id] || 0) + 1;
    });
    return new Set(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id));
  }, [lib.saved, lib.favourites, lib.history, lib.recent]);

  return (
    <div className="page">
      <PageHeader kicker={`${CATEGORIES.length} subjects`} title="Browse by subject">
        <p className="lede m-0 max-w-[52ch]">Pull a book off the shelf. Each subject searches Open Library, Google Books and Project Gutenberg together.</p>
      </PageHeader>
      <ul className="cat-grid m-0 mt-12 grid list-none gap-7 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => {
          const col = palette({ id: c.id });
          return (
            <li key={c.id}>
              <Link to={`/explore?category=${c.id}`} className="cat-card" style={{ '--bg': col.bg, '--fg': col.fg }}>
                <div className="cat-top">{mine.has(c.id) && <span className="cat-flag">Recommended for you</span>}</div>
                <div>
                  <h2>{c.label}</h2>
                  <p>{c.blurb}</p>
                  <span className="go lbl">Browse <ArrowRight size={14} /></span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
