import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { resendWait, useAuth } from '../context/AuthContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function VerifyEmail() {
  usePageTitle('Verify your email');
  const { user, pendingUser, resendVerification, checkVerification, signOut } = useAuth();
  const { state } = useLocation();
  const [msg, setMsg] = useState(
    state?.sent === false ? 'Your account was created, but the email could not be sent. Use Resend below.'
      : state?.sent ? 'Account created. We sent you a verification link.' : '',
  );
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(resendWait);

  useEffect(() => {
    const t = setInterval(() => setWait(resendWait()), 1000);
    return () => clearInterval(t);
  }, []);
  // Re-check when the reader comes back from their email.
  useEffect(() => {
    if (!pendingUser) return undefined;
    const onFocus = () => checkVerification();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [pendingUser, checkVerification]);

  if (user) return <Navigate to={state?.from ? `${state.from.pathname}${state.from.search || ''}` : '/home'} replace />;
  if (!pendingUser) return <Navigate to="/signin" replace state={state?.from && { from: state.from }} />;

  const run = async (action, done) => {
    setBusy(true);
    const r = await action();
    setBusy(false);
    setWait(resendWait());
    setMsg(r.ok ? done : r.error);
  };

  return (
    <div className="page">
      <section className="panel mx-auto flex max-w-[520px] flex-col gap-4">
        <h1 className="h-serif m-0 t-section">Check your email</h1>
        <p className="m-0">Open the verification link sent to <strong>{pendingUser.email}</strong>, then come back here. Check your spam folder too.</p>
        {msg && <p className="note note-info m-0" role="status">{msg}</p>}
        <button type="button" className="btn btn-primary btn-lg" disabled={busy} onClick={() => run(checkVerification, 'Not verified yet. Click the link in the email, then check again.')}>I’ve verified my email</button>
        <button type="button" className="btn" disabled={busy || wait > 0} onClick={() => run(resendVerification, 'Verification email sent.')}>{wait > 0 ? `Resend in ${wait}s` : 'Resend email'}</button>
        <button type="button" className="btn btn-ghost" onClick={signOut}>Use a different account</button>
      </section>
    </div>
  );
}
