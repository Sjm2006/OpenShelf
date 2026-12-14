import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Heart } from 'lucide-react';
import BookCover from './BookCover.jsx';
import ProviderLink from './ProviderLink.jsx';
import AvailabilityBadge from './AvailabilityBadge.jsx';
import { authorLine, bookPath, readPath, yearText } from '../api/normalize.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useRequireAuth } from '../hooks/useRequireAuth.js';

export default function BookCard({ book, progress }) {
  const lib = useLibrary();
  const need = useRequireAuth('Sign in to save books to your library.');
  const saved = lib.isSaved(book.id);
  const fav = lib.isFavourite(book.id);

  const level = book.availability?.level;
  const canOpen = Boolean(book.readOptions?.length);

  return (
    <article className="book-card">
      <Link to={bookPath(book)} className="book-card-cover" aria-label={`${book.title} by ${authorLine(book)}`}>
        <BookCover book={book} />
      </Link>
      <div className="book-card-body">
        <h3 className="book-title"><Link to={bookPath(book)}>{book.title}</Link></h3>
        <p className="book-author">{authorLine(book)}</p>
        <p className="book-meta">{[yearText(book), book.category].filter(Boolean).join(' / ')}</p>
        <div className="book-card-foot">
          <AvailabilityBadge availability={book.availability} />
          <span className="book-actions">
            <button type="button" className="icon-btn" aria-pressed={fav} aria-label={fav ? `Remove ${book.title} from favourites` : `Add ${book.title} to favourites`} onClick={need(() => lib.toggleFavourite(book))}>
              <Heart size={17} strokeWidth={1.6} fill={fav ? 'var(--vermilion)' : 'none'} color={fav ? 'var(--vermilion)' : 'currentColor'} />
            </button>
            <button type="button" className="icon-btn" aria-pressed={saved} aria-label={saved ? `Remove ${book.title} from my library` : `Add ${book.title} to my library`} onClick={need(() => lib.toggleSaved(book))}>
              {saved ? <BookmarkCheck size={17} strokeWidth={1.6} color="var(--cobalt)" /> : <Bookmark size={17} strokeWidth={1.6} />}
            </button>
          </span>
        </div>
        {level === 'full' && canOpen && <Link to={readPath(book)} className="btn btn-primary btn-sm">Read Now</Link>}
        {level === 'preview' && <Link to={canOpen ? readPath(book) : bookPath(book)} className="btn btn-sm">Preview</Link>}
        {level === 'borrow' && <ProviderLink book={book} href={book.sourceUrl} className="btn btn-sm">Borrow</ProviderLink>}
        {progress?.percent != null && (
          <div className="book-progress" role="img" aria-label={`${progress.percent}% read`}>
            <div className="bar"><div style={{ width: `${progress.percent}%` }} /></div>
            <p className="book-meta">{progress.percent}% read, page {progress.page}</p>
          </div>
        )}
      </div>
    </article>
  );
}
