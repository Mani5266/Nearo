# Nearo

Find nearby realtors for property shoots. Static React app + Supabase free tier. No paid APIs, no Google Maps API key, no backend server, ₹0/month within free-plan limits.

## Stack

React 18 + TypeScript + Vite · Tailwind CSS · shadcn/ui-style components · Radix UI · Lucide · Supabase (Postgres + Auth) · SheetJS · Haversine distance · OpenStreetMap Nominatim (optional, rate-limited) · Cloudflare Pages.

## 1. Supabase setup (free plan)

1. Create a project at [supabase.com](https://supabase.com) — choose the free plan.
2. Open **SQL Editor** and run `supabase/migrations/0001_initial.sql`. This creates `realtors`, `shoots`, `shoot_realtor_status`, `geocode_cache`, all constraints, indexes, and RLS policies.
3. Go to **Authentication → Providers → Email** and leave email confirmation on or off as desired. Under **Authentication → Settings**, keep **Allow new users to sign up** disabled.
4. Go to **Authentication → Users → Add user** and create the single administrator (email + password). No paid email service is needed.
5. Copy **Project URL** and the **anon / publishable key** from **Project Settings → API**. The `service_role` key must never be placed in the frontend or in `.env`.

RLS: every table has policies for `authenticated` users only. Anonymous requests are denied. Since public sign-up is disabled, the manually created admin is the only account.

## 2. Local development

```bash
npm install
copy .env.example .env
```

Fill in `.env`:

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Optional:

```
VITE_GEOCODER_URL=https://nominatim.openstreetmap.org/search
VITE_GEOCODER_EMAIL=you@company.com
```

Then:

```bash
npm run dev
```

Open the printed URL and sign in with the admin credentials.

## 3. Usage

1. **Import Excel** — upload `.xlsx`, `.xls`, or `.csv`. Map the name/phone/address/coordinate columns, preview rows, then review.
   - Coordinates already in the file are used directly.
   - Missing coordinates are geocoded with Nominatim, one request per second, sequentially. Successful results are cached in `geocode_cache` and never requested again for the same address.
   - Ambiguous or failed geocoding, invalid rows, and duplicate phones are flagged; enter coordinates manually in the review table or download rejected rows as CSV.
   - Modes: **Add** (append), **Update** (match by unique phone), **Replace** (delete all existing realtors first; requires explicit confirmation). Nothing is deleted automatically.
2. **Realtor Directory** — search, filter, add/edit, correct coordinates, activate/deactivate, delete with confirmation. Inactive realtors and realtors without valid coordinates never appear in results.
3. **New Shoot** — paste an expanded Google Maps URL, or enter latitude/longitude manually. `@lat,lng`, `!3d...!4d...`, and common query parameters (`q`, `query`, `ll`, `destination`, `origin`, `center`, `coordinate`, …) are supported. Short links (`maps.app.goo.gl/...`) cannot be resolved without Google APIs — when extraction fails the form reveals an address field: paste the place name shown in Google Maps and Nearo geocodes it with OpenStreetMap Nominatim, or use the manual coordinate fields / expanded URL. There is no radius filter.
4. **Results** — realtors are ranked nearest-first using the Haversine formula (Earth radius 6371 km). Call with the native `tel:` link, update availability (Not Contacted / Available / Busy / Unavailable / No Response), and save notes. Statuses are stored per shoot. Open any location in Google Maps or OpenStreetMap via generated links — no API key, no embedded paid map.
5. **Shoot History** — reopen past searches with their saved statuses. Creating a new shoot never overwrites old statuses.

Distances are approximate straight-line distances, **not road distances** — always communicated in the UI.

## 4. Nominatim policy

Nominatim is a community service with strict limits and no uptime guarantee: max 1 request/second, no autocomplete, no bulk repeated geocoding. See [the usage policy](https://operations.osmfoundation.org/policies/nominatim/). The provider URL is configurable via `VITE_GEOCODER_URL`. If it is unavailable, the app stays usable: enter coordinates manually. OpenStreetMap attribution is shown wherever geocoding/map links appear.

## 5. Deploy to Cloudflare Pages (free plan)

1. Push the repository to GitHub (free).
2. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Build command: `npm run build`. Build output directory: `dist`.
4. Add the same environment variables as in `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, optionally the geocoder variables). Never add the service-role key.
5. Add a SPA rewrite rule: `/*` → `/index.html` (status 200), so deep links like `/shoots/:id` work.
6. Use the default `*.pages.dev` URL; no custom domain needed.

Frontend build requires no server. Supabase can pause free projects after inactivity — the app shows a clear connection error; data remains in Supabase and is available after the project is restored. No paid fallback is used.

## 6. Verification

```bash
npm run typecheck
npm test
npm run build
```

Unit tests cover coordinate parsing from Google Maps URLs, Haversine distance/ranking (nearest first, no radius filter), Excel parsing/mapping/deduplication, and CSV export. Database/RLS and live auth must be verified in your Supabase project because they require real credentials.

## 7. Project structure

```
src/components/ui/      shadcn-style primitives
src/components/         shared app components
src/pages/              one page per navigation item
src/layouts/            authenticated app shell
src/hooks/              auth state
src/lib/                supabase, distance, maps-url-parser, geocoding, excel-parser, validation
src/services/           database queries
src/types/              shared TypeScript types
src/utils/              CSV export
supabase/migrations/    schema + RLS
```
