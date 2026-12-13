import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';

const SOURCES = [
  ['Open Library', 'https://openlibrary.org', 'Search, covers, subjects and public-domain scans hosted by the Internet Archive. Open Library is a project of the Internet Archive.'],
  ['Google Books', 'https://books.google.com', 'Descriptions, covers and publication details, with full view only for public-domain volumes and limited previews otherwise.'],
  ['Project Gutenberg (via Gutendex)', 'https://www.gutenberg.org', 'Free public-domain ebooks. Gutendex is an unofficial JSON API for the Project Gutenberg catalogue.'],
];

export default function About() {
  usePageTitle('About');
  const mail = import.meta.env.VITE_CONTACT_EMAIL;
  return (
    <div className="page">
      <PageHeader kicker="About OpenShelf" title="A shelf for every free book" />
      <div className="mt-10 grid max-w-[900px] gap-8 lede">
        <p className="m-0">OpenShelf is a free digital library interface. It searches three public catalogues from your browser, shows real covers and details, and lets you read the books that are legally free, with your place and bookmarks kept on your own device.</p>
        <p className="m-0"><strong className="font-semibold">We label availability honestly.</strong> “Free full text” means the whole book can be read. “Preview only” means the provider shows selected pages. “Borrow only” and “No free online edition” link out to the provider. A preview is never presented as a complete book.</p>
      </div>
      <h2 className="h-serif mb-6 mt-14 t-section">Sources &amp; attribution</h2>
      <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
        {SOURCES.map(([n, u, d]) => (
          <li key={n} className="panel"><a href={u} target="_blank" rel="noopener noreferrer" className="font-serif text-[22px]">{n}</a><p className="mb-0 mt-3 text-[14px] leading-[1.5] text-muted">{d}</p></li>
        ))}
      </ul>
      <h2 className="h-serif mb-4 mt-14 t-section">Good to know</h2>
      <ul className="m-0 grid max-w-[760px] gap-3 pl-5 text-[15px] leading-[1.6]">
        <li>Accounts are handled by Firebase Authentication. Your library, progress and bookmarks stay in this browser and do not sync between devices.</li>
        <li>Public-domain status depends on country. Project Gutenberg titles are public domain in the USA.</li>
        <li>Some providers block in-browser PDF or frame access. Where that happens OpenShelf offers an “Original source” link.</li>
        <li>If every catalogue is unreachable, a small bundled sample of public-domain titles is shown and clearly labelled.</li>
      </ul>
      <div className="mt-10 flex flex-wrap gap-2"><Link to="/explore" className="btn btn-primary btn-lg">Explore books</Link>{mail && <a href={`mailto:${mail}`} className="btn btn-lg">Contact</a>}</div>
    </div>
  );
}
