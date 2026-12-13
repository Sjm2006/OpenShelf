import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Check, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth, validateSignIn, validateSignUp } from '../context/AuthContext.jsx';
import Reveal from '../components/Reveal.jsx';
import BookStack from '../components/BookStack.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      {children}
      {error ? <p id={`${id}-err`} className="err m-0" role="alert">{error}</p> : hint ? <p className="m-0 mt-2 text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

export default function AuthPage({ mode }) {
  const signup = mode === 'signup';
  usePageTitle(signup ? 'Create account' : 'Sign in');
  const { user, pendingUser, signIn, signUp, signInWithGoogle } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const art = useRef(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const dest = loc.state?.from?.pathname ? `${loc.state.from.pathname}${loc.state.from.search || ''}` : '/home';
  // While a request is running, the submit handler decides where to go.
  if (!busy && user) return <Navigate to={dest} replace />;
  if (!busy && pendingUser) return <Navigate to="/verify-email" replace state={loc.state} />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = signup ? validateSignUp(form) : validateSignIn(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    await run(() => (signup ? signUp(form) : signIn(form)));
  };
  const run = async (action) => {
    setBusy(true);
    setErrors({});
    const res = await action();
    if (!res.ok) { setBusy(false); setErrors(res.errors || { form: 'Something went wrong.' }); return; }
    const unverified = res.sent !== undefined || res.verified === false;
    nav(unverified ? '/verify-email' : dest, { replace: true, state: unverified ? { ...loc.state, sent: res.sent } : undefined });
  };
  const inv = (k) => ({ 'aria-invalid': errors[k] ? 'true' : undefined, 'aria-describedby': errors[k] ? `${k}-err` : undefined });

  return (
    <div className="auth">
      <aside className="auth-art" ref={art}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Reveal><span className="kick lbl">{signup ? 'Create a reader account' : 'Welcome back'}</span></Reveal>
          <div className="mt-6"><Reveal><h1>{signup ? 'Start your shelf.' : 'Pick up where you left off.'}</h1></Reveal></div>
          <Reveal delay={0.12}><p className="lead">{signup ? 'Save books, keep your place in anything you read, and build a reading history. Your reading data stays in this browser.' : 'Your saved books, bookmarks and reading progress are waiting.'}</p></Reveal>
          <ul className="auth-ticks">
            {['Free books from three catalogues', 'Read public-domain titles in the browser', 'Progress and bookmarks saved on this device'].map((t) => (
              <li key={t}><Check size={16} strokeWidth={2} /> {t}</li>
            ))}
          </ul>
        </div>
        <div className="art-bottom"><BookStack panelRef={art} /></div>
      </aside>

      <section className="auth-form-wrap">
        <form onSubmit={onSubmit} noValidate className="auth-card" aria-label={signup ? 'Create account' : 'Sign in'}>
          <nav className="auth-switch" aria-label="Account">
            <Link to="/signin" state={loc.state} aria-current={signup ? undefined : 'page'}>Sign in</Link>
            <Link to="/signup" state={loc.state} aria-current={signup ? 'page' : undefined}>Create account</Link>
          </nav>
          <div>
            <h2 className="h-serif m-0 t-section">{signup ? 'Join OpenShelf' : 'Sign in'}</h2>
            <p className="m-0 mt-2 text-[14px] text-muted">{signup ? 'It takes less than a minute, and it is free.' : 'Welcome back, reader.'}</p>
          </div>
          {loc.state?.message && !errors.form && <p className="m-0 note note-info" role="status">{loc.state.message}</p>}
          {errors.form && <p className="note note-error m-0" role="alert">{errors.form}</p>}

          {signup && (
            <Field id="name" label="Full name" error={errors.name}>
              <div className="field-wrap"><User size={17} className="fi" /><input id="name" className="field has-icon" autoComplete="name" value={form.name} onChange={set('name')} {...inv('name')} /></div>
            </Field>
          )}
          <Field id="email" label="Email" error={errors.email}>
            <div className="field-wrap"><Mail size={17} className="fi" /><input id="email" type="email" className="field has-icon" autoComplete="email" value={form.email} onChange={set('email')} {...inv('email')} /></div>
          </Field>
          <Field id="password" label="Password" error={errors.password} hint={signup ? 'At least 8 characters, with a letter and a number.' : undefined}>
            <div className="field-wrap">
              <Lock size={17} className="fi" />
              <input id="password" type={show ? 'text' : 'password'} className="field has-icon has-clear" autoComplete={signup ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} {...inv('password')} />
              <button type="button" className="icon-btn clear-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </Field>
          {signup && (
            <Field id="confirm" label="Confirm password" error={errors.confirm}>
              <div className="field-wrap"><Lock size={17} className="fi" /><input id="confirm" type={show ? 'text' : 'password'} className="field has-icon" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} {...inv('confirm')} /></div>
            </Field>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy} data-loading={busy || undefined}>
            {busy ? 'Please wait…' : signup ? 'Create my account' : 'Sign in'} {!busy && <ArrowRight size={15} />}
          </button>
          {!signup && <Link to="/forgot-password" state={loc.state} className="text-center text-[14px] underline">Forgot your password?</Link>}
          <button type="button" className="btn btn-lg btn-block" disabled={busy} onClick={() => run(signInWithGoogle)}>Continue with Google</button>
          <p className="m-0 text-center text-[14px] text-muted">
            {signup ? 'Already a member? ' : 'New to OpenShelf? '}
            <Link to={signup ? '/signin' : '/signup'} state={loc.state} className="font-semibold text-ink underline">{signup ? 'Sign in' : 'Create a free account'}</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
