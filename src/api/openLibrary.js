import { getJson } from './http.js';
import { cached } from './cache.js';
import { AVAILABILITY, PROVIDER, cleanDescription, makeId } from './normalize.js';
import { guessCategory } from '../config/categories.js';

const BASE = 'https://openlibrary.org';
const FIELDS = [
  'key', 'title', 'author_name', 'first_publish_year', 'cover_i', 'subject', 'ebook_access',
  'has_fulltext', 'ia', 'public_scan_b', 'edition_count', 'number_of_pages_median', 'ratings_count',
].join(',');

export const olCover = (coverId, size = 'L') => `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg?default=false`;

/** Normalise one /search.json doc. */
export function normalizeOlDoc(doc) {
  if (!doc?.key || !doc.title) return null;
  const key = String(doc.key).replace('/works/', '');
  const iaId = Array.isArray(doc.ia) ? doc.ia.find(Boolean) : null;
  const subjects = Array.isArray(doc.subject) ? doc.subject.slice(0, 20) : [];
  // L is the largest size the covers service serves; M is only a fallback if L is missing.
  const covers = doc.cover_i ? [olCover(doc.cover_i, 'L'), olCover(doc.cover_i, 'M')] : [];
  const sourceUrl = `${BASE}/works/${key}`;

  let availability;
  let readOptions = [];
  if (doc.ebook_access === 'public' && iaId) {
    availability = AVAILABILITY.full(PROVIDER.ia, 'Public scan hosted by the Internet Archive via Open Library.');
    readOptions = [
      { kind: 'pdf', url: `https://archive.org/download/${iaId}/${iaId}.pdf`, label: 'PDF (Internet Archive)', provider: PROVIDER.ia, full: true },
      { kind: 'frame', url: `https://archive.org/embed/${iaId}`, label: 'Internet Archive reader', provider: PROVIDER.ia, full: true },
    ];
  } else if (doc.ebook_access === 'borrowable') {
    availability = AVAILABILITY.borrow(PROVIDER.ol, 'Lendable through Open Library. A free account is needed to borrow it there.');
  } else if (doc.ebook_access === 'printdisabled') {
    availability = AVAILABILITY.none(PROVIDER.ol, 'Only available to readers with a print disability.');
  } else {
    availability = AVAILABILITY.none(PROVIDER.ol, 'Open Library lists this book but has no online edition.');
  }

  return {
    id: makeId('ol', key),
    source: 'ol',
    key,
    title: doc.title,
    authors: doc.author_name || [],
    year: doc.first_publish_year || null,
    description: '',
    category: guessCategory(subjects),
    subjects,
    pages: doc.number_of_pages_median || null,
    coverCandidates: covers,
    cover: covers[0] || null,
    availability,
    readOptions,
    links: [{ label: 'View on Open Library', url: sourceUrl }],
    sourceUrl,
    editionCount: doc.edition_count,
    ratingsCount: doc.ratings_count,
    iaId,
  };
}

/**
 * Search Open Library.
 * mode: 'all' | 'title' | 'author'; subject filters by subject; freeOnly keeps ebook_access=public.
 */
export function searchOpenLibrary({ q = '', mode = 'all', subject = '', page = 1, limit = 20, freeOnly = false, rawQuery = '', lang = 'en', signal } = {}) {
  const p = new URLSearchParams();
  const text = q.trim();
  if (rawQuery) p.set('q', rawQuery);
  else if (mode === 'title' && text) p.set('title', text);
  else if (mode === 'author' && text) p.set('author', text);
  else if (text) p.set('q', text);
  if (subject && !rawQuery) p.set('subject', subject);
  if (freeOnly) p.set('has_fulltext', 'true');
  if (!p.toString()) p.set('q', 'subject:books');
  const code = { hi: 'hin', bn: 'ben', fr: 'fre', de: 'ger', es: 'spa' }[lang];
  if (code) p.set('q', `${p.get('q') || ''} language:${code}`.trim());
  p.set('fields', FIELDS);
  p.set('limit', String(limit));
  p.set('page', String(page));
  p.set('lang', 'eng');
  const url = `${BASE}/search.json?${p}`;
  return cached(`ol:${url}`, 1000 * 60 * 30, async () => {
    const json = await getJson(url, { source: PROVIDER.ol, signal, timeout: 14000 });
    const docs = Array.isArray(json?.docs) ? json.docs : [];
    let books = docs.map(normalizeOlDoc).filter(Boolean);
    if (freeOnly) books = books.filter((b) => b.availability.level === 'full');
    return { books, total: json?.numFound ?? books.length, hasMore: page * limit < (json?.numFound ?? 0) };
  });
}

/** Look one work up by key using the same search endpoint (gives ebook_access / ia in one call). */
export function getOpenLibraryBook(key, { signal } = {}) {
  return searchOpenLibrary({ rawQuery: `key:/works/${key}`, limit: 1, signal }).then((r) => r.books[0] || null);
}

/** Description (and richer subjects) from the work record. */
export function getOpenLibraryWork(key, { signal } = {}) {
  const url = `${BASE}/works/${key}.json`;
  return cached(`olw:${key}`, 1000 * 60 * 60 * 24, async () => {
    const w = await getJson(url, { source: PROVIDER.ol, signal });
    return {
      description: cleanDescription(w.description),
      subjects: Array.isArray(w.subjects) ? w.subjects.slice(0, 20) : [],
      firstPublishDate: w.first_publish_date || null,
    };
  });
}
