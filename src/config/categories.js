// Browse categories (Explore / Categories pages).
// Each entry maps to the subject vocabulary of the three catalogues.
export const CATEGORIES = [
  { id: 'technology', label: 'Technology', blurb: 'Computing, engineering and how tools shape the world.', ol: 'technology', gb: 'technology', gut: 'technology', keywords: ['technology', 'engineering', 'internet', 'software'] },
  { id: 'computer-science', label: 'Computer Science', blurb: 'Algorithms, systems, theory and the foundations of computing.', ol: 'computer science', gb: 'computer science', gut: 'computers', keywords: ['computer science', 'algorithms', 'data structures', 'computers', 'computer architecture'] },
  { id: 'programming', label: 'Programming', blurb: 'Writing, testing and shipping software well.', ol: 'computer programming', gb: 'programming', gut: null, keywords: ['programming', 'software development', 'software engineering', 'coding'] },
  { id: 'artificial-intelligence', label: 'Artificial Intelligence', blurb: 'Machine learning and intelligent systems.', ol: 'artificial intelligence', gb: 'artificial intelligence', gut: null, keywords: ['artificial intelligence'] },
  { id: 'data-science', label: 'Data Science', blurb: 'Statistics, data analysis and insight.', ol: 'data science', gb: 'data science', gut: null, keywords: ['data science'] },
  { id: 'web-development', label: 'Web Development', blurb: 'Building sites and applications for the web.', ol: 'web development', gb: 'web development', gut: null, keywords: ['web development'] },
  { id: 'business', label: 'Business', blurb: 'Strategy, markets and how organisations work.', ol: 'business', gb: 'business', gut: 'business', keywords: ['business', 'marketing', 'commerce'] },
  { id: 'management', label: 'Management', blurb: 'Leading people, teams and projects.', ol: 'management', gb: 'management', gut: null, keywords: ['management', 'leadership', 'organization'] },
  { id: 'finance', label: 'Finance', blurb: 'Money, investing, accounting and economics.', ol: 'investments', gb: 'investing', gut: 'economics', keywords: ['finance', 'investing', 'investments', 'economics', 'money', 'accounting'] },
  { id: 'entrepreneurship', label: 'Entrepreneurship', blurb: 'Starting, funding and growing new ventures.', ol: 'entrepreneurship', gb: 'entrepreneurship', gut: null, keywords: ['entrepreneurship', 'startup', 'new business enterprises', 'small business'] },
  { id: 'science', label: 'Science', blurb: 'Physics, biology, chemistry and the natural world.', ol: 'science', gb: 'science', gut: 'science', keywords: ['science', 'physics', 'biology', 'chemistry', 'evolution', 'astronomy'] },
  { id: 'mathematics', label: 'Mathematics', blurb: 'Numbers, proofs, geometry and patterns.', ol: 'mathematics', gb: 'mathematics', gut: 'mathematics', keywords: ['mathematics', 'algebra', 'geometry', 'calculus', 'statistics'] },
  { id: 'history', label: 'History', blurb: 'People, empires and events that made the present.', ol: 'history', gb: 'history', gut: 'history', keywords: ['history', 'ancient', 'war', 'civilization'] },
  { id: 'philosophy', label: 'Philosophy', blurb: 'Ethics, logic, mind and meaning.', ol: 'philosophy', gb: 'philosophy', gut: 'philosophy', keywords: ['philosophy', 'ethics', 'metaphysics', 'logic', 'stoic'] },
  { id: 'literature', label: 'Literature', blurb: 'Classics, poetry, drama and criticism.', ol: 'literature', gb: 'literary collections', gut: 'literature', keywords: ['literature', 'poetry', 'drama', 'essays', 'classics'] },
  { id: 'fiction', label: 'Fiction', blurb: 'Novels and stories, from classic to contemporary.', ol: 'fiction', gb: 'fiction', gut: 'fiction', keywords: ['fiction', 'novel', 'stories', 'mystery', 'romance', 'adventure'] },
  { id: 'personal-development', label: 'Self Development', blurb: 'Habits, mindset and a more deliberate life.', ol: 'self-help', gb: 'self-help', gut: null, keywords: ['self-help', 'personal development', 'self-improvement', 'success', 'habit', 'motivation'] },
];

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) || null;

// Tabs above the hero shelf (the design's "decade tabs", re-used as categories).
export const SHELF_GROUPS = [
  { id: 'programming', tab: 'Programming', label: 'Programming and Software Development', category: 'Programming', ol: 'computer programming', gb: 'programming' },
  { id: 'computer-science', tab: 'Computer Science', label: 'Computer Science', category: 'Computer Science', ol: 'computer science', gb: '"computer science"' },
  { id: 'ai', tab: 'AI & Tech', label: 'Artificial Intelligence and Technology', category: 'Artificial Intelligence', ol: 'artificial intelligence', gb: '"artificial intelligence"' },
  { id: 'business', tab: 'Business', label: 'Business and Management', category: 'Business', ol: 'management', gb: 'business' },
  { id: 'finance', tab: 'Finance', label: 'Finance and Investing', category: 'Finance', ol: 'investments', gb: 'investing' },
  { id: 'startups', tab: 'Startups', label: 'Entrepreneurship', category: 'Entrepreneurship', ol: 'entrepreneurship', gb: 'entrepreneurship' },
  { id: 'science', tab: 'Science & Math', label: 'Science and Mathematics', category: 'Science', ol: 'popular works', gb: 'science', olQuery: 'subject:"science" OR subject:"mathematics"' },
  { id: 'history-philosophy', tab: 'History & Philosophy', label: 'History and Philosophy', category: 'Philosophy', ol: 'philosophy', gb: 'philosophy' },
  { id: 'literature-growth', tab: 'Literature & Growth', label: 'Literature and Personal Development', category: 'Personal Development', ol: 'self-help', gb: '"self-help"' },
];

/** Map free-form subject strings from a catalogue to one of our category labels. */
export function guessCategory(subjects = []) {
  const hay = subjects.map((s) => String(s).toLowerCase());
  let best = null;
  let bestScore = 0;
  for (const c of CATEGORIES) {
    let score = 0;
    for (const kw of c.keywords) {
      for (const s of hay) {
        if (s === kw) score += 3;
        else if (s.includes(kw)) score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best ? best.label : null;
}
