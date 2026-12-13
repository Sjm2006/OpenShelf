import { useRef } from 'react';

/** 3D tilt + moving glare that follows the pointer. Wrap any block (used for the book cover). */
export default function Tilt({ children, max = 11, className = '', floor = true }) {
  const inner = useRef(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const move = (e) => {
    if (reduced) return;
    const el = inner.current;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateY(${((x - 0.5) * 2 * max).toFixed(2)}deg) rotateX(${((0.5 - y) * 2 * max).toFixed(2)}deg) translateZ(14px)`;
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
  };
  const leave = () => { if (inner.current) inner.current.style.transform = ''; };

  return (
    <div className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave}>
      <div className="tilt-in" ref={inner}>
        {children}
        <span className="tilt-glare" aria-hidden="true" />
      </div>
      {floor && <div className="tilt-floor" aria-hidden="true" />}
    </div>
  );
}
