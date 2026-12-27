# WorthIt — Development Progress & Resume Guide

> **Last updated:** 2026-12-26 (IST)  
> **Repository:** https://github.com/24Sjoshika/worthit  
> **Live URL (Render):** https://worthit-gae9.onrender.com  
> **Local path:** `c:\Users\joshi\worthit`  
> **Current milestone:** Production Audit & Hardening Complete — Security headers, IDOR/spoofing fixes, cart fee fix, responsive Navbar overhaul (`320–1440px`), Smart Planner regex fix, and 15/15 automated unit tests passing

Use this file to resume development without re-reading the entire codebase or regenerating existing assets.

---

## 1. Completed Features

### Core Architecture & Persistence (Zero `localStorage`)
- **Next.js 16.3.5 (App Router, TypeScript, Turbopack)** + Tailwind CSS v4 + Prisma 6.16.3 + PostgreSQL schema.
- **No browser `localStorage` or `sessionStorage`** anywhere in app code (verified via repo scan).
- **Database-backed anonymous & authenticated sessions** (`lib/auth.ts`):
  - HTTP-only `worthit_sid` cookie linked to `VisitorSession` row in PostgreSQL.
  - Optional HTTP-only JWT `worthit_auth` cookie (`jose`, `HS256`) linked to `User` (`bcryptjs` password hashing).
  - Preferences (selected city, priority preset, ranking weights, dietary filter) persist in PostgreSQL.

### Prisma Schema & Seed Data
- `prisma/schema.prisma`: `User`, `VisitorSession`, `City`, `Provider`, `CatalogItem`, `Offer`, `SavedItem`, `CartItem`, `ComparisonEvent`, `SmartPlan`, `SavingsRecord`, `AssistantThread`, `AssistantMessage`.
- `prisma/seed.ts` (idempotent):
  - 5 cities: Bengaluru, Mumbai, New Delhi, Goa, Jaipur.
  - 26 providers across Food, Rides, Stays, Travel, Groceries, Shopping.
  - 61 catalog listings (**30 Food**, 6 Rides, 7 Stays with lat/lng coordinates, 6 Travel, 6 Groceries, 6 Shopping) with itemized `basePrice`, `fees`, `taxes`, `discount`, `finalPrice`, `VERIFIED` / `ESTIMATED` status, and freshness labels.
  - Supports safe `--sync-missing` startup sync so new items auto-insert on Render deploys without resetting existing users' saved items or carts.
  - 1 demo user (`demo@worthit.app` / `WorthItDemo123!`) with **zero fabricated savings, testimonials, or user counts**.

### Backend Engines
- `lib/recommendation.ts` — Multi-objective weighted ranking engine supporting **multi-select combinations** (e.g., `Cheapest` + `Fastest`, `Cheapest` + `Highest rated`, etc.) via `combinePriorityWeights()`, plus single modes (`best`, `cheapest`, `fastest`, `highest_rated`, `custom`).
- `lib/providers/food-adapter.ts` — Clean food provider adapter status contract prepared for future authorized partner APIs (`ONDC_BUYER_API_URL`, `SWIGGY_PARTNER_API_KEY`, `ZOMATO_PARTNER_API_KEY`) with honest simulated-catalog disclosure (neither Swiggy nor Zomato offers a free public consumer API).
- `lib/planner-engine.ts` — Cross-category budget optimizer covering `TRAVEL`, `STAYS`, `FOOD`, and `RIDES`. Supports natural-language parsing, structured form input, lock/unlock slot persistence, alternative swaps with live budget deltas, iterative downgrade when over budget, Value Saver / Balanced / Comfort plan tiers, day-by-day itinerary generation, trade-off explanations, and confidence scoring.
- `lib/assistant-engine.ts` — Deterministic natural-language parser grounded directly in PostgreSQL (`catalogItem`, `savingsRecord`). Returns structured preferences, inline comparison rows, photographic listing previews, budget summaries, and follow-up chips.

### API Routes (`app/api/**`)
- `GET/PATCH /api/session` — Session state, city, weights, counts.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- `GET /api/catalog` — Filtered & weighted-ranked catalog with city fallback and verified/free-cancellation filters.
- `GET /api/cities` — Active city list.
- `GET /api/health` — Render health check endpoint (returns `200` with `{ status: "ok", db: "connected" | "unavailable" }`).
- `GET/POST/DELETE /api/saved` — Persisted bookmarks.
- `GET/POST/PATCH/DELETE /api/cart` — Cart items + single-provider vs split-best checkout comparison.
- `GET/POST /api/comparisons` — Comparison history + explicit savings ledger recording.
- `GET/DELETE /api/savings` — Honest savings ledger + category aggregation.
- `POST /api/planner/generate` — Generates or updates `SmartPlan` with locked slots.
- `GET/PATCH/DELETE /api/planner/plans` — Manage saved plans.
- `GET/POST /api/assistant` — Persisted AI threads and grounded responses.

