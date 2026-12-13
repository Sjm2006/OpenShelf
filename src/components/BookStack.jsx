import { useEffect, useRef } from 'react';

// Decorative only: subject names on spines, and a typeset OpenShelf cover. These are not catalogue books.
const SPINES = [
  ['Philosophy', '#141414', '#EDEBE6', 262], ['Fiction', '#C8412B', '#F4F2ED', 296], ['Science', '#E4DCC8', '#141414', 280],
  ['History', '#2F4A3A', '#EDEBE6', 312],
];
const SPINES_R = [
  ['Poetry', '#6B2230', '#F1E6D6', 286], ['Mathematics', '#C9A24A', '#141414', 304], ['Economics', '#3B4A6B', '#F1EEE6', 270],
];

const Sp = ([t, bg, fg, h]) => (
  <div key={t} className="sk" style={{ height: h, '--bg': bg, '--fg': fg }}><span>{t}</span></div>
);

export default function BookStack({ panelRef }) {
  const inner = useRef(null);
  useEffect(() => {
    const panel = panelRef?.current;
    const el = inner.current;
    if (!panel || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const move = (e) => {
      const r = panel.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      el.style.setProperty('--ry', `${-16 + x * 14}deg`);
      el.style.setProperty('--rx', `${6 - y * 8}deg`);
    };
    const leave = () => { el.style.setProperty('--ry', '-16deg'); el.style.setProperty('--rx', '6deg'); };
    panel.addEventListener('pointermove', move);
    panel.addEventListener('pointerleave', leave);
    return () => { panel.removeEventListener('pointermove', move); panel.removeEventListener('pointerleave', leave); };
  }, [panelRef]);

  return (
    <div className="stack3d" aria-hidden="true">
      <div className="stack-in" ref={inner}>
        {SPINES.map(Sp)}
        <div className="hero-book">
          <span className="lbl" style={{ fontSize: 9 }}>A free shelf</span>
          <span className="t">Every book, one shelf.</span>
          <div className="art"><i style={{ background: '#1F3FB0' }} /><i style={{ background: '#C8412B' }} /></div>
          <span className="badge lbl" style={{ fontSize: 9 }}>OpenShelf</span>
        </div>
        {SPINES_R.map(Sp)}
      </div>
      <div className="stack-floor" />
    </div>
  );
}
