import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { lsGet, lsSet } from '../utils/storage.js';
import { snapshot } from '../api/normalize.js';

// Everything a reader keeps lives under one LocalStorage key per local account
// ("openshelf:data:<userId>", or "guest" when nobody is signed in), so accounts never see each other's data.
export const DEFAULT_PREFS = { defaultZoom: 100, fancyCursor: false, freeOnly: false };
const emptyData = () => ({ saved: [], favourites: [], history: [], progress: {}, bookmarks: {}, recent: [], prefs: { ...DEFAULT_PREFS } });
const keyFor = (uid) => `openshelf:data:${uid || 'guest'}`;

function load(uid) {
  const d = lsGet(keyFor(uid), null);
  const base = emptyData();
  return d ? { ...base, ...d, prefs: { ...base.prefs, ...(d.prefs || {}) } } : base;
}

const LibraryContext = createContext(null);

export function LibraryProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.id || null;
  const [state, setState] = useState(() => ({ uid, data: load(uid) }));
  const dirty = useRef(false);

  // Reload during render when the account changes, so one account's data is never shown to another.
  if (state.uid !== uid) setState({ uid, data: load(uid) });

  // Persist on change (only after a mutation, never right after a load).
  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    lsSet(keyFor(state.uid), state.data);
  }, [state]);

  const update = useCallback((fn) => {
    dirty.current = true;
    setState((s) => ({ ...s, data: fn(s.data) }));
  }, []);

  const data = state.data;
  const inList = (list, id) => list.some((e) => e.book.id === id);

  const toggleIn = useCallback(
    (field, book) =>
      update((d) =>
        inList(d[field], book.id)
          ? { ...d, [field]: d[field].filter((e) => e.book.id !== book.id) }
          : { ...d, [field]: [{ book: snapshot(book), addedAt: Date.now() }, ...d[field]] },
      ),
    [update],
  );

  const api = useMemo(
    () => ({
      isSignedIn: !!uid,
      saved: data.saved,
      favourites: data.favourites,
      history: data.history,
      recent: data.recent,
      prefs: data.prefs,
      isSaved: (id) => inList(data.saved, id),
      isFavourite: (id) => inList(data.favourites, id),
      toggleSaved: (book) => toggleIn('saved', book),
      toggleFavourite: (book) => toggleIn('favourites', book),

      getProgress: (id) => data.progress[id] || null,
      saveProgress: (book, { page, total, mode }) =>
        update((d) => ({
          ...d,
          progress: {
            ...d.progress,
            [book.id]: {
              book: snapshot(book),
              page,
              total: total || null,
              percent: total ? Math.min(100, Math.round((page / total) * 100)) : null,
              mode,
              updatedAt: Date.now(),
            },
          },
        })),
      clearProgress: (id) =>
        update((d) => {
          const progress = { ...d.progress };
          delete progress[id];
          return { ...d, progress };
        }),
      continueReading: Object.values(data.progress)
        .filter((p) => p.percent == null || p.percent < 100)
        .sort((a, b) => b.updatedAt - a.updatedAt),

      getBookmarks: (id) => data.bookmarks[id] || [],
      allBookmarks: Object.entries(data.bookmarks).flatMap(([id, list]) => list.map((b) => ({ ...b, bookId: id }))).sort((a, b) => b.createdAt - a.createdAt),
      toggleBookmark: (book, page, label = '') =>
        update((d) => {
          const list = d.bookmarks[book.id] || [];
          const exists = list.some((b) => b.page === page);
          const next = exists
            ? list.filter((b) => b.page !== page)
            : [...list, { page, label, createdAt: Date.now(), book: snapshot(book) }].sort((a, b) => a.page - b.page);
          return { ...d, bookmarks: { ...d.bookmarks, [book.id]: next } };
        }),

      addHistory: (book, mode) =>
        update((d) => {
          const now = Date.now();
          const last = d.history.find((h) => h.book.id === book.id);
          if (last && now - last.openedAt < 30 * 60 * 1000) {
            return { ...d, history: [{ ...last, openedAt: now, mode }, ...d.history.filter((h) => h !== last)] };
          }
          return { ...d, history: [{ book: snapshot(book), openedAt: now, mode }, ...d.history].slice(0, 200) };
        }),
      removeHistory: (openedAt) => update((d) => ({ ...d, history: d.history.filter((h) => h.openedAt !== openedAt) })),
      clearHistory: () => update((d) => ({ ...d, history: [] })),

      addRecent: (book) =>
        update((d) => ({ ...d, recent: [{ book: snapshot(book), viewedAt: Date.now() }, ...d.recent.filter((r) => r.book.id !== book.id)].slice(0, 24) })),
      clearRecent: () => update((d) => ({ ...d, recent: [] })),

      setPrefs: (patch) => update((d) => ({ ...d, prefs: { ...d.prefs, ...patch } })),
      exportData: () => JSON.stringify(data, null, 2),
      resetAll: () => update(() => emptyData()),
    }),
    [data, uid, toggleIn, update],
  );

  return <LibraryContext.Provider value={api}>{children}</LibraryContext.Provider>;
}

export const useLibrary = () => useContext(LibraryContext);
