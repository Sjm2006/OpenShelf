import { lazy, Suspense } from 'react';
import { BrowserRouter, HashRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LibraryProvider } from './context/LibraryContext.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Cursor from './components/Cursor.jsx';
import Grain from './components/Grain.jsx';
import Landing from './pages/Landing.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Home from './pages/Home.jsx';
import Explore from './pages/Explore.jsx';
import Categories from './pages/Categories.jsx';
import BookDetails from './pages/BookDetails.jsx';
import Library from './pages/Library.jsx';
import History from './pages/History.jsx';
import Profile from './pages/Profile.jsx';
import About from './pages/About.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import NotFound from './pages/NotFound.jsx';

// Wait for the saved session before rendering, so nothing is read from or written to the wrong account.
function AuthGate({ children }) {
  return useAuth().loading ? <p className="lbl p-10 text-cobalt" role="status">Opening OpenShelf…</p> : children;
}

const Reader = lazy(() => import('./pages/Reader.jsx')); // keeps pdf.js out of the main bundle
const Router = import.meta.env.VITE_USE_HASH_ROUTER === 'true' ? HashRouter : BrowserRouter;

export default function App() {
  return (
    <ThemeProvider>
    <Router>
      <AuthProvider>
        <AuthGate>
        <LibraryProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route element={<ProtectedRoute message="Please sign in to start reading." />}>
              <Route path="/read/:source/:key" element={<Suspense fallback={<p className="lbl p-10 text-cobalt">Opening reader…</p>}><Reader /></Suspense>} />
            </Route>
            <Route element={<Layout />}>
              <Route path="/signin" element={<AuthPage mode="signin" />} />
              <Route path="/signup" element={<AuthPage mode="signup" />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/categories" element={<Categories />} />
              <Route path="/book/:source/:key" element={<BookDetails />} />
              <Route path="/about" element={<About />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/home" element={<Home />} />
                <Route path="/library" element={<Library />} />
                <Route path="/history" element={<History />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          <Cursor />
          <Grain />
        </LibraryProvider>
        </AuthGate>
      </AuthProvider>
    </Router>
    </ThemeProvider>
  );
}
