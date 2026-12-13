import { useEffect, useRef } from 'react';
import { cursorBus } from '../utils/cursorBus.js';
import { useLibrary } from '../context/LibraryContext.jsx';

const BTN = 'a, button, [role="button"], input, select, textarea, label, summary';

export default function Cursor() {
  const { prefs } = useLibrary();
  const root = useRef(null);
  const enabled = prefs.fancyCursor;

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    const html = document.documentElement;
    if (!fine || !enabled) {
      html.classList.remove('has-cursor');
      return undefined;
    }
    html.classList.add('has-cursor');
    const el = root.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tx = window.innerWidth / 2; let ty = window.innerHeight / 2; let cx = tx; let cy = ty;
    let target = null; let cls = ''; let raf = 0; let last = performance.now();

    const move = (e) => { tx = e.clientX; ty = e.clientY; target = e.target; };
    const over = (e) => { target = e.target; };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = reduced ? 1 : 1 - Math.exp(-16 * dt);
      cx += (tx - cx) * k; cy += (ty - cy) * k;
      el.style.transform = `translate3d(${cx}px,${cy}px,0)`;

      let next = '';
      const t = target?.closest ? target : null;
      const inDetail = !!t?.closest('.detail');
      if (cursorBus.cover && !inDetail) next = 'open';
      else if (t?.closest(BTN)) next = 'btn';
      else if (cursorBus.spine && !inDetail) next = 'spine';
      if (next !== cls) {
        el.className = `cursor${next ? ` ${next}` : ''}`;
        cls = next;
      }
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerover', over);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerover', over);
      html.classList.remove('has-cursor');
    };
  }, [enabled]);

  return (
    <div className="cursor" ref={root} aria-hidden="true">
      <div className="ring" />
      <div className="dot" />
      <div className="txt">OPEN</div>
    </div>
  );
}
