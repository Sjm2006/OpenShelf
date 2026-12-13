import { Link } from 'react-router-dom';
import Reveal from '../components/Reveal.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="page flex flex-col items-start gap-6" style={{ minHeight: '70vh', justifyContent: 'center' }}>
      <Reveal><p className="lbl m-0 text-cobalt">Error 404</p></Reveal>
      <Reveal><h1 className="h-serif m-0 t-display">Not on the shelf.</h1></Reveal>
      <Reveal delay={0.1}><p className="lede m-0 max-w-[46ch]">That page doesn&rsquo;t exist, or the book has been moved. Try the shelf or search the catalogues.</p></Reveal>
      <div className="flex flex-wrap gap-2">
        <Link to="/" className="btn btn-primary btn-lg">Back to the shelf</Link>
        <Link to="/explore" className="btn btn-lg">Explore books</Link>
      </div>
    </div>
  );
}