### Consumer UI Pages (Design Override Applied)
- **Color system & typography:** `#FFFFFF` primary, `#F6F7F9` secondary, `#2563EB` primary blue, `#14213D` midnight navy, `#111827` primary text, `#64748B` secondary text, `#E5E7EB` borders, `#15803D` savings green, `#D97706` warning, `#DC2626` error. `Manrope` headings, `Inter` body, `tabular-nums` for prices/metrics. Zero cartoons, emojis, neon gradients, or pastel category cards.
- **Navigation:** Responsive top bar (`components/Navbar.tsx`) with logo, city selector, Explore, Compare, Smart Planner, My Savings, Assistant drawer trigger, Saved badge, Profile. Mobile bottom nav (`components/MobileBottomNav.tsx`).
- **Pages:**
  - `/` (`app/page.tsx` + `components/HomeClient.tsx` + `components/HeroSearch.tsx`) — Hero skyline search console with 6 dynamic category tabs, Food discovery row, full checkout breakdown preview, asymmetric Stays showcase, midnight-navy Smart Planner feature, Travel table preview, Groceries & Shopping strip, DB-driven recent workspace history (hidden when empty), and compact 6-category photo strip when DB is disconnected.
  - `/explore` (`components/ExploreClient.tsx` + `components/CartDrawer.tsx`) — Purpose-built layouts: Food/Groceries/Shopping cards with expandable breakdowns & cart comparison drawer, Rides map-centric split view + Recharts fare-vs-time scatter plot, Stays list-and-map split view with interactive Leaflet price pins & mobile toggle, Travel flight/train/bus timeline rows.
  - `/compare` (`app/compare/page.tsx`) — Full multi-provider checkout table, priority preset switcher, custom weight sliders (desktop + touch), and Recharts comparison bar chart.
  - `/planner` (`components/SmartPlannerClient.tsx`) — Natural-language & structured planning workspace, lock/unlock + swap controls, Value Saver / Balanced / Comfort alternatives, Recharts allocation pie + tier bar charts, trade-offs, confidence assumptions, and day-by-day itinerary.
  - `/assistant` (`app/assistant/page.tsx`) + slide-over `components/AssistantDrawer.tsx` — Conversational search with inline comparison tables, extracted preference chips, photographic cards, and follow-up suggestions.
  - `/savings` (`app/savings/page.tsx`) — Honest ledger starting at zero with category chart and saved plans.
  - `/saved` (`app/saved/page.tsx`) — Saved listings and saved Smart Planner itineraries.
  - `/profile` (`app/profile/page.tsx`) — Sign in / register, demo credentials notice, default city, synced recommendation weight sliders.
  - `/attribution` (`app/attribution/page.tsx`) — Complete attribution table for all 50 local images.

### Licensed Local Photography
- **50/50 real photographs** downloaded locally under `public/images/` (`hero`, `food`, `rides`, `stays`, `travel`, `groceries`, `shopping`) from Wikimedia Commons / Openverse under CC0 / CC BY / CC BY-SA licenses.
- Tracked in `lib/image-manifest.json` and `ASSET_ATTRIBUTION.md`.
- Verified with `node scripts/verify-assets.mjs`: **49/49 app references exist and are >10 KB; 0 missing**.
- Listings explicitly marked with "Representative photo" labels where appropriate.

---

## 2. Installed Dependencies

**Runtime:**
- `@prisma/client` `6.16.3`
- `bcryptjs` `^3.0.3`
- `clsx` `^2.1.1`
- `framer-motion` `^12.23.24`
- `jose` `^6.2.12`
- `leaflet` `^1.9.4`
- `lucide-react` `^0.544.0`
- `next` `16.3.5`
- `react` `19.2.8`
- `react-dom` `19.2.8`
- `react-leaflet` `^5.0.0`
- `recharts` `^3.2.1`
- `tailwind-merge` `^3.3.1`
- `zod` `^4.6.4`

