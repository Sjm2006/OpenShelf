import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { enrichBook } from '../api/catalogue.js';
import { PROVIDER, authorLine, bookPath, readPath, truncate, yearText, SHORT_LEVEL } from '../api/normalize.js';
import { palette, shortTitle, spineAuthor, wrapLines } from '../utils/spine.js';
import { cursorBus } from '../utils/cursorBus.js';
import AvailabilityBadge from './AvailabilityBadge.jsx';
import ProviderLink from './ProviderLink.jsx';
import Logo from './Logo.jsx';

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const EASE_SHEET = 'cubic-bezier(.76,0,.18,1)';
const TILT_Z = -4.5;
const smooth = (x) => x * x * (3 - 2 * x);
const Bstep = (r) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
const mod = (a, n) => ((a % n) + n) % n;

const BLOBS = [
  [150, 330, 0], [340, 600, 120], [250, 120, 220], [90, 760, 300], [400, 250, 360], [260, 860, 420], [230, 470, 180],
];

const Tape = memo(function Tape({ book, v, i }) {
  const c = palette(book);
  const t = shortTitle(book.title, 44);
  return (
    <div className="tape" data-v={v} data-i={i}>
      <div className="face sp" style={{ '--bg': c.bg, '--fg': c.fg }}>
        <div className="sp-in">
          <span className="sp-mark" />
          <h3 className={`sp-title${t.length > 24 ? ' long' : ''}`}>{t}</h3>
          <span className="sp-author">{spineAuthor(book)}</span>
          <span className="sp-tag">{SHORT_LEVEL[book.availability?.level] || 'Info'}</span>
        </div>
      </div>
      <div className="face cv" style={{ '--bg': c.bg, '--fg': c.fg }}>
        <div className="cv-fallback">
          <i>{authorLine(book, 1)}</i>
          <b>{shortTitle(book.title, 60)}</b>
          <i>OpenShelf</i>
        </div>
        <div className="cv-img" data-src={book.cover || ''} />
      </div>
    </div>
  );
});

