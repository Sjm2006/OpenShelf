import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base '/' suits CloudFront serving the site at the domain root with BrowserRouter.
// For a sub-path or HashRouter deployment set VITE_BASE=./ (see README).
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
