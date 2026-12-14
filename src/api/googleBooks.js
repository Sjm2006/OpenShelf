import { getJson } from './http.js';
import { cached } from './cache.js';
import { AVAILABILITY, PROVIDER, makeId, stripHtml } from './normalize.js';
import { guessCategory } from '../config/categories.js';

const BASE = 'https://www.googleapis.com/books/v1/volumes';
const API_KEY = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY || '';

const https = (u) => (u ? String(u).replace(/^http:\/\//, 'https://').replace('&edge=curl', '') : null);

/**
 * Google Books cover candidates, sharpest first. Volume records can carry extraLarge / large / medium links;
 * search results usually carry only thumbnails, so we also ask the image service for zoom=0 (the largest
 * size it holds) and finish with the record's own thumbnail as a last resort. The image pipeline measures
 * each one and keeps the largest genuine image, so a missing size simply falls through to the next.
 */
function gbCovers(id, info) {
  const links = info?.imageLinks || {};
  const byZoom = (z) => `https://books.google.com/books/content?id=${id}&printsec=frontcover&img=1&zoom=${z}`;
  const sized = ['extraLarge', 'large', 'medium'].map((k) => https(links[k])).filter(Boolean);
  const thumb = https(links.thumbnail || links.small || links.smallThumbnail);
  const best = [...sized, ...(id ? [byZoom(0), byZoom(3)] : [])];
  return [...new Set([...best.slice(0, 3), ...(thumb ? [thumb] : [])])];
}

export function normalizeGbVolume(v) {
  const info = v?.volumeInfo;
  if (!v?.id || !info?.title) return null;
  const access = v.accessInfo || {};
  const view = access.viewability;
  const year = parseInt(String(info.publishedDate || '').slice(0, 4), 10) || null;
  const subjects = [...(info.categories || [])].slice(0, 12);
  const hasImage = Object.values(info.imageLinks || {}).some(Boolean);
  const covers = hasImage ? gbCovers(v.id, info) : [];
  const infoUrl = info.infoLink ? https(info.infoLink) : `https://books.google.com/books?id=${v.id}`;
  const embedUrl = `https://books.google.com/books?id=${v.id}&pg=PP1&output=embed`;
  const readOptions = [];
  let availability;

  if (view === 'ALL_PAGES' || (access.publicDomain && view !== 'NO_PAGES')) {
    availability = AVAILABILITY.full(PROVIDER.gb, 'Public domain: Google Books shows every page.');
    if (access.pdf?.isAvailable && access.pdf.downloadLink) {
      readOptions.push({ kind: 'pdf', url: https(access.pdf.downloadLink), label: 'PDF (Google Books)', provider: PROVIDER.gb, full: true });
    }
    if (access.embeddable) {
      readOptions.push({ kind: 'gb-embed', url: embedUrl, label: 'Google Books reader', provider: PROVIDER.gb, full: true });
    }
    if (!readOptions.length) {
      availability = AVAILABILITY.preview(PROVIDER.gb, 'Google lists full view, but it cannot be embedded here. Read it on Google Books.');
    }
  } else if (view === 'PARTIAL') {
    availability = AVAILABILITY.preview(PROVIDER.gb, 'Google Books shows only selected pages of this in-copyright book.');
    if (access.embeddable) {
      readOptions.push({ kind: 'gb-embed', url: embedUrl, label: 'Google Books preview', provider: PROVIDER.gb, full: false });
    }
  } else {
    availability = AVAILABILITY.none(PROVIDER.gb, 'Google Books offers no readable pages for this edition.');
  }

  const links = [{ label: 'View on Google Books', url: infoUrl }];
  if (info.previewLink && view !== 'NO_PAGES') links.push({ label: 'Open Google Books preview', url: https(info.previewLink) });

  return {
    id: makeId('gb', v.id),
    source: 'gb',
    key: v.id,
    title: info.subtitle && info.title.length < 40 ? `${info.title}: ${info.subtitle}` : info.title,
    authors: info.authors || [],
    year,
    description: stripHtml(info.description || ''),
    category: guessCategory(subjects) || null,
    subjects,
    pages: info.pageCount || null,
    coverCandidates: covers,
    cover: covers[0] || null,
    availability,
    readOptions,
    links,
    sourceUrl: infoUrl,
    ratingsCount: info.ratingsCount,
  };
}

const withKey = (p) => {
  if (API_KEY) p.set('key', API_KEY);
  return p;
};

/**
 * Search Google Books. mode: all | title | author; subject adds subject:"x".
 * startIndex paging; freeOnly uses filter=free-ebooks.
 */
export function searchGoogleBooks({ q = '', mode = 'all', subject = '', page = 1, limit = 20, freeOnly = false, rawQuery = '', lang = 'en', preview = false, signal } = {}) {
  const parts = [];
  const text = q.trim();
  if (rawQuery) parts.push(rawQuery);
  else if (text) parts.push(mode === 'title' ? `intitle:${text}` : mode === 'author' ? `inauthor:${text}` : text);
  if (subject && !rawQuery) parts.push(`subject:${subject.includes(' ') && !subject.startsWith('"') ? `"${subject}"` : subject}`);
  if (!parts.length) parts.push('subject:books');

  const p = new URLSearchParams({
    q: parts.join('+'),
    startIndex: String((page - 1) * limit),
    maxResults: String(Math.min(limit, 40)),
    printType: 'books',
    orderBy: 'relevance',
    langRestrict: lang,
  });
  if (freeOnly) p.set('filter', 'free-ebooks');
  else if (preview) p.set('filter', 'partial');
  withKey(p);
  const url = `${BASE}?${p.toString().replace(/%2B/g, '+')}`;
  return cached(`gb:${url.replace(/key=[^&]+/, 'key=*')}`, 1000 * 60 * 30, async () => {
    const json = await getJson(url, { source: PROVIDER.gb, signal, timeout: 14000 });
    const items = Array.isArray(json?.items) ? json.items : [];
    let books = items.map(normalizeGbVolume).filter(Boolean);
    if (freeOnly) books = books.filter((b) => b.availability.level === 'full');
    const total = json?.totalItems ?? books.length;
    return { books, total, hasMore: items.length > 0 && page * limit < total };
  });
}

export function getGoogleBook(id, { signal } = {}) {
  const p = withKey(new URLSearchParams());
  const url = `${BASE}/${encodeURIComponent(id)}${p.toString() ? `?${p}` : ''}`;
  return cached(`gbv:${id}`, 1000 * 60 * 60 * 6, async () => {
    const v = await getJson(url, { source: PROVIDER.gb, signal });
    return normalizeGbVolume(v);
  });
}