**Dev:**
- `@tailwindcss/postcss` `^4`
- `@types/bcryptjs` `^2.4.6`
- `@types/leaflet` `^1.9.22`
- `@types/node` `^20`
- `@types/react` `^19`
- `@types/react-dom` `^19`
- `eslint` `^9`
- `eslint-config-next` `16.3.5`
- `prisma` `6.16.3`
- `tailwindcss` `^4`
- `tsx` `^4.23.13`
- `typescript` `^5`

---

## 3. Architecture Decisions

1. **Separate standalone repo (`c:\Users\joshi\worthit`)** rather than modifying `c:\Users\joshi\blue-carbon-registry`.
2. **PostgreSQL + Prisma (Neon/Supabase compatible)** with both `DATABASE_URL` (pooled) and `DIRECT_URL` (unpooled migrations).
3. **Zero `localStorage`:** Server-side `VisitorSession` row keyed by HttpOnly `worthit_sid` cookie ensures persistent preferences, saved items, cart, comparisons, plans, and AI threads even before login.
4. **Local bundled imagery** instead of fragile external hotlinks; `unoptimized` on `SafeImage` avoids broken Next.js optimizer edge cases across arbitrary static assets.
5. **Dynamic Leaflet import (`ssr: false`)** inside `components/LeafletMap.tsx` to avoid SSR `window` errors.
6. **Honest defaults:** No fabricated testimonials, user counts, fake discounts, or pre-populated fake savings.
7. **Deterministic AI parser first:** Works out-of-the-box with zero external API keys; optional `GEMINI_API_KEY` hook documented in `.env.example` for future LLM enrichment.

---

## 4. Startup Commands

```powershell
# Navigate to repo
Set-Location "c:\Users\joshi\worthit"

# 1. Configure .env (copy from .env.example and set Neon/Supabase DATABASE_URL + DIRECT_URL + AUTH_SECRET)
Copy-Item .env.example .env

# 2. Install deps (already installed locally)
npm install

# 3. Push schema & seed database
npx prisma db push
npm run db:seed

# 4. Run dev server (or production build + start)
npm run dev
# OR:
npm run build
npx next start -p 3001
```

**Verification commands:**
```powershell
npm run typecheck
npm run lint
npm run build
node scripts/verify-assets.mjs
```

---

## 5. Known Bugs & Environment Notes

### Active Environment Limitation
- **Online PostgreSQL `DATABASE_URL` is not configured yet in `.env`.** Because of this, live database-backed endpoints return `503`/`500` in preview until Neon/Supabase credentials are added and `npx prisma db push && npm run db:seed` is run. Local Docker Desktop daemon is also not running and local Postgres is not installed.

### Minor Non-Blocking Warnings
- Next.js prints a harmless warning about `C:\Users\joshi\package-lock.json` existing outside the repo root (`turbopack.root`). Does not affect builds or runtime.
- Prisma prints a deprecation notice that `package.json#prisma` will move to `prisma.config.ts` in Prisma 7 (we are pinned to Prisma `6.16.3`).

### Fixed Bugs (2026-12-26)
- Fixed blank vertical gaps on disconnected-DB homepage by hiding empty data sections and rendering a compact 6-category real-photo strip.
- Fixed redundant error + "No matching options found" empty state on `/explore` when API fails.
- Fixed misleading empty states on `/compare`, `/saved`, and `/savings` when PostgreSQL is disconnected (now show explicit DB error banners).
- Fixed hidden `destination` state bug on `HeroSearch` `STAYS` tab (no longer forces `city=goa` when searching hotels).
- Fixed `/profile` missing DB-disconnect notice and unsynced `localWeights` state after async session hydration.
- Fixed missing `onTouchEnd` persistence handler on custom priority sliders in `/compare`.
- Added mobile scroll-fade indicators on hero category tabs, `/explore` category pills, and `/explore` sort switcher; shortened mobile search/planner placeholders; added swipe hint on `/attribution` table.
- Fixed React 19 `react-hooks/set-state-in-effect`, `react-hooks/purity`, and `react-hooks/exhaustive-deps` lint errors/warnings (now **0 errors, 0 warnings**).
- Cleaned up 3 obsolete temporary Wikimedia fetcher scripts.

---

## 6. Test Results

