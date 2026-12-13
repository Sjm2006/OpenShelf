import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, browserPopupRedirectResolver, getAuth, initializeAuth } from 'firebase/auth';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Without configuration the catalogue and reader still work; only accounts are unavailable.
export const isConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
export const app = isConfigured ? (getApps().length ? getApp() : initializeApp(config)) : null;

function createAuth() {
  try {
    return initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  } catch {
    return getAuth(app); // already initialised (hot reload)
  }
}
export const auth = app ? createAuth() : null;

// Optional analytics. No automatic page views, and a fixed title/URL so book titles and searches are not sent.
if (app && config.measurementId && env.PROD) {
  import('firebase/analytics')
    .then(async ({ initializeAnalytics, isSupported }) => {
      if (!(await isSupported())) return;
      const home = `${window.location.origin}/`;
      initializeAnalytics(app, { config: { send_page_view: false, page_title: 'OpenShelf', page_location: home, page_referrer: home } });
    })
    .catch(() => {});
}
