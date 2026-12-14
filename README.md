# OpenShelf

A free digital library front end. Discover books from **Open Library**, **Google Books** and **Project Gutenberg (Gutendex)**, read the legally free ones in the browser, and keep a personal library, progress and bookmarks in LocalStorage. Pure static frontend: no backend, no database.

The interface follows the supplied "VHS shelf" design (paper background and grain, endless 3D shelf, mask-slide caption, ring cursor, paper-sheet detail transition with ink reveal) adapted to physical books. There is no Japanese or Chinese text or font.

## Stack
React 18 · Vite · JavaScript · Tailwind CSS 3 · React Router DOM 6 · Lucide React · Motion · pdf.js (`pdfjs-dist`) · LocalStorage · Fetch API. Fonts are self-hosted through `@fontsource-variable` (no Google Fonts requests): **Fraunces** for display headings, **Instrument Sans** for labels and UI, **Newsreader** for long reading text.

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve dist/ locally
```
Optional configuration is in `.env.example` (copy to `.env`). All variables are optional.

## Light and dark mode
The toggle (sun/moon) sits in the top bar on every page, with an expanding-circle transition where the browser supports View Transitions. The choice is stored in LocalStorage (`openshelf:theme`) and defaults to your device setting; Profile has a Light / Dark / Match my device selector. A tiny inline script in `index.html` applies the theme before first paint, so there is no flash. All colours come from CSS variables in `src/index.css` (`:root` and `:root[data-theme="dark"]`), and Tailwind colours read the same variables.

## Pages and routes
`/` landing shelf · `/signin` · `/signup` · `/home` dashboard (signed in) · `/explore` · `/categories` · `/book/:source/:key` · `/read/:source/:key` · `/library` · `/history` · `/profile` (signed in) · `/about` · anything else is a 404 page.

## Discovery filters and sources
Explore filters by category, author (search mode), catalogue, availability, language and earliest publication year. Year and most availability filtering apply to each fetched page, so use Load more; Gutenberg records often have no year. Standard Ebooks is not integrated: its full catalogue feeds require membership.

## Public and protected routes
- **Public:** `/`, `/explore`, `/categories`, `/book/:source/:key`, `/about`, `/signin`, `/signup`, `/verify-email`, `/forgot-password`.
- **Verified account required:** `/read/:source/:key`, `/home`, `/library`, `/history`, `/profile`. Per-book provider links ask visitors to sign in first.

A blocked visit remembers its destination and returns there after sign-in (and verification). This is interface protection only: a static site cannot stop anyone opening a provider's public book or PDF URL directly.

## How availability and reading work
Every book carries an honest label: **Free full text**, **Preview only**, **Borrow only** or **No free online edition**.
- **Project Gutenberg**: PDF if offered, plain-text reader (paged, with progress and bookmarks), formatted HTML edition.
- **Open Library**: only `ebook_access = public` scans are readable (Internet Archive PDF / embedded reader). Borrowable and print-disabled books link out.
- **Google Books**: full view only for public-domain volumes; in-copyright books show as **Preview only** with a banner. Nothing is ever presented as a complete book unless the provider says it is.
- If a PDF/text file cannot be fetched (CORS, provider restrictions) the reader tries the next format and finally offers an **Original source** link.
- If a catalogue entry has no free edition, OpenShelf looks for a public-domain Project Gutenberg edition of the same title and says so.

## Resilience
One catalogue failing never blanks the others (errors are shown per source). Offline and rate-limit states have messages, searches are debounced (450 ms), cached in LocalStorage (stale-if-error), deduplicated across catalogues and paged with "Load more". If every catalogue is unreachable, a small bundled sample of public-domain Project Gutenberg titles is shown and labelled as a sample.

## Accounts (Firebase Authentication)
Stack addition: Firebase JS SDK (Auth, optional Analytics). Spark plan; no database, functions or Firebase Hosting.

**Setup**
1. `cp .env.example .env` and fill the `VITE_FIREBASE_*` values from Project settings > Your apps. Vite reads them at build time.
2. Authentication > Sign-in method: enable **Email/Password** and **Google**.
3. Authentication > Settings > Authorized domains: make sure `localhost` is listed for local development.
4. Optional: edit the verification and password-reset templates.

**Behaviour:** sessions persist across browser restarts. Email/password users must verify their email before using protected pages or saving books.

**After deploying to CloudFront:** add your distribution's domain (and any custom domain), without `https://`, to Authorized domains. Google sign-in fails until you do.

