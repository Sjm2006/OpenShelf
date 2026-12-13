// Deterministic look for a book spine / fallback cover, built from real metadata only.
const PALETTE = [
  { bg: '#1F3FB0', fg: '#F4F2ED' }, // cobalt
  { bg: '#141414', fg: '#EDEBE6' }, // ink
  { bg: '#C8412B', fg: '#F4F2ED' }, // vermilion
  { bg: '#E4DCC8', fg: '#141414' }, // cream
  { bg: '#2F4A3A', fg: '#EDEBE6' }, // forest cloth
  { bg: '#6B2230', fg: '#F1E6D6' }, // oxblood
  { bg: '#C9A24A', fg: '#141414' }, // ochre
  { bg: '#3B4A6B', fg: '#F1EEE6' }, // slate blue
];

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const palette = (book) => PALETTE[hash(book.id || book.title) % PALETTE.length];

export function shortTitle(title, max = 40) {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  // prefer cutting at a subtitle break
  const cut = t.split(/[:;—–]/)[0].trim();
  if (cut.length >= 8 && cut.length <= max) return cut;
  return `${t.slice(0, max - 1).trim()}…`;
}

export function spineAuthor(book) {
  const a = (book.authors || [])[0];
  if (!a) return 'Unknown';
  const base = a.includes(',') ? a.split(',')[0] : a.trim().split(/\s+/).slice(-1)[0];
  return (base || a).slice(0, 18) + ((book.authors || []).length > 1 ? ' +' : '');
}

export function wrapLines(text, width = 16, maxLines = 6) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    if (`${cur} ${w}`.trim().length > width && cur) {
      lines.push(cur);
      cur = w;
    } else cur = `${cur} ${w}`.trim();
  });
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}
