import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { lsGet, lsSet } from '../utils/storage.js';

const KEY = 'openshelf:theme'; // 'light' | 'dark' | 'system'
const ThemeContext = createContext(null);

const systemTheme = () => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const resolve = (mode) => (mode === 'system' ? systemTheme() : mode);

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0D0E12' : '#EDEBE6');
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(() => lsGet(KEY, 'system'));
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || resolve(lsGet(KEY, 'system')));

  // Follow the operating system while the mode is "system".
  useEffect(() => {
    if (mode !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => { const t = systemTheme(); apply(t); setTheme(t); };
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [mode]);

  /** Change mode; when an origin point is given, the new theme expands from it as a circle. */
  const setMode = useCallback((next, origin) => {
    const target = resolve(next);
    const run = () => {
      apply(target);
      flushSync(() => { setModeState(next); setTheme(target); });
      lsSet(KEY, next);
    };
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced || !origin || target === document.documentElement.dataset.theme) { run(); return; }
    const t = document.startViewTransition(run);
    t.ready.then(() => {
      const { x, y } = origin;
      const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 850, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
  }, []);

  const toggle = useCallback((e) => {
    const rect = e?.currentTarget?.getBoundingClientRect?.();
    setMode(theme === 'dark' ? 'light' : 'dark', rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null);
  }, [theme, setMode]);

  const value = useMemo(() => ({ mode, theme, setMode, toggle }), [mode, theme, setMode, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
