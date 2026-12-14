// The one module the UI talks to. Fans out to the three catalogues, merges and caches.
import { searchOpenLibrary, getOpenLibraryBook, getOpenLibraryWork } from './openLibrary.js';
import { searchGoogleBooks, getGoogleBook } from './googleBooks.js';
import { searchGutendex, getGutendexBook } from './gutendex.js';
import { cached } from './cache.js';
import { isAbort } from './http.js';
import { AVAILABILITY, PROVIDER, dedupeKey, mergeLists, levelRank } from './normalize.js';
import { SAMPLE_BOOKS, searchSamples } from '../data/sampleCatalogue.js';
import { SHELF_GROUPS, categoryById, guessCategory } from '../config/categories.js';
import { COVER, resolveCover } from '../utils/images.js';
import { gutenbergReadOptions, gutenbergUrls } from './gutendex.js';

export const SOURCES = [
  { id: 'ol', label: 'Open Library' },
  { id: 'gb', label: 'Google Books' },
  { id: 'pg', label: 'Project Gutenberg' },
];

// ---- registry: books seen in this session, so detail pages open instantly ----
const registry = new Map();
export function remember(books) {
  books.forEach((b) => {
    if (!b?.id) return;
    const prev = registry.get(b.id);
    registry.set(b.id, prev ? { ...prev, ...b, description: b.description || prev.description } : b);
  });
  return books;
}
export const getKnownBook = (id) => registry.get(id) || null;

const sourceName = (id) => SOURCES.find((s) => s.id === id)?.label || id;

/**
 * Unified search.
 * Returns { books, errors: [{source, error}], hasMore, usedFallback }.
 * One failing catalogue never blanks the others.
 */
export async function searchCatalogue({ q = '', mode = 'all', category = '', source = 'all', freeOnly = false, page = 1, limit = 20, avail = 'all', year = '', lang = 'en', signal } = {}) {
  const text = q.trim().slice(0, 120);
  const cat = categoryById(category);
  const want = (id) => source === 'all' || source === id;
  const jobs = [];

  if (want('ol')) {
    jobs.push(['ol', searchOpenLibrary({ q: text, mode, subject: cat?.ol || '', page, limit, freeOnly, lang, signal })]);
  }
  if (want('gb')) {
    jobs.push(['gb', searchGoogleBooks({ q: text, mode, subject: cat?.gb || '', page, limit, freeOnly, lang, preview: avail === 'preview', signal })]);
  }
  // Gutendex needs a text query or a topic; skip it when the category has no PG equivalent and no text.
  if (want('pg') && (text || cat?.gut)) {
    jobs.push(['pg', searchGutendex({ q: text, mode, topic: cat?.gut || '', page, lang, signal })]);
  }

  const settled = await Promise.allSettled(jobs.map(([, p]) => p));
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const errors = [];
  const lists = [];
  let hasMore = false;
  settled.forEach((r, i) => {
    const id = jobs[i][0];
    if (r.status === 'fulfilled') {
      lists.push(r.value.books);
      hasMore = hasMore || r.value.hasMore;
    } else if (!isAbort(r.reason)) {
      errors.push({ source: id, error: r.reason });
    }
  });

  let books = mergeLists(lists);
  if (freeOnly) books = books.filter((b) => b.availability.level === 'full');

  const matches = (b) => (avail === 'all' || b.availability.level === avail) && (!year || b.year >= Number(year));
  books = books.filter(matches);
  let usedFallback = false;
  if (!books.length && errors.length === jobs.length && jobs.length > 0) {
    books = searchSamples({ q: text, mode, category: cat?.label || '' }).filter(matches);
    usedFallback = true;
    hasMore = false;
  }
  remember(books);
  return { books, errors, hasMore, usedFallback };
}

// ---- discovery sections ----
export async function getPopularFree({ page = 1, signal } = {}) {
  try {
    const r = await searchGutendex({ page, signal });
    return { ...r, books: remember(r.books) };
  } catch (e) {
    if (isAbort(e)) throw e;
    return { books: remember(SAMPLE_BOOKS.slice(0, 12)), hasMore: false, usedFallback: true, error: e };
  }
}

