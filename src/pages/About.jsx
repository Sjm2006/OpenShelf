import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';

const PURPOSE = [
  ['Easier discovery', 'Find your next book through search, categories and honest availability labels.'],
  ['Continuous learning', 'Encourage a steady reading habit across the subjects you care about.'],
  ['Broad exploration', 'Move between subjects and access books across many categories.'],
  ['Comfortable reading', 'A calm, focused place to read, wherever you pick the book up.'],
];

const TOPICS = [
  ['Technology', 'technology'],
  ['Programming', 'programming'],
  ['Computer Science', 'computer-science'],
  ['Artificial Intelligence', 'artificial-intelligence'],
  ['Business', 'business'],
  ['Management', 'management'],
  ['Entrepreneurship', 'entrepreneurship'],
  ['Science', 'science'],
  ['Literature', 'literature'],
  ['Personal Development', 'personal-development'],
];

const EXPERIENCE = [
  ['Discover', 'Browse books from many categories, or search by title and author.'],
  ['Preview', 'See which books are free to read and which offer a preview.'],
  ['Read', 'Open supported books and read them right here on OpenShelf.'],
  ['Organise', 'Save books and favourites to a personal reading library.'],
  ['Track', 'Your place is remembered, with bookmarks and a reading history.'],
  ['Settle in', 'A clean reading interface in light or dark appearance.'],
];

function Heading({ kicker, children }) {
  return (
    <div className="about-head">
      <p className="page-kicker">{kicker}</p>
      <h2 className="h-serif t-section m-0">{children}</h2>
    </div>
  );
}

export default function About() {
  usePageTitle('About');
  const mail = import.meta.env.VITE_CONTACT_EMAIL;
  return (
    <div className="page about">
      <PageHeader kicker="About OpenShelf" title="Where discovering and reading meet">
        <p className="lede m-0 max-w-[62ch]">
          OpenShelf is a modern digital reading platform that brings book discovery and reading together in one convenient experience.
        </p>
      </PageHeader>

      <section className="about-sec" aria-labelledby="ab-purpose">
        <Heading kicker="Our purpose"><span id="ab-purpose">Reading, made easier to begin</span></Heading>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
          {PURPOSE.map(([t, d]) => (
            <li key={t} className="panel about-card">
              <h3 className="panel-title">{t}</h3>
              <p className="m-0 text-[15px] leading-[1.6] text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="about-sec" aria-labelledby="ab-explore">
        <Heading kicker="What readers can explore"><span id="ab-explore">Subjects for curious minds</span></Heading>
        <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0">
          {TOPICS.map(([label, id]) => (
            <li key={id}><Link to={`/explore?category=${id}`} className="about-chip">{label}</Link></li>
          ))}
        </ul>
      </section>

      <section className="about-sec" aria-labelledby="ab-exp">
        <Heading kicker="The reading experience"><span id="ab-exp">Everything you need to keep reading</span></Heading>
        <ol className="about-steps m-0 grid list-none gap-x-10 gap-y-6 p-0 md:grid-cols-2">
          {EXPERIENCE.map(([t, d], i) => (
            <li key={t}>
              <span className="about-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="m-0 font-serif text-[21px] font-normal">{t}</h3>
                <p className="m-0 mt-1 text-[15px] leading-[1.6] text-muted">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="about-sec" aria-labelledby="ab-vision">
        <Heading kicker="Our vision"><span id="ab-vision">Knowledge within everyone’s reach</span></Heading>
        <p className="lede m-0 max-w-[62ch]">
          We believe reading and learning should be accessible to everyone. OpenShelf exists to make good books easier to find, easier to open and easier to return to.
        </p>
      </section>

      <section className="about-close panel" aria-labelledby="ab-close">
        <h2 id="ab-close" className="h-serif t-section m-0">Your next book is waiting.</h2>
        <p className="lede mb-0 mt-3 max-w-[52ch]">Explore the shelves, choose a subject and start reading today.</p>
        <div className="mt-7 flex flex-wrap gap-2">
          <Link to="/explore" className="btn btn-primary btn-lg">Explore books</Link>
          <Link to="/categories" className="btn btn-lg">Browse categories</Link>
          {mail && <a href={`mailto:${mail}`} className="btn btn-lg">Contact</a>}
        </div>
      </section>
    </div>
  );
}
