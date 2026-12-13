import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import MenuOverlay from './MenuOverlay.jsx';

export default function TopBar({ solid = false }) {
  const { user, pendingUser } = useAuth();
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  const first = user?.name?.split(' ')[0];

  return (
    <>
      <header className={`topbar${solid ? ' solid' : ''}`}>
        <div className="l">
          <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={16} strokeWidth={1.8} /> Menu</button>
          <Link to="/explore" className="btn btn-ghost btn-sm hide-sm">Explore</Link>
          <Link to="/categories" className="btn btn-ghost btn-sm hide-sm">Categories</Link>
        </div>
        <Logo />
        <div className="r">
          <ThemeToggle />
          {user ? (
            <>
              <Link to="/library" className="btn btn-ghost btn-sm hide-sm">My library</Link>
              <Link to="/profile" className="btn btn-sm" aria-label={`Profile of ${user.name}`}>{first}</Link>
            </>
          ) : pendingUser ? (
            <Link to="/verify-email" className="btn btn-sm">Verify email</Link>
          ) : (
            <>
              <Link to="/signin" className="btn btn-sm">Sign in</Link>
              <Link to="/signup" className="btn btn-primary btn-sm hide-sm">Join free</Link>
            </>
          )}
        </div>
      </header>
      {menu && <MenuOverlay onClose={close} />}
    </>
  );
}
