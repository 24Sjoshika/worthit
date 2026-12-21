# WorthIt

**Everything you need. At a better price.**

WorthIt is a consumer price comparison and cross-category budget optimization platform built with Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Recharts, Leaflet, and PostgreSQL via Prisma.

## Key Capabilities

- **Dynamic Category Search:** Purpose-built interfaces for **Food**, **Rides**, **Stays**, **Travel**, **Groceries**, and **Shopping**—each with realistic layouts (map-centric rides, list-and-map split hotel discovery, structured flight/train/bus timelines, food cart-level comparison).
- **Transparent Checkout Comparison:** Breaks down base price, fees, taxes, discounts, final payable price, Verified vs Estimated status, and quote freshness.
- **Weighted Recommendation Engine (`lib/recommendation.ts`):** Ranks offers using Best overall, Cheapest, Fastest, Highest rated, or Custom priority weights (Price, Speed, Rating, Trust & policy).
- **Smart Planner (`lib/planner-engine.ts`):** Cross-category budget optimizer for Travel, Stays, Food, and local Rides with lock/unlock selections, swap alternatives with live budget delta, Value Saver / Balanced / Comfort plan comparisons, trade-off explanations, and day-by-day itineraries.
- **Grounded AI Search Assistant (`lib/assistant-engine.ts`):** Extracts budget, city, dietary filters, and ranking goals from natural language and queries PostgreSQL directly to return structured comparison tables, photographic previews, and editable preferences.
- **Zero Local Storage:** Every piece of persistent state (selected city, priority weights, saved items, cart items, comparison history, saved plans, AI threads, and My Savings ledger) is stored in **PostgreSQL** via an HTTP-only session cookie (`worthit_sid`) and optional authenticated user cookie (`worthit_auth`).
- **Honest Savings Ledger:** New visitors start with zero fake statistics, testimonials, or user counts. Savings are recorded only when a user explicitly selects a compared option.

## Online PostgreSQL Setup (Neon or Supabase)

1. Create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Copy `.env.example` to `.env`:

```bash
copy .env.example .env
```

3. Set both `DATABASE_URL` (pooled connection string) and `DIRECT_URL` (direct/unpooled connection string) in `.env`, plus a strong random `AUTH_SECRET`.
4. Push the Prisma schema and seed the catalog:

```bash
npm install
npx prisma db push
npm run db:seed
```

5. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Local PostgreSQL (Optional via Docker)

```bash
docker compose up -d
copy .env.example .env
npx prisma db push
npm run db:seed
npm run dev
```

## Demo Account

Seeded with zero pre-populated fake savings:

- **Email:** `demo@worthit.app`
- **Password:** `WorthItDemo123!`

## Asset Attribution

All photographic assets under `public/images/` are openly licensed real photographs downloaded locally from Wikimedia Commons and Openverse. See [`ASSET_ATTRIBUTION.md`](./ASSET_ATTRIBUTION.md) or visit `/attribution` in the running app.

> Listings reflect simulated merchant/provider quotes for demonstration. All photographs are representative licensed photography and are not presented as official images of specific real properties or restaurants.

## Scripts

- `npm run dev` — Start Next.js dev server
- `npm run typecheck` — TypeScript strict type verification
- `npm run lint` — ESLint check
- `npm run build` — Generate Prisma client and build production bundle
- `npm run db:push` — Push Prisma schema to PostgreSQL
- `npm run db:seed` — Seed cities, providers, and catalog items (idempotent)
