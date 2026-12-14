import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useLibrary } from '../context/LibraryContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { clearApiCache } from '../api/cache.js';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from '../components/PageHeader.jsx';
import ReadingSpace from '../components/ReadingSpace.jsx';

function Card({ title, children }) { return <section className="panel"><h2 className="panel-title">{title}</h2>{children}</section>; }

export default function Profile() {
  usePageTitle('Profile');
  const { user, updateName, changePassword, signOut, deleteAccount } = useAuth();
  const lib = useLibrary();
  const { mode, setMode } = useTheme();
  const nav = useNavigate();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [delPw, setDelPw] = useState('');
  const [msg, setMsg] = useState({});
  const say = (k, v) => setMsg((m) => ({ ...m, [k]: v }));

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([lib.exportData()], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'openshelf-data.json'; a.click(); URL.revokeObjectURL(url);
  };
  const remove = async () => {
    if (!window.confirm('Permanently delete your OpenShelf account and its reading data?')) return;
    if (user.hasPassword && !delPw) { say('del', 'Enter your password to confirm deletion.'); return; }
    const r = await deleteAccount(delPw);
    if (r.ok) nav('/'); else say('del', r.error);
  };
  return (
    <div className="page">
      <PageHeader kicker={user.email} title={user.name}>
        <p className="m-0 text-[15px] text-muted">Member since {new Date(user.createdAt).toLocaleDateString()}, with {lib.saved.length} saved, {lib.favourites.length} favourite and {lib.history.length} read.</p>
      </PageHeader>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <ReadingSpace />
        <Card title="Name">
          <form onSubmit={async (e) => { e.preventDefault(); const r = await updateName(name); say('name', r.ok ? 'Saved.' : r.error); }} className="flex flex-col gap-3">
            <label htmlFor="pn" className="sr-only">Full name</label><input id="pn" className="field" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary self-start" type="submit">Save name</button>
            {msg.name && <p className="m-0 text-[13px]" role="status">{msg.name}</p>}
          </form>
        </Card>
        {user.hasPassword && <Card title="Change password">
          <form onSubmit={async (e) => { e.preventDefault(); const r = await changePassword(pw); say('pw', r.ok ? 'Password changed.' : r.error); if (r.ok) setPw({ current: '', next: '', confirm: '' }); }} className="flex flex-col gap-3">
            {[['current', 'Current password', 'current-password'], ['next', 'New password', 'new-password'], ['confirm', 'Confirm new password', 'new-password']].map(([k, l, ac]) => (
              <div key={k}><label htmlFor={`pw-${k}`} className="sr-only">{l}</label><input id={`pw-${k}`} type="password" autoComplete={ac} placeholder={l} className="field" value={pw[k]} onChange={(e) => setPw({ ...pw, [k]: e.target.value })} /></div>
            ))}
            <button className="btn btn-primary self-start" type="submit">Update password</button>
            {msg.pw && <p className="m-0 text-[13px]" role="status">{msg.pw}</p>}
          </form>
        </Card>}
        <Card title="Preferences">
          <div className="flex flex-col gap-4 text-[14px]">
            <label className="flex items-center gap-3">Appearance
              <select className="field !h-9 !w-auto" value={mode} onChange={(e) => setMode(e.target.value)}><option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option></select>
            </label>
            <label className="flex items-center gap-3"><input type="checkbox" className="h-4 w-4 accent-[#1F3FB0]" checked={lib.prefs.fancyCursor} onChange={(e) => lib.setPrefs({ fancyCursor: e.target.checked })} /> Decorative ring cursor (desktop, off by default)</label>
            <label className="flex items-center gap-3"><input type="checkbox" className="h-4 w-4 accent-[#1F3FB0]" checked={lib.prefs.freeOnly} onChange={(e) => lib.setPrefs({ freeOnly: e.target.checked })} /> Search free full-text books only by default</label>
            <label className="flex items-center gap-3">PDF default zoom
              <select className="field !h-9 !w-auto" value={lib.prefs.defaultZoom} onChange={(e) => lib.setPrefs({ defaultZoom: Number(e.target.value) })}>{[75, 100, 125, 150, 200].map((z) => <option key={z} value={z}>{z}%</option>)}</select>
            </label>
          </div>
        </Card>
        {import.meta.env.DEV && (
          /* Maintenance tools: development builds only, never shown to readers. */
          <Card title="Maintenance (dev only)">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={exportData}>Export data</button>
              <button type="button" className="btn" onClick={() => { clearApiCache(); say('data', 'Cached results cleared.'); }}>Clear cache</button>
              <button type="button" className="btn btn-danger" onClick={() => window.confirm('Delete all saved books, history, progress and bookmarks?') && (lib.resetAll(), say('data', 'Library data reset.'))}>Reset library</button>
            </div>
            {msg.data && <p className="mb-0 mt-3 text-[13px]" role="status">{msg.data}</p>}
          </Card>
        )}
      </div>
      <div className="mt-10 flex flex-wrap gap-2">
        <button type="button" className="btn btn-lg" onClick={() => { nav('/'); signOut(); }}>Sign out</button>
        <button type="button" className="btn btn-danger btn-lg" onClick={remove}>Delete account</button>
        {user.hasPassword && <input type="password" autoComplete="current-password" aria-label="Password, to confirm account deletion" placeholder="Password (to delete)" className="field !w-auto" value={delPw} onChange={(e) => setDelPw(e.target.value)} />}
        {msg.del && <p className="err m-0 w-full" role="alert">{msg.del}</p>}
      </div>
    </div>
  );
}
