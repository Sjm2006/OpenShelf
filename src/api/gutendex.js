import { getJson } from './http.js';
import { cached } from './cache.js';
import { AVAILABILITY, PROVIDER, makeId } from './normalize.js';
import { guessCategory } from '../config/categories.js';

const BASE = 'https://gutendex.com/books/';

/** "Austen, Jane" -> "Jane Austen" */
const flipName = (n) => {
  const s = String(n || '').trim();
  const m = s.match(/^([^,]+),\s*(.+)$/);
  return m ? `${m[2]} ${m[1]}`.replace(/\s*\(.*?\)\s*/g, ' ').trim() : s;
};

export const gutenbergUrls = (id) => ({
  html: `https://www.gutenberg.org/cache/epub/${id}/pg${id}-images.html`,
  text: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
  epub: `https://www.gutenberg.org/ebooks/${id}.epub3.images`,
  page: `https://www.gutenberg.org/ebooks/${id}`,
  cover: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`,
});

/** Read options every Project Gutenberg title offers, taking real file URLs from Gutendex formats when present. */
export function gutenbergReadOptions(id, formats = {}) {
  const u = gutenbergUrls(id);
  const pick = (prefix) => {
    const k = Object.keys(formats).find((f) => f.startsWith(prefix) && !String(formats[f]).endsWith('.zip'));
    return k ? String(formats[k]).replace(/^http:\/\//, 'https://') : null;
  };
  const pdf = pick('application/pdf');
  const html = pick('text/html') || u.html;
  const text = pick('text/plain') || u.text;
  const opts = [];
  if (pdf) opts.push({ kind: 'pdf', url: pdf, label: 'PDF (Project Gutenberg)', provider: PROVIDER.pg, full: true });
  opts.push({ kind: 'text', url: text, label: 'Plain text reader', provider: PROVIDER.pg, full: true });
  opts.push({ kind: 'frame', url: html, label: 'Formatted edition (HTML)', provider: PROVIDER.pg, full: true });
  return opts;
}

export function normalizeGutendexBook(b) {
  if (!b?.id || !b.title) return null;
  const id = String(b.id);
  const u = gutenbergUrls(id);
  const subjects = [...(b.subjects || []), ...(b.bookshelves || [])].slice(0, 20);
  const cover = (b.formats?.['image/jpeg'] || u.cover).replace(/^http:\/\//, 'https://');
  const summary = Array.isArray(b.summaries) && b.summaries[0] ? String(b.summaries[0]).replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, '') : '';
  const restricted = b.copyright === true;
  return {
    id: makeId('pg', id),
    source: 'pg',
    key: id,
    title: String(b.title).replace(/\s*\n\s*/g, ' '),
    authors: (b.authors || []).map((a) => flipName(a.name)),
    year: null, // Gutendex does not provide a publication year; enriched later when possible
    description: summary,
    category: guessCategory(subjects),
    subjects,
    pages: null,
    coverCandidates: [cover],
    cover,
    availability: restricted
      ? AVAILABILITY.none(PROVIDER.pg, 'Listed as under copyright, so it is not offered for reading here.')
      : AVAILABILITY.full(PROVIDER.pg, 'Public domain in the USA. Copyright rules differ in other countries.'),
    readOptions: restricted ? [] : gutenbergReadOptions(id, b.formats),
    links: [
      { label: 'View on Project Gutenberg', url: u.page },
      ...(restricted ? [] : [{ label: 'Download EPUB', url: u.epub }]),
    ],
    sourceUrl: u.page,
    ratingsCount: b.download_count,
    downloads: b.download_count,
  };
}

/**
 * Search Gutendex. `search` matches title and author, `topic` matches subjects and bookshelves.
 * sort: 'popular' (default) | 'descending' (newest additions first).
 */
export function searchGutendex({ q = '', mode = 'all', topic = '', page = 1, sort = 'popular', lang = 'en', signal } = {}) {
  const p = new URLSearchParams();
  const text = q.trim();
  if (text) p.set('search', text);
  if (topic) p.set('topic', topic);
  if (sort === 'descending') p.set('sort', 'descending');
  p.set('languages', lang);
  p.set('page', String(page));
  const url = `${BASE}?${p}`;
  return cached(`pg:${url}`, 1000 * 60 * 60, async () => {
    const json = await getJson(url, { source: PROVIDER.pg, signal, timeout: 15000 });
    let books = (Array.isArray(json?.results) ? json.results : []).map(normalizeGutendexBook).filter(Boolean);
    if (mode === 'title' && text) {
      const t = text.toLowerCase();
      books = books.filter((b) => b.title.toLowerCase().includes(t));
    } else if (mode === 'author' && text) {
      const t = text.toLowerCase();
      books = books.filter((b) => b.authors.some((a) => a.toLowerCase().includes(t)));
    }
    return { books, total: json?.count ?? books.length, hasMore: !!json?.next };
  });
}

export function getGutendexBook(id, { signal } = {}) {
  return cached(`pgb:${id}`, 1000 * 60 * 60 * 24, async () => {
    const json = await getJson(`${BASE}${encodeURIComponent(id)}/`, { source: PROVIDER.pg, signal });
    return normalizeGutendexBook(json);
  });
}