export async function getRecentlyAdded({ page = 1, signal } = {}) {
  try {
    const r = await searchGutendex({ page, sort: 'descending', signal });
    return { ...r, books: remember(r.books) };
  } catch (e) {
    if (isAbort(e)) throw e;
    return { books: remember([...SAMPLE_BOOKS].reverse().slice(0, 12)), hasMore: false, usedFallback: true, error: e };
  }
}

export async function getRecommendations(categoryLabels = [], { signal } = {}) {
  const pool = categoryLabels.length ? categoryLabels : ['Technology', 'Science', 'Philosophy'];
  const ids = pool
    .map((l) => ({ l, c: categoryById(String(l).toLowerCase().replace(/\s+/g, '-')) || categoryById(l) }))
    .map(({ l, c }) => c || { label: l, ol: l, gb: l })
    .slice(0, 3);
  const results = await Promise.allSettled(
    ids.map((c) =>
      searchOpenLibrary({ subject: c.ol, limit: 12, signal }).then((r) =>
        r.books.filter((b) => b.cover).sort((a, b) => (b.editionCount || 0) - (a.editionCount || 0)).slice(0, 5).map((b) => ({ ...b, category: b.category || c.label })),
      ),
    ),
  );
  const books = mergeLists(results.filter((r) => r.status === 'fulfilled').map((r) => r.value));
  if (!books.length) return { books: remember(SAMPLE_BOOKS.slice(4, 12)), usedFallback: true };
  return { books: remember(books.slice(0, 12)), usedFallback: false };
}

// ---- the hero shelf ----
const byPopularity = (a, b) => (b.editionCount || 0) - (a.editionCount || 0) || (b.ratingsCount || 0) - (a.ratingsCount || 0);

async function loadGroup(group) {
  const olQ = group.olQuery || `subject:"${group.ol}"`;
  const [ol, gb] = await Promise.allSettled([
    searchOpenLibrary({ rawQuery: olQ, limit: 40 }),
    searchGoogleBooks({ rawQuery: `subject:${group.gb}`, limit: 20 }),
  ]);
  const olBooks = ol.status === 'fulfilled' ? ol.value.books.filter((b) => b.cover && b.year && b.authors.length).sort(byPopularity).slice(0, 6) : [];
  const gbBooks = gb.status === 'fulfilled' ? gb.value.books.filter((b) => b.cover && b.year && b.authors.length).sort(byPopularity).slice(0, 6) : [];
  const ordered = mergeLists([olBooks, gbBooks]).slice(0, 9);
  // The shelf draws covers large, so choose the sharpest genuine ones: measure every candidate,
  // prefer covers at least 600px tall (still in popularity order), then the tallest of the rest.
  const checked = await Promise.all(ordered.map((b) => resolveCover(b, { portraitOnly: true, idealH: COVER.heroH })));
  const scored = ordered.map((b, i) => ({ b, r: checked[i], i })).filter((x) => x.r);
  const sharp = (x) => x.r.h >= 600;
  scored.sort((a, c) => Number(sharp(c)) - Number(sharp(a)) || (sharp(a) ? a.i - c.i : c.r.h - a.r.h));
  return scored.slice(0, 2).map(({ b, r }) => ({ ...b, cover: r.url, coverW: r.w, coverH: r.h, category: group.category, shelfTab: group.tab }));
}

/** The books on the landing-page shelf: two per category group, real covers only. */
export async function loadShelfBooks() {
  const result = await cached('shelf:v2', 1000 * 60 * 60 * 12, async () => {
    const groups = await Promise.all(SHELF_GROUPS.map((g) => loadGroup(g).catch(() => [])));
    const books = groups.flat();
    if (books.length < 6) throw new Error('shelf: too few books from live catalogues');
    return books;
  }).catch(() => null);

  if (result && result.length >= 6) return { books: remember(result), usedFallback: false };

  // Live catalogues unreachable: bundled public-domain sample, validated like the live ones.
  const checked = await Promise.all(SAMPLE_BOOKS.map((b) => resolveCover(b, { portraitOnly: true })));
  const shelf = SAMPLE_BOOKS.map((b, i) => ({
    ...b,
    cover: checked[i]?.url || b.cover,
    coverW: checked[i]?.w,
    coverH: checked[i]?.h,
    coverMissing: !checked[i],
    shelfTab: b.category === 'Mathematics' ? 'Science' : b.category,
  }));
  const order = ['Fiction', 'Literature', 'Philosophy', 'History', 'Science', 'Finance', 'Personal Development'];
  shelf.sort((a, b) => order.indexOf(a.shelfTab) - order.indexOf(b.shelfTab));
  return { books: remember(shelf), usedFallback: true };
}

