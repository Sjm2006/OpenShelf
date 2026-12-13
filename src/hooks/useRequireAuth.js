import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/** Wrap an action that needs an account: signed-out users are sent to sign in, then returned. */
export function useRequireAuth(message = 'Sign in to keep a personal library.') {
  const { user, pendingUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(
    (fn) =>
      (...args) => {
        if (!user) navigate(pendingUser ? '/verify-email' : '/signin', { state: { from: location, message } });
        else fn(...args);
      },
    [user, pendingUser, navigate, location, message],
  );
}