**LocalStorage limits:** reading data is per account but per browser; it does not sync. Anyone with access to the browser profile can read it. Data from the old demo accounts is copied to a Firebase account with the same verified email; originals (including old salted password hashes in `openshelf:users`) are left in place. Guest data is not merged.

**Security:** the Firebase web config is public by design. In the console keep email enumeration protection on, set a password policy, and restrict the API key to your domains (include `openshelf-1dbc7.firebaseapp.com`).

**Analytics:** production builds only, with no page views from the app. Turn off Enhanced measurement in Google Analytics, or it can record book URLs and searches. Check whether your audience requires consent.

## Deploy to Amazon S3 + CloudFront
1. **Build:** `npm ci && npm run build` (uses `base: '/'`).
2. **S3:** create a private bucket (Block Public Access ON, no static-website hosting needed). Upload:
   ```bash
   aws s3 sync dist/ s3://YOUR_BUCKET --delete --cache-control "public,max-age=31536000,immutable" --exclude index.html --exclude favicon.svg
   aws s3 cp dist/index.html s3://YOUR_BUCKET/index.html --cache-control "no-cache"
   aws s3 cp dist/favicon.svg s3://YOUR_BUCKET/favicon.svg --cache-control "public,max-age=86400"
   ```
3. **CloudFront:** create a distribution with the bucket as origin using **Origin Access Control (OAC)** and apply the bucket policy CloudFront suggests. Set *Default root object* = `index.html`, *Viewer protocol policy* = Redirect HTTP to HTTPS, compression on.
4. **Make deep links work (refreshing `/explore`, `/book/...` must not 404).** Under *Error pages* add two custom error responses:
   | HTTP error code | Response page path | HTTP response code |
   |---|---|---|
   | 403 | `/index.html` | 200 |
   | 404 | `/index.html` | 200 |
   (A private S3 origin returns 403 for missing keys, so both are needed.) Set the error caching TTL to about 10 seconds.
5. **HTTPS and domain (optional):** attach an ACM certificate (us-east-1) and an alternate domain name, then point a Route 53 alias record at the distribution.
6. **After each release:** upload, then invalidate `/index.html` (`aws cloudfront create-invalidation --distribution-id ID --paths "/index.html"`). Hashed files in `/assets` are cached forever.

**No rewrite rules available?** Build with `VITE_USE_HASH_ROUTER=true VITE_BASE=./ npm run build`. URLs become `/#/explore` and no CloudFront error mapping is needed.

**Security headers (recommended):** attach a CloudFront response-headers policy with HSTS and `X-Content-Type-Options: nosniff`. If you add a Content-Security-Policy, allow these hosts: `openlibrary.org`, `covers.openlibrary.org`, `archive.org`, `www.googleapis.com`, `books.google.com`, `gutendex.com`, `www.gutenberg.org` (connect-src, img-src, frame-src as applicable), plus `worker-src 'self' blob:`. Firebase also needs `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`, `apis.google.com`, your `*.firebaseapp.com` frame and, for analytics, `www.googletagmanager.com` and `*.google-analytics.com`.

## Attribution
Book data and files come from [Open Library](https://openlibrary.org) / Internet Archive, [Google Books](https://books.google.com) and [Project Gutenberg](https://www.gutenberg.org) via [Gutendex](https://gutendex.com). Please respect each service's usage policy. An optional Google Books API key (`VITE_GOOGLE_BOOKS_API_KEY`) raises the anonymous quota; restrict it to your domain because anything in a static build is public.

## Project layout
```
src/api/         catalogue adapters (openLibrary, googleBooks, gutendex), cache, http, aggregator
src/components/  ShelfHero (3D shelf + detail sheet), Cursor, cards, states, layout
src/firebase/    Firebase setup and error messages
src/context/     AuthContext, LibraryContext (per-account storage)
src/pages/       the 13 pages
src/data/        bundled public-domain fallback catalogue
```

## Recent interface refinements
- **About** is now a customer-facing product page (purpose, subjects, reading experience, vision). Technical and source details were removed from it.
- **Footer** uses fixed light-on-dark text tokens (`--f-*` in `src/design.css`), so it stays readable in both themes.
- **Profile** shows "Your Reading Space" (`src/components/ReadingSpace.jsx`) instead of the data tools. Export, clear-cache and reset controls still exist in the data layer and appear only in development builds (`npm run dev`).
- `/library?tab=saved|favourites|reading|bookmarks` opens a specific Library tab.
