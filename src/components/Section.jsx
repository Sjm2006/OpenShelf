import { Link } from 'react-router-dom';
import Reveal from './Reveal.jsx';

export default function Section({ title, kicker, to, toLabel = 'View all', children, className = '' }) {
  return (
    <section className={`mt-14 ${className}`} aria-label={title}>
      <div className="mb-6 flex items-end justify-between gap-4 border-t border-ink/15 pt-6">
        <div>
          {kicker && <p className="kicker m-0 mb-2">{kicker}</p>}
          <Reveal><h2 className="h-serif m-0 t-section">{title}</h2></Reveal>
        </div>
        {to && <Link to={to} className="btn btn-sm shrink-0">{toLabel}</Link>}
      </div>
      {children}
    </section>
  );
}
