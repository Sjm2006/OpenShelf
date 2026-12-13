// Shared book model + helpers. Every catalogue adapter returns this shape.
//
// Book {
//   id, source: 'ol' | 'gb' | 'pg', key, title, authors[], year, description,
//   category, subjects[], pages, coverCandidates[] (best first), cover (first),
//   availability: { level: 'full' | 'preview' | 'borrow' | 'none', label, provider, note },
//   readOptions: [{ kind: 'pdf' | 'text' | 'frame' | 'gb-embed', url, label, provider, full }],
//   links: [{ label, url }], sourceUrl, editionCount, ratingsCount, isSample
// }

export const PROVIDER = {
  ol: 'Open Library',
  gb: 'Google Books',
  pg: 'Project Gutenberg',
  ia: 'Internet Archive',
};

export function stripHtml(input) {
  if (!input) return '';
  let s = String(input);
  s = s.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n\n');
  s = s.replace(/<[^>]*>/g, '');
  const ta = typeof document !== 'undefined' ? document.createElement('textarea') : null;
  if (ta) {
    ta.innerHTML = s;
    s = ta.value;
  }
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Open Library descriptions are a string or {type, value}; may contain markdown links and appended sections. */
export function cleanDescription(raw) {
  if (!raw) return '';
  let s = typeof raw === 'string' ? raw : raw.value || '';
  s = stripHtml(s);
  s = s.replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1');
  s = s.split(/\r?\n-{5,}/)[0];
  return s.replace(/\r/g, '').trim();
}

export function truncate(text, max) {
  if (!text || text.length <= max) return text || '';
  const cut = text.slice(0, max);
  const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(' '));
  return `${cut.slice(0, i > max * 0.6 ? i : max).replace(/[\s,;:.]+$/, '')}…`;
}

export const makeId = (source, key) => `${source}:${key}`;

export function parseId(id) {
  const i = String(id).indexOf(':');
  return i < 0 ? { source: '', key: id } : { source: id.slice(0, i), key: id.slice(i + 1) };
}

export const bookPath = (book) => `/book/${book.source}/${encodeURIComponent(book.key)}`;
export const readPath = (book) => `/read/${book.source}/${encodeURIComponent(book.key)}`;

const normText = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[:\-–—].*$/, '') // drop subtitle
    .replace(/\b(the|a|an)\b/g, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();

const lastName = (a) => {
  const parts = String(a || '').toLowerCase().replace(/,.*$/, (m) => m).split(/[\s,]+/).filter(Boolean);
  if (String(a).includes(',')) return parts[0] || '';
  return parts[parts.length - 1] || '';
};

export const dedupeKey = (b) => `${normText(b.title)}|${lastName(b.authors?.[0])}`;

const LEVEL_RANK = { full: 3, preview: 2, borrow: 1, none: 0 };
export const levelRank = (b) => LEVEL_RANK[b.availability?.level] ?? 0;

/** Merge two catalogue records for the same work: keep the more readable one, fill gaps from the other. */
export function mergeBooks(a, b) {
  const [primary, other] = levelRank(b) > levelRank(a) ? [b, a] : [a, b];
  const merged = { ...primary };
  if (!merged.description && other.description) merged.description = other.description;
  if (!merged.year && other.year) merged.year = other.year;
  if (!merged.category && other.category) merged.category = other.category;
  if (!merged.pages && other.pages) merged.pages = other.pages;
  // Keep both catalogues' covers: the pipeline picks the sharpest genuine one and falls back across sources.
  const covers = [...new Set([...(primary.coverCandidates || []), ...(other.coverCandidates || [])])].slice(0, 5);
  if (covers.length) {
    merged.coverCandidates = covers;
    merged.cover = covers[0];
  }
  merged.subjects = [...new Set([...(primary.subjects || []), ...(other.subjects || [])])].slice(0, 12);
  merged.editionCount = Math.max(primary.editionCount || 0, other.editionCount || 0) || undefined;
  merged.ratingsCount = Math.max(primary.ratingsCount || 0, other.ratingsCount || 0) || undefined;
  if (other.availability?.level !== 'none') {
    const seen = new Set((merged.readOptions || []).map((o) => o.url));
    merged.readOptions = [...(merged.readOptions || []), ...(other.readOptions || []).filter((o) => !seen.has(o.url))];
  }
  const seenL = new Set((merged.links || []).map((l) => l.url));
  merged.links = [...(merged.links || []), ...(other.links || []).filter((l) => !seenL.has(l.url))];
  return merged;
}

export function mergeLists(lists) {
  const map = new Map();
  const maxLen = Math.max(0, ...lists.map((l) => l.length));
  // Interleave sources so one catalogue does not dominate the top of the list.
  for (let i = 0; i < maxLen; i += 1) {
    for (const l of lists) {
      const b = l[i];
      if (!b) continue;
      const dk = dedupeKey(b);
      const k = dk.startsWith('|') ? b.id : dk; // no usable title/author: keep it distinct
      map.set(k, map.has(k) ? mergeBooks(map.get(k), b) : b);
    }
  }
  return [...map.values()];
}

export const yearText = (b) => b.yearLabel || (b.year ? String(b.year) : 'Year unknown');

/** Slim copy stored in LocalStorage (library, history), without heavy fields. */
export function snapshot(book) {
  return {
    id: book.id,
    source: book.source,
    key: book.key,
    title: book.title,
    authors: book.authors,
    year: book.year,
    yearLabel: book.yearLabel,
    category: book.category,
    cover: book.cover,
    coverCandidates: (book.coverCandidates || []).slice(0, 4),
    availability: book.availability,
    readOptions: (book.readOptions || []).slice(0, 4),
    sourceUrl: book.sourceUrl,
    links: (book.links || []).slice(0, 3),
    description: truncate(book.description || '', 600),
    pages: book.pages,
  };
}

export const authorLine = (book, max = 2) => {
  const a = (book.authors || []).filter(Boolean);
  if (!a.length) return 'Unknown author';
  return a.length > max ? `${a.slice(0, max).join(', ')} et al.` : a.join(', ');
};

export const AVAILABILITY = {
  full: (provider, note) => ({ level: 'full', label: 'Free full text', provider, note }),
  preview: (provider, note) => ({ level: 'preview', label: 'Preview only', provider, note }),
  borrow: (provider, note) => ({ level: 'borrow', label: 'Borrow only', provider, note }),
  none: (provider, note) => ({ level: 'none', label: 'No free online edition', provider, note }),
};

export const SHORT_LEVEL = { full: 'Free', preview: 'Preview', borrow: 'Borrow', none: 'Info' };
