import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import TopBar from './TopBar.jsx';
import SiteFooter from './SiteFooter.jsx';
import ScrollProgress from './ScrollProgress.jsx';
import { OfflineBanner } from './States.jsx';
import { useReducedMotion } from '../hooks/useOnline.js';

const SPOT = '.stat, .auth-card';

export default function Layout() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  // Cursor spotlight on glass cards: sets --mx/--my on the card under the pointer.
  useEffect(() => {
    const onMove = (e) => {
      const el = e.target.closest?.(SPOT);
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <ScrollProgress />
      <TopBar solid />
      <OfflineBanner />
      <main id="main">
        <motion.div
          key={pathname}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
      <SiteFooter />
    </>
  );
}
