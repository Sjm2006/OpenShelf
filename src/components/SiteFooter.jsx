import { Link } from 'react-router-dom';
import ShelfBand from './ShelfBand.jsx';

export default function SiteFooter() {
  return (
    <>
      <ShelfBand />
      <footer className="site-footer">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 pb-8 pt-16 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
          <div>
            <p className="h-serif m-0 t-section" style={{ color: 'var(--paper)' }}>OpenShelf</p>
            <p className="lede mt-3 max-w-[34ch]" style={{ color: 'rgba(237,235,230,.72)' }}>
              One shelf for the world’s free books. Discover, read and keep your place, all in your browser.
            </p>
          </div>
          <nav className="col" aria-label="Discover">
            <h3 className="lbl">Discover</h3>
            <Link to="/">The shelf</Link><Link to="/explore">Explore books</Link><Link to="/categories">Categories</Link>
          </nav>
          <nav className="col" aria-label="Your library">
            <h3 className="lbl">Your library</h3>
            <Link to="/home">Dashboard</Link><Link to="/library">My library</Link><Link to="/history">Reading history</Link><Link to="/profile">Profile</Link>
          </nav>
          <nav className="col" aria-label="Sources">
            <h3 className="lbl">Data from</h3>
            <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a>
            <a href="https://books.google.com" target="_blank" rel="noopener noreferrer">Google Books</a>
            <a href="https://www.gutenberg.org" target="_blank" rel="noopener noreferrer">Project Gutenberg</a>
            <Link to="/about">About &amp; sources</Link>
          </nav>
        </div>
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 border-t px-5 py-5 md:px-8" style={{ borderColor: 'rgba(237,235,230,.16)' }}>
          <p className="lbl m-0" style={{ color: 'rgba(237,235,230,.6)' }}>© OpenShelf. A free library interface.</p>
          <p className="lbl m-0" style={{ color: 'rgba(237,235,230,.6)' }}>Reading data stays on this device.</p>
        </div>
      </footer>
    </>
  );
}
