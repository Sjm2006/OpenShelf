import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ message = 'Please sign in to open this page.' }) {
  const { user, pendingUser } = useAuth();
  const location = useLocation();
  if (pendingUser) return <Navigate to="/verify-email" replace state={{ from: location }} />;
  if (!user) return <Navigate to="/signin" replace state={{ from: location, message }} />;
  return <Outlet />;
}
