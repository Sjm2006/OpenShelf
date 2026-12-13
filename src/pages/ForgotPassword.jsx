import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth, validateSignIn } from '../context/AuthContext.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function ForgotPassword() {
  usePageTitle('Reset password');
  const { resetPassword } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const invalid = validateSignIn({ email, password: 'x' }).email;
    if (invalid) { setMsg({ error: true, text: invalid }); return; }
    setBusy(true);
    const r = await resetPassword(email);
    setBusy(false);
    setMsg(r.ok ? { text: 'If an account exists for that address, a reset link is on its way.' } : { error: true, text: r.error });
  };

  return (
    <div className="page">
      <form onSubmit={submit} noValidate className="panel mx-auto flex max-w-[520px] flex-col gap-4">
        <h1 className="h-serif m-0 t-section">Reset your password</h1>
        <div>
          <label htmlFor="reset-email" className="field-label">Email</label>
          <input id="reset-email" type="email" autoComplete="email" className="field w-full" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {msg && <p className={`note m-0 ${msg.error ? 'note-error' : 'note-info'}`} role={msg.error ? 'alert' : 'status'}>{msg.text}</p>}
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <Link to="/signin" state={state} className="text-center underline">Back to sign in</Link>
      </form>
    </div>
  );
}
