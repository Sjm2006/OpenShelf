// Bundled fallback catalogue: real public-domain titles from Project Gutenberg.
// Used only when every live catalogue is unreachable, and always labelled as a sample.
// Cover and reading URLs follow Project Gutenberg's stable per-ebook patterns.
import { AVAILABILITY, PROVIDER, makeId } from '../api/normalize.js';
import { gutenbergReadOptions, gutenbergUrls } from '../api/gutendex.js';

const RAW = [
  [1342, 'Pride and Prejudice', 'Jane Austen', 1813, 'Fiction', 'Elizabeth Bennet navigates family pressure, first impressions and the proud Mr Darcy in Regency England.'],
  [84, 'Frankenstein; Or, The Modern Prometheus', 'Mary Wollstonecraft Shelley', 1818, 'Fiction', 'A young scientist creates a living being and then recoils from his creation, with tragic consequences.'],
  [11, "Alice's Adventures in Wonderland", 'Lewis Carroll', 1865, 'Fiction', 'Alice falls down a rabbit hole into a nonsensical world of talking creatures, riddles and a very short-tempered queen.'],
  [2701, 'Moby Dick; Or, The Whale', 'Herman Melville', 1851, 'Literature', "Captain Ahab's obsessive hunt for the white whale, told by the sailor Ishmael."],
  [4300, 'Ulysses', 'James Joyce', 1922, 'Literature', 'One day in Dublin, 16 June 1904, following Leopold Bloom and Stephen Dedalus in a landmark of modernist prose.'],
  [1232, 'The Prince', 'Niccolò Machiavelli', 1532, 'Philosophy', 'A pragmatic handbook on acquiring and keeping political power, written for the rulers of Renaissance Italy.'],
  [1497, 'The Republic', 'Plato', null, 'Philosophy', 'A Socratic dialogue on justice, the ideal city and the nature of the good life.', 'c. 375 BC'],
  [2680, 'Meditations', 'Marcus Aurelius', null, 'Personal Development', 'Private notes by the Roman emperor on Stoic practice, duty and equanimity.', 'c. 170–180'],
  [3207, 'Leviathan', 'Thomas Hobbes', 1651, 'Philosophy', 'A foundational work of political philosophy arguing for a strong sovereign to escape the "war of all against all".'],
  [5827, 'The Problems of Philosophy', 'Bertrand Russell', 1912, 'Philosophy', 'A short, clear introduction to knowledge, reality and the limits of philosophical inquiry.'],
  [132, 'The Art of War', 'Sun Tzu', null, 'History', 'Classic treatise on strategy, preparation and winning without needless conflict.', 'c. 5th century BC'],
  [1228, 'On the Origin of Species', 'Charles Darwin', 1859, 'Science', "Darwin's argument for evolution by natural selection, assembled from decades of observation."],
  [201, 'Flatland: A Romance of Many Dimensions', 'Edwin Abbott Abbott', 1884, 'Mathematics', 'A square living in a two-dimensional world meets visitors from other dimensions in this satire and geometry primer.'],
  [3300, 'An Inquiry into the Nature and Causes of the Wealth of Nations', 'Adam Smith', 1776, 'Finance', 'The founding text of modern economics on division of labour, markets and national wealth.'],
  [148, 'The Autobiography of Benjamin Franklin', 'Benjamin Franklin', 1791, 'Personal Development', "Franklin's account of his rise from printer's apprentice to statesman, with his methods of self-improvement."],
  [4507, 'As a Man Thinketh', 'James Allen', 1903, 'Personal Development', 'A short essay on how thought shapes character and circumstance.'],
];

export const SAMPLE_BOOKS = RAW.map(([id, title, author, year, category, description, yearLabel]) => {
  const u = gutenbergUrls(id);
  return {
    id: makeId('pg', String(id)),
    source: 'pg',
    key: String(id),
    title,
    authors: [author],
    year,
    yearLabel,
    description,
    category,
    subjects: [category],
    pages: null,
    coverCandidates: [u.cover],
    cover: u.cover,
    availability: AVAILABILITY.full(PROVIDER.pg, 'Public domain in the USA. Copyright rules differ in other countries.'),
    readOptions: gutenbergReadOptions(id),
    links: [
      { label: 'View on Project Gutenberg', url: u.page },
      { label: 'Download EPUB', url: u.epub },
    ],
    sourceUrl: u.page,
    isSample: true,
  };
});

export function searchSamples({ q = '', mode = 'all', category = '' } = {}) {
  const t = q.trim().toLowerCase();
  return SAMPLE_BOOKS.filter((b) => {
    if (category && (b.category || '').toLowerCase() !== category.toLowerCase()) return false;
    if (!t) return true;
    const inTitle = b.title.toLowerCase().includes(t);
    const inAuthor = b.authors.some((a) => a.toLowerCase().includes(t));
    if (mode === 'title') return inTitle;
    if (mode === 'author') return inAuthor;
    return inTitle || inAuthor || (b.category || '').toLowerCase().includes(t);
  });
}
