import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { bookPath } from '../api/normalize.js';

/** A link to a provider's page for a book. Visitors sign in first, then return to the book. */
export default function ProviderLink({ book, href, children, ...rest }) {
  const { user, pendingUser } = useAuth();
  if (user) return <a {...rest} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
  return (
    <Link {...rest} to={pendingUser ? '/verify-email' : '/signin'} state={{ from: { pathname: bookPath(book) }, message: 'Please sign in to start reading.' }}>
      {children}
    </Link>
  );
}