export default function ShelfHero({ books, chrome, notice, onOpenChange }) {
  const navigate = useNavigate();
  const { user, pendingUser } = useAuth();
  const lib = useLibrary();
  const N = books.length;
  const COPIES = N >= 12 ? 3 : N >= 7 ? 5 : 7;
  const total = N * COPIES;
  const startIndex = Math.min(1, N - 1);

  const tabs = useMemo(() => [...new Set(books.map((b) => b.shelfTab).filter(Boolean))], [books]);
  const [activeIdx, setActiveIdx] = useState(startIndex);
  const [open, setOpen] = useState(false);
  const [detailBook, setDetailBook] = useState(null);

  const tapes = useMemo(() => Array.from({ length: total }, (_, v) => ({ v, i: v % N })), [total, N]);

  const refs = {
    shelf: useRef(null), stage: useRef(null), probe: useRef(null), play: useRef(null), dlg: useRef(null),
    capTitle: useRef(null), capSub: useRef(null), capYear: useRef(null), tabsIn: useRef(null), tabsBox: useRef(null), ind: useRef(null),
    closeBtn: useRef(null), posterImg: useRef(null),
  };
  const blobRefs = useRef([]);
  const api = useRef({});
  const enriched = useRef(new Map());
  const detailRef = useRef(null);
  detailRef.current = detailBook;

  // Enrich the settled book in the background so the detail sheet opens with a description.
  useEffect(() => {
    const b = books[activeIdx];
    if (!b || enriched.current.has(b.id)) return undefined;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      enrichBook(b, { signal: ctrl.signal }).then((e) => enriched.current.set(b.id, e)).catch(() => {});
    }, 700);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [activeIdx, books]);

  // ------------------------------------------------------------------ engine
  useEffect(() => {
    const el = refs;
    const shelf = el.shelf.current;
    const stage = el.stage.current;
    const tapeEls = [...stage.children];
    const spEls = tapeEls.map((t) => t.querySelector('.sp'));
    const cvEls = tapeEls.map((t) => t.querySelector('.cv'));
    const imgEls = tapeEls.map((t) => t.querySelector('.cv-img'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let H = 0; let ws = 0; let d = 0; let gap = 0; let W = window.innerWidth; let cy = window.innerHeight / 2;
    const st = {
      s: Math.floor(COPIES / 2) * N + startIndex, T: 0, hover: -1, active: -1,
      mx: W / 2, my: cy, tiltX: 0, tiltY: 0, onCover: false, isOpen: false, down: false, dragging: false, x0: 0, T0: 0,
      suppress: false, wheelT: 0, pointerIn: false,
    };
    st.T = st.s;
    const lift = new Float32Array(total);
    const vis = new Int8Array(total).fill(-1);
    const loaded = new Uint8Array(total);

    const measure = () => {
      const probe = el.probe.current;
      probe.style.height = 'var(--H)';
      H = probe.getBoundingClientRect().height || 400;
      ws = (H * 142) / 840;
      d = H * 0.66;
      gap = H * 0.03;
      W = window.innerWidth;
      cy = window.innerHeight / 2;
      stage.style.setProperty('--ws', `${ws}px`);
      stage.style.setProperty('--d', `${d}px`);
    };
    measure();

    const F = (r) => r * (ws + gap) + (d - ws + 1.6 * gap) * Bstep(r);
    const wrap = (x) => {
      let r = mod(x, total);
      if (r >= total / 2) r -= total;
      return r;
    };

    // Geometry-based hit test (browsers hit-test 3D-transformed faces unreliably).
    const tapeAt = (px, py) => {
      if (Math.abs(py - cy) > H / 2 + 6) return -1;
      let best = -1; let bd = 1e9;
      for (let v = 0; v < total; v += 1) {
        const r = wrap(v - st.s);
        const hw = (Math.abs(r) < 0.5 ? d : ws) / 2 + gap / 2;
        const dx = Math.abs(px - (W / 2 + F(r)));
        if (dx <= hw && dx < bd) { bd = dx; best = v; }
      }
      return best;
    };

    // ---- caption (mask slide, never an opacity fade)
    const swapLine = (mask, text, dir, instant) => {
      const span = document.createElement('span');
      span.textContent = text;
      mask.appendChild(span);
      if (instant || reduced) {
        [...mask.children].slice(0, -1).forEach((c) => c.remove());
        return;
      }
      span.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'translateY(0)' }], { duration: 650, easing: EASE, fill: 'both' });
      [...mask.children].forEach((c) => {
        if (c === span || c.dataset.leaving) return;
        c.dataset.leaving = '1';
        const cur = getComputedStyle(c).transform;
        const a = c.animate([{ transform: cur === 'none' ? 'translateY(0)' : cur }, { transform: `translateY(${-dir * 105}%)` }], { duration: 650, easing: EASE, fill: 'both' });
        a.onfinish = () => c.remove();
      });
    };
    const setActive = (idx, dir, instant) => {
      const b = books[idx];
      swapLine(el.capTitle.current, shortTitle(b.title, 52), dir, instant);
      swapLine(el.capSub.current, authorLine(b, 2), dir, instant);
      swapLine(el.capYear.current, `${yearText(b)} / ${b.availability?.label || ''}`, dir, instant);
      st.active = idx;
      setActiveIdx(idx);
    };
    setActive(startIndex, 1, true);

    // ---- cover bounds & detail sheet
    const activeV = () => {
      let best = 0; let bd = 1e9;
      for (let v = 0; v < total; v += 1) {
        const dd = Math.abs(wrap(v - st.s));
        if (dd < bd) { bd = dd; best = v; }
      }
      return best;
    };
    const coverRect = () => cvEls[activeV()].getBoundingClientRect();
    const insetFor = (r, radius) => `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round ${radius}px)`;

    let sheetAnim = null;
    let inkRaf = 0;

    const runInk = (t0) => {
      cancelAnimationFrame(inkRaf);
      const tick = (now) => {
        let done = true;
        blobRefs.current.forEach((c, k) => {
          if (!c) return;
          const p = Math.min(1, Math.max(0, (now - t0 - BLOBS[k][2]) / 1250));
          if (p < 1) done = false;
          c.setAttribute('r', String(760 * (1 - (1 - p) ** 3)));
        });
        if (!done) inkRaf = requestAnimationFrame(tick);
      };
      inkRaf = requestAnimationFrame(tick);
    };

    const openDetail = () => {
      if (st.isOpen || !books.length) return;
      st.T = Math.round(st.T);
      st.s = st.T;
      const idx = mod(st.T, N);
      const base = books[idx];
      const bk = enriched.current.get(base.id) || base;
      st.isOpen = true;
      cursorBus.cover = false;
      flushSync(() => {
        setDetailBook(bk);
        setOpen(true);
      });
      onOpenChange?.(true);
      if (!enriched.current.has(base.id)) {
        enrichBook(base).then((e) => {
          enriched.current.set(base.id, e);
          if (detailRef.current?.id === base.id) setDetailBook(e);
        }).catch(() => {});
      }
      // lay the tapes out for the final state before measuring the projected cover
      frame(performance.now(), true);
      const r = coverRect();
      const dlg = el.dlg.current;
      dlg.style.visibility = 'visible';
      dlg.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
      const dur = reduced ? 1 : 1050;
      sheetAnim?.cancel();
      sheetAnim = dlg.animate(
        [{ clipPath: insetFor(r, 3), transform: `rotate(${TILT_Z}deg)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg)' }],
        { duration: dur, easing: EASE_SHEET, fill: 'both' },
      );
      dlg.querySelectorAll('.mline > .mi').forEach((n, k) => {
        n.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], {
          duration: reduced ? 1 : 900, easing: EASE, delay: reduced ? 0 : 620 + k * 75, fill: 'both',
        });
      });
      blobRefs.current.forEach((c) => c && c.setAttribute('r', '0'));
      runInk(reduced ? performance.now() - 5000 : performance.now() + 520);
      requestAnimationFrame(() => el.closeBtn.current?.focus({ preventScroll: true }));
    };

    const closeDetail = () => {
      if (!st.isOpen) return;
      st.isOpen = false;
      const dlg = el.dlg.current;
      const r = coverRect();
      dlg.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
      sheetAnim?.cancel();
      sheetAnim = dlg.animate(
        [{ clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg)' }, { clipPath: insetFor(r, 3), transform: `rotate(${TILT_Z}deg)` }],
        { duration: reduced ? 1 : 850, easing: EASE_SHEET, fill: 'both' },
      );
      sheetAnim.onfinish = () => {
        dlg.style.visibility = 'hidden';
        sheetAnim?.cancel();
        sheetAnim = null;
        dlg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        cancelAnimationFrame(inkRaf);
        flushSync(() => setOpen(false));
        onOpenChange?.(false);
      };
    };

    // ---- navigation
    const goTo = (T) => { st.T = T; };
    const step = (n) => { if (!st.isOpen) goTo(Math.round(st.T) + n); };
    const jumpToTab = (tab) => {
      if (st.isOpen) return;
      const target = tab == null ? 0 : books.findIndex((b) => b.shelfTab === tab);
      if (target < 0) return;
      const cur = mod(Math.round(st.T), N);
      let diff = target - cur;
      if (diff > N / 2) diff -= N;
      if (diff < -N / 2) diff += N;
      goTo(Math.round(st.T) + diff);
    };
    api.current = { openDetail, closeDetail, step, jumpToTab };

    // ---- frame loop
    let last = performance.now();
    let raf = 0;
    function frame(now, once) {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!once) {
        const k = reduced ? 1 : st.dragging ? 18 : 5.2;
        st.s += (st.T - st.s) * (1 - Math.exp(-k * dt));
        if (Math.abs(st.T - st.s) < 1e-4) st.s = st.T;
        if (Math.abs(st.s) > total * 1.5) {
          const sh = Math.round(st.s / total) * total;
          st.s -= sh; st.T -= sh;
        }
      }
      const a = mod(Math.round(st.s), N);
      if (a !== st.active) setActive(a, Math.sign(st.T - st.s) || 1, false);

      const nearCover = st.pointerIn && !st.isOpen && Math.abs(st.mx - W / 2) < 0.55 * d && Math.abs(st.my - cy) < 0.55 * H && Math.abs(st.T - st.s) < 0.3;
      st.onCover = nearCover;
      cursorBus.cover = nearCover;
      cursorBus.spine = !st.isOpen && st.hover >= 0 && Math.abs(wrap(st.hover - st.s)) > 0.5;
      // Native cursor affordances (the decorative ring cursor draws its own).
      if (!document.documentElement.classList.contains('has-cursor')) shelf.style.cursor = st.isOpen ? '' : (nearCover || cursorBus.spine) ? 'pointer' : st.dragging ? 'grabbing' : 'grab';
      const tk = 1 - Math.exp(-7 * dt);
      const tyT = nearCover ? ((st.mx - W / 2) / (0.55 * d)) * 9 : ((st.mx - W / 2) / W) * 5;
      const txT = nearCover ? (-(st.my - cy) / (H / 2)) * 6 : 0;
      st.tiltY += (tyT - st.tiltY) * (reduced ? 1 : tk);
      st.tiltX += (txT - st.tiltX) * (reduced ? 1 : tk);

      const lk = reduced ? 1 : 1 - Math.exp(-12 * dt);
      for (let v = 0; v < total; v += 1) {
        const r = wrap(v - st.s);
        const ar = Math.abs(r);
        const x = F(r);
        const t = tapeEls[v];
        if (Math.abs(x) > W / 2 + 1.5 * d) {
          if (vis[v] !== 0) { t.style.visibility = 'hidden'; vis[v] = 0; }
          continue;
        }
        if (vis[v] !== 1) { t.style.visibility = 'visible'; vis[v] = 1; }
        if (!loaded[v] && ar < 3.5) {
          const u = imgEls[v].dataset.src;
          if (u) imgEls[v].style.backgroundImage = `url("${u}")`;
          loaded[v] = 1;
        }
        const o = smooth(Math.max(0, 1 - ar));
        const tgt = st.hover === v && ar > 0.5 ? 1 : 0;
        lift[v] += (tgt - lift[v]) * lk;
        const ry = -90 * o + st.tiltY * o;
        const rx = st.tiltX * o;
        const rz = TILT_Z * o;
        const tz = o * 0.2 * H;
        const ty = -o * 0.025 * H - lift[v] * 0.045 * H;
        t.style.transform = `translate3d(${x.toFixed(2)}px,${ty.toFixed(2)}px,${tz.toFixed(2)}px) rotateZ(${rz.toFixed(3)}deg) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`;
        t.style.zIndex = String(Math.round(100 - ar * 4));
        t.dataset.o = ar < 0.5 ? '1' : '0';
        spEls[v].style.setProperty('--shade', (o * 0.55).toFixed(3));
        cvEls[v].style.setProperty('--shade', ((1 - o) * 0.5).toFixed(3));
      }

      // play ring
      const p = el.play.current;
      const sc = st.isOpen ? 0 : smooth(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
      p.style.left = `${W / 2 - 0.5 * d - 6}px`;
      p.style.top = `${cy + 0.36 * H}px`;
      p.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)})`;
      p.style.pointerEvents = sc > 0.6 ? 'auto' : 'none';
      p.tabIndex = sc > 0.6 ? 0 : -1;
      if (!once) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    // ---- input
    const onLeave = () => { st.hover = -1; };
    const onClick = (e) => {
      if (st.suppress) return;
      if (st.isOpen) return;
      const v = tapeAt(e.clientX, e.clientY);
      if (v < 0) return;
      if (Math.abs(wrap(v - st.s)) < 0.5) openDetail();
      else goTo(Math.round(st.T + wrap(v - st.T)));
    };
    const onDown = (e) => {
      if (st.isOpen || (e.pointerType === 'mouse' && e.button !== 0)) return;
      st.down = true; st.dragging = false; st.x0 = e.clientX; st.T0 = st.T;
    };
    const onMove = (e) => {
      st.mx = e.clientX; st.my = e.clientY; st.pointerIn = true;
      st.hover = !st.isOpen && e.target.closest?.('.shelf') ? tapeAt(e.clientX, e.clientY) : -1;
      if (!st.down) return;
      const dx = e.clientX - st.x0;
      if (!st.dragging && Math.abs(dx) > 5) st.dragging = true;
      if (st.dragging) st.T = st.T0 - dx / (ws + gap);
    };
    const onUp = () => {
      if (!st.down) return;
      st.down = false;
      if (st.dragging) {
        st.dragging = false;
        st.T = Math.round(st.T);
        st.suppress = true;
        setTimeout(() => { st.suppress = false; }, 0);
      }
    };
    const onWheel = (e) => {
      if (st.isOpen || e.target.closest?.('.menu-overlay')) return;
      let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) delta *= 16;
      st.T += (delta / (ws + gap)) * 0.5;
      clearTimeout(st.wheelT);
      st.wheelT = setTimeout(() => { st.T = Math.round(st.T); }, 160);
    };
    const onKey = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { step(-1); }
      else if (e.key === 'ArrowRight') { step(1); }
      else if (e.key === 'Escape') { closeDetail(); }
      else if (e.key === 'Enter' && document.activeElement === document.body) { openDetail(); }
    };
    const onResize = () => measure();
    const onLeaveWin = () => { st.pointerIn = false; };

    shelf.addEventListener('pointerleave', onLeave);
    shelf.addEventListener('click', onClick);
    shelf.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.documentElement.addEventListener('pointerleave', onLeaveWin);
    document.documentElement.classList.add('no-scroll');

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(inkRaf);
      clearTimeout(st.wheelT);
      sheetAnim?.cancel();
      cursorBus.cover = false;
        shelf.removeEventListener('pointerleave', onLeave);
      shelf.removeEventListener('click', onClick);
      shelf.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.documentElement.removeEventListener('pointerleave', onLeaveWin);
      document.documentElement.classList.remove('no-scroll');
      if (st.isOpen) onOpenChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books]);

  // ------------------------------------------------------------------ tab indicator
  const activeTab = books[activeIdx]?.shelfTab;
  const tabList = ['All', ...tabs];
  useEffect(() => {
    const box = refs.tabsIn.current;
    const ind = refs.ind.current;
    if (!box || !ind) return undefined;
    const apply = () => {
      const btn = box.querySelector('.tab.on');
      if (!btn) { ind.style.width = '0px'; return; }
      ind.style.width = `${btn.offsetWidth}px`;
      ind.style.transform = `translateX(${btn.offsetLeft}px)`;
      const sc = refs.tabsBox.current;
      if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollTo({ left: btn.offsetLeft - sc.clientWidth / 2 + btn.offsetWidth / 2, behavior: 'smooth' });
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, tabs.length]);

  // ------------------------------------------------------------------ detail actions
  const requireAuth = useCallback(
    (fn) => () => {
      if (!user) navigate(pendingUser ? '/verify-email' : '/signin', { state: { from: '/', message: 'Sign in to add books to your library.' } });
      else fn();
    },
    [user, pendingUser, navigate],
  );

  const db = detailBook;
  const aspect = db?.coverW && db?.coverH ? Math.min(0.85, Math.max(0.5, db.coverW / db.coverH)) : 0.66;
  const PW = Math.round(900 * aspect);
  const hasRead = db?.readOptions?.length > 0 && ['full', 'preview'].includes(db.availability?.level);
  const readLabel = db?.availability?.level === 'full' ? 'Read book' : 'Read preview';
  const pal = db ? palette(db) : { bg: '#1F3FB0', fg: '#fff' };
  const prov = db ? (PROVIDER[db.source] || '') : '';

  return (
    <>
      <div inert={open ? '' : undefined} aria-hidden={open ? 'true' : undefined}>
        {chrome}
        <nav className="tabs" aria-label="Categories" ref={refs.tabsBox}>
          <div className="tabs-in" ref={refs.tabsIn}>
            <span className="tab-ind" ref={refs.ind} aria-hidden="true" />
            {tabList.map((t, i) => (
              <button
                key={t}
                type="button"
                className={`tab${i > 0 && t === activeTab ? ' on' : ''}`}
                aria-current={i > 0 && t === activeTab ? 'true' : undefined}
                onClick={() => api.current.jumpToTab(i === 0 ? null : t)}
              >
                {t}
              </button>
            ))}
          </div>
        </nav>

        <section className="shelf" aria-label="Book shelf" ref={refs.shelf}>
          <div className="stage" ref={refs.stage} aria-hidden="true">
            {tapes.map((t) => (
              <Tape key={t.v} book={books[t.i]} v={t.v} i={t.i} />
            ))}
          </div>
        </section>
        <div ref={refs.probe} style={{ position: 'fixed', left: -9999, top: 0, width: 1, visibility: 'hidden' }} aria-hidden="true" />

        <button type="button" className="play" ref={refs.play} aria-label="Open book" onClick={() => api.current.openDetail()}>
          <BookOpen size={17} strokeWidth={1.4} />
        </button>

        <div className="caption" aria-hidden="true">
          <div className="cap-mask cap-title" ref={refs.capTitle} />
          <div className="cap-mask cap-sub" ref={refs.capSub} />
          <div className="cap-mask cap-year" ref={refs.capYear} />
        </div>
        <p className="sr-only" aria-live="polite">
          {books[activeIdx] ? `${books[activeIdx].title} by ${authorLine(books[activeIdx])}, ${yearText(books[activeIdx])}. ${books[activeIdx].availability?.label}.` : ''}
        </p>

        <button type="button" className="arrow l" aria-label="Previous book" onClick={() => api.current.step(-1)}>
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M5 1 L1 5 L5 9 M1 5 H17" /></svg>
        </button>
        <button type="button" className="arrow r" aria-label="Next book" onClick={() => api.current.step(1)}>
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M13 1 L17 5 L13 9 M17 5 H1" /></svg>
        </button>
        {notice}
      </div>

      <div className="detail" ref={refs.dlg} role="dialog" aria-modal="true" aria-label={db ? `${db.title}: details` : 'Book details'}>
        <button type="button" className="btn btn-sm d-close" ref={refs.closeBtn} onClick={() => api.current.closeDetail()}>Close</button>
        <div className="d-logo"><Logo /></div>
        {db && (
          <>
            <div className="d-left">
              <div className="mline"><div className="mi lbl d-sub">{authorLine(db, 3)}</div></div>
              <div className="mline"><h2 className="mi d-title">{db.title}</h2></div>
              <div className="mline">
                <div className="mi lbl d-meta">{[yearText(db), db.category, db.pages ? `${db.pages} pages` : null].filter(Boolean).join(' / ')}</div>
              </div>
              <div className="mline">
                <div className="mi" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <AvailabilityBadge availability={db.availability} />
                  <span className="lbl muted" style={{ letterSpacing: '.05em', textTransform: 'none', fontWeight: 500, fontSize: 12 }}>{db.availability?.provider}</span>
                </div>
              </div>
              <div className="mline">
                <p className="mi d-desc">
                  {db.description
                    ? truncate(db.description, 620)
                    : enriched.current.has(db.id)
                      ? 'None of the catalogues provides a description for this edition.'
                      : 'Loading description…'}
                </p>
              </div>
              <div className="mline"><div className="mi d-credit">Catalogue record from {prov}.{db.isSample ? ' Bundled sample entry.' : ''}</div></div>
              <div className="mline">
                <div className="mi d-actions">
                  {hasRead ? (
                    <Link to={readPath(db)} className="btn btn-tonal btn-lg">{readLabel}</Link>
                  ) : (
                    <ProviderLink book={db} className="btn btn-tonal btn-lg" href={db.sourceUrl}>Open at {db.availability?.provider || prov}</ProviderLink>
                  )}
                  <button
                    type="button"
                    className="btn btn-lg"
                    aria-pressed={lib.isSaved(db.id)}
                    onClick={requireAuth(() => lib.toggleSaved(db))}
                  >
                    {lib.isSaved(db.id) ? 'In my library' : 'Add to my library'}
                  </button>
                  <Link to={bookPath(db)} className="btn btn-lg">Full details</Link>
                </div>
              </div>
            </div>
            <div className="d-right">
              <div className="poster" aria-hidden="true">
                <svg viewBox={`0 0 ${PW} 900`} xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <filter id="osink" filterUnits="userSpaceOnUse" x={-200} y={-200} width={PW + 400} height={1300}>
                      <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="3" seed="7" result="n" />
                      <feDisplacementMap in="SourceGraphic" in2="n" scale="120" xChannelSelector="R" yChannelSelector="G" />
                    </filter>
                    <mask id="osmask" maskUnits="userSpaceOnUse" x={-200} y={-200} width={PW + 400} height={1300}>
                      <g filter="url(#osink)" fill="#fff">
                        {BLOBS.map(([cx, cyy], k) => (
                          <circle key={k} ref={(n) => { blobRefs.current[k] = n; }} cx={(cx * PW) / 474} cy={cyy} r="0" />
                        ))}
                      </g>
                    </mask>
                    <clipPath id="osclip"><rect width={PW} height="900" /></clipPath>
                  </defs>
                  <g mask="url(#osmask)">
                    <g clipPath="url(#osclip)">
                      <rect width={PW} height="900" fill={pal.bg} />
                      {wrapLines(db.title, 14).map((ln, k) => (
                        <text key={k} x={PW / 2} y={300 + k * 70} textAnchor="middle" fontSize="54" fill={pal.fg} style={{ fontFamily: 'var(--serif)' }}>{ln}</text>
                      ))}
                      {db.cover && <image ref={refs.posterImg} href={db.cover} x="0" y="0" width={PW} height="900" preserveAspectRatio="xMidYMid slice" />}
                    </g>
                  </g>
                </svg>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