| Check | Date | Result |
| --- | --- | --- |
| `node scripts/verify-assets.mjs` | 2026-12-22 | **PASS** — 49/49 unique references exist locally (>10 KB), 0 missing. |
| `localStorage` / `sessionStorage` scan | 2026-12-22 | **PASS** — 0 usages (only comment in `lib/auth.ts`). |
| `npm test` (`tsx --test tests/core.test.ts`) | 2026-12-27 | **PASS** — **15/15** tests passing (priority parsing/combination, ranking engine, Smart Planner NL parser, INR/duration formatting, rate limiter, food adapter status). |
| `npm run typecheck` (`tsc --noEmit`) | 2026-12-27 | **PASS** — 0 errors. |
| `npm run lint` (`eslint`) | 2026-12-27 | **PASS** — 0 errors, 0 warnings. |
| `npm run build` (`prisma generate && next build`) | 2026-12-27 | **PASS** — 23 routes built cleanly. |
| Full-Stack Live Browser Audit (`https://worthit-gae9.onrender.com/`) | 2026-12-27 | **PASS (functional flows)** — 0 console errors, 0 broken images, Food=30/BLR=14, multi-select `Cheapest+Fastest`, cart delete+total+reload persistence, Smart Planner lock/swap/tier/save, AI assistant table, `/savings`, `/saved`, `/profile` 401/400 validation, nested reloads. Caught Navbar overflow at `320/375/768px`, `/assistant` sticky bar overlap, missing `/explore` `<h1>`, `/compare` narrow clipping, missing `minLength` on signup password — all fixed in this pass. |

---

## 7. Pending Tasks (Priority Order)

### Immediate (Live Render Deployment — In Progress)
1. **Render Blueprint deployed (`exs-dco07jl6e07s7399f6u0`):**
   - **Live URL:** https://worthit-gae9.onrender.com
   - **Web Service Dashboard:** https://dashboard.render.com/web/srv-dco08ssipgvc73dtl0og (`Free`, Node, `singapore`, `autoDeploy: true` on `main`)
   - **PostgreSQL Database (`worthit-db`):** https://dashboard.render.com/d/dpg-dco08hsipgvc73dtk430-a (`Free`, PostgreSQL 18.7, `singapore`, status: `available`, expires **January 25, 2027** — swap `DATABASE_URL`/`DIRECT_URL` to Neon/Supabase free tier before expiry for permanent storage).
   - **Initial deploy:** `dep-dco08t4ipgvc73dtl200` (commit `c8a21c7`, auto-ran `prisma db push` + `seed.ts --if-empty`). **Status: LIVE & DB CONNECTED.**
2. **Verify all live DB flows end-to-end** on https://worthit-gae9.onrender.com:
   - Homepage populated rows (Food, Stays, Travel table, Groceries, Shopping).
   - Food cart-level comparison drawer (add 2+ items, compare Swiggy vs Zomato vs ONDC totals).
   - Rides map route preview + fare-vs-time scatter chart + record choice.
   - Stays list-and-map split view with interactive pins + free-cancellation filter.
   - Travel mode tabs (Flight/Train/Bus) + journey timeline + fare breakdown.
   - Smart Planner: generate Goa/Jaipur plan, lock slot, swap alternative, switch Value Saver/Balanced/Comfort, save plan, reload from `/saved`.
   - AI Assistant: submit queries, verify structured comparison tables, edit preference filter, save item.
   - Auth: sign in (`demo@worthit.app`), register new user, update city & custom weights, reload page to verify persistence in PostgreSQL.
   - Savings ledger: record a comparison choice, verify chart & totals update, delete record.
4. **Automated tests:** Add Vitest unit tests for `lib/recommendation.ts`, `lib/planner-engine.ts`, `lib/assistant-engine.ts`, and Playwright smoke tests for critical flows.

### Recommended Next Enhancements (Optional / Phase 2)
- **Listing detail pages** (`/listing/[slug]`) with full gallery, price-history sparkline, and deep provider comparison.
- **Real external API connectors** (optional adapters with cache/fallback) for live food, cab, flight, and hotel quotes + background freshness refresh jobs.
- **Optional LLM layer** (`GEMINI_API_KEY`) for richer multi-turn conversational parsing while preserving deterministic DB-grounded output.
- **Price alerts & notifications** (saved item target-price watch stored in PostgreSQL).
- **Rate limiting & CSRF/security hardening** on auth and assistant endpoints, plus `prisma.config.ts` migration prep.
- **Vercel deployment** with Neon/Supabase env vars configured + CI workflow running `typecheck`, `lint`, `test`, and `build`.
- **Full `git` commit hygiene:** Push latest fixes + `PROGRESS.md` to `origin/main` after verification.
