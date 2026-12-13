import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  EmailAuthProvider, GoogleAuthProvider, createUserWithEmailAndPassword, deleteUser, onAuthStateChanged,
  reauthenticateWithCredential, reauthenticateWithPopup, reload, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut as firebaseSignOut, updatePassword, updateProfile,
} from 'firebase/auth';
import { auth, isConfigured } from '../firebase/config.js';
import { authMessage } from '../firebase/errors.js';
import { lsRemove } from '../utils/storage.js';
import { migrateLegacyData } from '../utils/migrate.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateSignUp({ name, email, password, confirm }) {
  const errors = {};
  if (!name || name.trim().length < 2) errors.name = 'Enter your full name (at least 2 characters).';
  if (!EMAIL_RE.test((email || '').trim())) errors.email = 'Enter a valid email address.';
  if (!password || password.length < 8) errors.password = 'Use at least 8 characters.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Include at least one letter and one number.';
  if (confirm !== password) errors.confirm = 'Passwords do not match.';
  return errors;
}

export function validateSignIn({ email, password }) {
  const errors = {};
  if (!EMAIL_RE.test((email || '').trim())) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

const COOLDOWN_MS = 60000;
let lastSent = 0;
export const resendWait = () => Math.max(0, Math.ceil((lastSent + COOLDOWN_MS - Date.now()) / 1000));

const toProfile = (u) => {
  if (!u) return null;
  if (u.emailVerified) migrateLegacyData(u.uid, u.email);
  return {
    id: u.uid,
    name: u.displayName?.trim() || u.email?.split('@')[0] || 'Reader',
    email: u.email,
    createdAt: u.metadata.creationTime,
    verified: u.emailVerified,
    hasPassword: u.providerData.some((p) => p.providerId === 'password'),
  };
};

const attempt = async (fn) => {
  if (!isConfigured) return { ok: false, error: 'Accounts are not configured for this build.' };
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    return { ok: false, error: authMessage(e), code: e?.code };
  }
};
const asForm = (r) => (r.ok ? r : { ...r, errors: { form: r.error } });

async function sendVerification() {
  await sendEmailVerification(auth.currentUser);
  lastSent = Date.now();
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ profile: null, loading: isConfigured });
  const sync = useCallback(() => setState({ profile: toProfile(auth?.currentUser), loading: false }), []);

  // The only auth listener in the app.
  useEffect(() => (auth ? onAuthStateChanged(auth, sync, sync) : undefined), [sync]);

  const actions = useMemo(() => ({
    signUp: async (form) => {
      const errors = validateSignUp(form);
      if (Object.keys(errors).length) return { ok: false, errors };
      return asForm(await attempt(async () => {
        const { user } = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
        // The account now exists: a failure below must not be reported as a failed registration.
        await updateProfile(user, { displayName: form.name.trim() }).catch(() => {});
        const sent = await sendVerification().then(() => true, () => false);
        sync();
        return { sent };
      }));
    },
    signIn: async ({ email, password }) => asForm(await attempt(async () => {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
      return { verified: user.emailVerified };
    })),
    signInWithGoogle: async () => asForm(await attempt(async () => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const { user } = await signInWithPopup(auth, provider);
      return { verified: user.emailVerified };
    })),
    resetPassword: async (email) => {
      const r = await attempt(() => sendPasswordResetEmail(auth, email.trim()));
      return r.code === 'auth/user-not-found' ? { ok: true } : r; // do not reveal whether an account exists
    },
    resendVerification: () => (resendWait() ? Promise.resolve({ ok: false, error: 'Please wait before sending again.' }) : attempt(sendVerification)),
    checkVerification: () => attempt(async () => {
      await reload(auth.currentUser);
      const verified = auth.currentUser.emailVerified;
      if (verified) await auth.currentUser.getIdToken(true);
      sync();
      return { verified };
    }),
    signOut: () => attempt(() => firebaseSignOut(auth)),
    updateName: async (name) => {
      const n = (name || '').trim();
      if (n.length < 2) return { ok: false, error: 'Name must be at least 2 characters.' };
      return attempt(async () => { await updateProfile(auth.currentUser, { displayName: n }); sync(); });
    },
    changePassword: async ({ current, next, confirm }) => {
      const e = validateSignUp({ name: 'xx', email: 'a@b.co', password: next, confirm });
      if (e.password || e.confirm) return { ok: false, error: e.password || e.confirm };
      return attempt(async () => {
        const u = auth.currentUser;
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
        await updatePassword(u, next);
      });
    },
    deleteAccount: (password) => attempt(async () => {
      const u = auth.currentUser;
      if (u.providerData.some((p) => p.providerId === 'password')) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
      else await reauthenticateWithPopup(u, new GoogleAuthProvider());
      await deleteUser(u);
      lsRemove(`openshelf:data:${u.uid}`);
    }),
  }), [sync]);

  // `user` is only set for verified accounts, so every existing check stays protected.
  const value = useMemo(() => ({
    user: state.profile?.verified ? state.profile : null,
    pendingUser: state.profile && !state.profile.verified ? state.profile : null,
    loading: state.loading,
    ...actions,
  }), [state, actions]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