// ---- single books ----
export async function getBook(source, key, { signal } = {}) {
  const id = `${source}:${key}`;
  const known = getKnownBook(id);
  try {
    let book = null;
    if (source === 'ol') book = await getOpenLibraryBook(key, { signal });
    else if (source === 'gb') book = await getGoogleBook(key, { signal });
    else if (source === 'pg') book = await getGutendexBook(key, { signal });
    if (book) return remember([known ? { ...known, ...book, description: book.description || known.description } : book])[0];
  } catch (e) {
    if (isAbort(e)) throw e;
    if (known) return known;
    if (source === 'pg') {
      const s = SAMPLE_BOOKS.find((b) => b.id === id);
      if (s) return s;
    }
    throw e;
  }
  if (known) return known;
  if (source === 'pg') return SAMPLE_BOOKS.find((b) => b.id === id) || null;
  return null;
}

const sameWork = (a, b) => dedupeKey(a) === dedupeKey(b) && !dedupeKey(a).startsWith('|');

/**
 * Fill gaps without trusting a single catalogue:
 *  - description from the Open Library work record, then Google Books
 *  - first-publication year for Project Gutenberg titles
 *  - a free public-domain edition when this record is only a preview / borrow / info entry
 * Returns a new book; never throws (each step is best-effort).
 */
export async function enrichBook(book, { signal } = {}) {
  let b = { ...book };
  const safe = async (fn) => {
    try {
      return await fn();
    } catch (e) {
      if (isAbort(e)) throw e;
      return null;
    }
  };

  if (!b.description && b.source === 'ol') {
    const w = await safe(() => getOpenLibraryWork(b.key, { signal }));
    if (w?.description) b.description = w.description;
    if (w?.subjects?.length && !b.category) b.category = guessCategory(w.subjects);
  }

  const title = b.title.replace(/[:;].*$/, '').trim();
  const author = b.authors?.[0] || '';

  if ((!b.description || !b.year) && b.source !== 'gb') {
    const r = await safe(() => searchGoogleBooks({ rawQuery: `intitle:"${title}"${author ? `+inauthor:"${author}"` : ''}`, limit: 5, signal }));
    const match = r?.books.find((x) => sameWork(x, b));
    if (match) {
      if (!b.description && match.description) b.description = match.description;
      if (!b.year && match.year) b.year = match.year;
      if (!b.pages && match.pages) b.pages = match.pages;
    }
  }

  if (!b.year && b.source === 'pg') {
    const r = await safe(() => searchOpenLibrary({ q: title, mode: 'title', limit: 5, signal }));
    const match = r?.books.find((x) => sameWork(x, b) && x.year);
    if (match) b.year = match.year;
  }

  if (levelRank(b) < 3 && b.source !== 'pg') {
    const r = await safe(() => searchGutendex({ q: `${title} ${author}`.trim(), signal }));
    const free = r?.books.find((x) => sameWork(x, b) && x.availability.level === 'full');
    if (free) {
      // Keep this record's identity; add the free edition's reading options on top.
      b = {
        ...b,
        readOptions: [...free.readOptions, ...(b.readOptions || [])],
        links: [...(b.links || []), ...free.links.filter((l) => !(b.links || []).some((x) => x.url === l.url))],
        availability: AVAILABILITY.full(PROVIDER.pg, `A free public-domain edition of this title is available from Project Gutenberg.${book.availability?.note ? ` (This catalogue entry: ${book.availability.note})` : ''}`),
        altEdition: free.id,
      };
    }
  }
  return remember([b])[0];
}

export { gutenbergReadOptions, gutenbergUrls, sourceName };
