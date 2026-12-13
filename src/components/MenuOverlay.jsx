import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext.jsx';
import { useReducedMotion } from '../hooks/useOnline.js';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const LINKS = [
  ['/', 'Shelf'],
  ['/home', 'My dashboard'],
  ['/explore', 'Explore books'],
  ['/categories', 'Categories'],
  ['/library', 'My library'],
  ['/history', 'Reading history'],
  ['/profile', 'Profile'],
  ['/about', 'About OpenShelf'],
];

export default function MenuOverlay({ onClose }) {
  const { user, signOut } = useAuth();
  const reduce = useReducedMotion();
  const loc = useLocation();
  const first = useRef(null);

  useEffect(() => { onClose(); /* close on navigation */ }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    first.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="Site menu" style={{ position: 'fixed', inset: 0, zIndex: 36, background: 'var(--paper)', overflowY: 'auto' }}>
      <div className="topbar">
        <div className="l">
          <button type="button" className="btn btn-sm" onClick={onClose} ref={first}>Close</button>
        </div>
        <Logo />
        <div className="r"><ThemeToggle /></div>
      </div>
      <nav aria-label="Primary" style={{ padding: '120px max(24px,7vw) 60px', display: 'grid', gap: 6 }}>
        {LINKS.map(([to, label], i) => (
          <div key={to} className="menu-link-wrap" style={{ overflow: 'hidden' }}>
            <motion.div
              initial={reduce ? false : { y: '110%' }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0.001 : 0.8, delay: reduce ? 0 : 0.05 * i, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Link to={to} className="menu-link">{label}</Link>
            </motion.div>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 28 }}>
          {user ? (
            <button type="button" className="btn btn-lg" onClick={() => { signOut(); onClose(); }}>Sign out ({user.name.split(' ')[0]})</button>
          ) : (
            <>
              <Link to="/signin" className="btn btn-lg">Sign in</Link>
              <Link to="/signup" className="btn btn-primary btn-lg">Create account</Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
