import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpen, ExternalLink, Heart } from 'lucide-react';
import { useBook } from '../hooks/useBook.js';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useRequireAuth } from '../hooks/useRequireAuth.js';
import { authorLine, readPath, yearText, PROVIDER } from '../api/normalize.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import ProviderLink from '../components/ProviderLink.jsx';
import BookCover from '../components/BookCover.jsx';
import Tilt from '../components/Tilt.jsx';
import AvailabilityBadge from '../components/AvailabilityBadge.jsx';
import Reveal from '../components/Reveal.jsx';
import { ErrorNote } from '../components/States.jsx';

export default function BookDetails() {
  const { source, key } = useParams();
  const { book, loading, enriching, error } = useBook(source, decodeURIComponent(key));
  const lib = useLibrary();
  const need = useRequireAuth('Sign in to save books to your library.');
  usePageTitle(book?.title || 'Book');
  useEffect(() => { if (book) lib.addRecent(book); }, [book?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="page"><p className="lbl text-cobalt" role="status">Loading book…</p></div>;
  if (error || !book) return (
    <div className="page"><h1 className="h-serif text-[48px]">Book not found</h1>
      <ErrorNote errors={error && error.message !== 'not-found' ? [{ source, error }] : []} />
      <p className="max-w-[50ch]">This book couldn’t be loaded from {PROVIDER[source] || 'its catalogue'}.</p>
      <Link to="/explore" className="btn mt-4">Back to Explore</Link></div>
  );

  const level = book.availability?.level;
  const canRead = book.readOptions?.length > 0 && (level === 'full' || level === 'preview');
  const progress = lib.getProgress(book.id);
  const saved = lib.isSaved(book.id);
  const fav = lib.isFavourite(book.id);
  return (
    <div className="page">
      <Link to="/explore" className="btn btn-sm">Back</Link>
      <div className="mt-8 grid gap-10 md:grid-cols-[minmax(220px,340px)_1fr] md:gap-16">
        <div className="mx-auto w-full max-w-[340px] md:sticky md:top-[120px] md:self-start"><Tilt><BookCover book={book} eager /></Tilt></div>
        <div className="flex flex-col gap-5">
          <Reveal><p className="kicker gold-rule m-0">{authorLine(book, 4)}</p></Reveal>
          <Reveal><h1 className="h-serif m-0 t-page" style={{ paddingBottom: '.08em' }}>{book.title}</h1></Reveal>
          <dl className="glass m-0 grid max-w-[560px] grid-cols-[auto_1fr] items-center gap-x-8 gap-y-3 p-6 text-[14px]">
            <dt className="meta-key">Author</dt><dd className="m-0">{book.authors?.length ? book.authors.join(', ') : 'Unknown'}</dd>
            <dt className="meta-key">Published</dt><dd className="m-0">{yearText(book)}</dd>
            <dt className="meta-key">Category</dt><dd className="m-0">{book.category || 'Uncategorised'}</dd>
            {book.pages ? <><dt className="meta-key">Pages</dt><dd className="m-0">{book.pages}</dd></> : null}
            <dt className="meta-key">Catalogue</dt><dd className="m-0">{PROVIDER[book.source]}{book.isSample ? ' (bundled sample)' : ''}</dd>
            <dt className="meta-key">Reading</dt><dd className="m-0 flex flex-wrap items-center gap-2"><AvailabilityBadge availability={book.availability} /></dd>
          </dl>
          <p className="m-0 max-w-[60ch] text-[14px] text-muted">{book.availability?.note}</p>
          <div className="flex flex-wrap gap-2">
            {canRead && <Link to={readPath(book)} className="btn btn-primary btn-lg"><BookOpen size={14} /> {level === 'full' ? (progress ? 'Continue reading' : 'Read book') : 'Read preview'}</Link>}
            {!canRead && <ProviderLink book={book} className="btn btn-tonal btn-lg" href={book.sourceUrl}><ExternalLink size={14} /> Open at {book.availability?.provider || PROVIDER[book.source]}</ProviderLink>}
            <button type="button" className="btn btn-lg" aria-pressed={saved} onClick={need(() => lib.toggleSaved(book))}>{saved ? 'In my library' : 'Add to my library'}</button>
            <button type="button" className="btn btn-lg" aria-pressed={fav} onClick={need(() => lib.toggleFavourite(book))}><Heart size={14} fill={fav ? 'var(--vermilion)' : 'none'} /> {fav ? 'Favourited' : 'Favourite'}</button>
          </div>
          {level === 'preview' && <p className="note note-warn m-0 max-w-[60ch]" role="note">This is a <strong>preview</strong>, not the complete book. Only selected pages are shown by the provider.</p>}
          <section aria-label="Description" className="glass max-w-[64ch] p-6 md:p-8">
            <h2 className="panel-title">Description</h2>
            {book.description ? <p className="m-0 whitespace-pre-line prose-read">{book.description}</p>
              : <p className="m-0 text-muted">{enriching ? 'Looking for a description…' : 'None of the catalogues provides a description for this edition.'}</p>}
          </section>
          {book.subjects?.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Subjects">{book.subjects.slice(0, 8).map((s) => <span key={s} className="tag">{s}</span>)}</div>}
          <div className="flex flex-wrap gap-2 border-t border-ink/15 pt-4">
            {(book.links || []).map((l) => <ProviderLink key={l.url} book={book} href={l.url} className="lbl underline">{l.label}</ProviderLink>)}
          </div>
        </div>
      </div>
    </div>
  );
}
