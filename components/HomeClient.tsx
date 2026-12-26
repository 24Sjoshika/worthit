"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Star,
  Clock,
  CheckCircle2,
  Bookmark,
  ShieldCheck,
  Sparkles,
  CalendarRange,
  History,
} from "lucide-react";
import { HeroSearch } from "./HeroSearch";
import { SafeImage } from "./SafeImage";
import { useApp } from "./AppContext";
import { formatDuration, formatINR, slugToLabel } from "@/lib/utils";
import type { CatalogItemView } from "@/lib/types";

interface HomeProps {
  initialFood: CatalogItemView[];
  initialStays: CatalogItemView[];
  initialTravel: CatalogItemView[];
  initialRides: CatalogItemView[];
  initialGroceries: CatalogItemView[];
  initialShopping: CatalogItemView[];
  dbConnected: boolean;
}

export function HomeClient({
  initialFood,
  initialStays,
  initialTravel,
  initialGroceries,
  initialShopping,
  dbConnected,
}: HomeProps) {
  const { setSavedCount, notify, setAssistantOpen } = useApp();
  const [recentComparisons, setRecentComparisons] = useState<
    Array<{ id: string; category: string; query: string; estimatedSavings: number; createdAt: string }>
  >([]);
  const [savedPlans, setSavedPlans] = useState<
    Array<{ id: string; title: string; totalBudget: number; totalCost: number; destinationCity: string }>
  >([]);

  useEffect(() => {
    // Load strictly user-generated workspace history from PostgreSQL (never fabricated)
    if (!dbConnected) return;
    fetch("/api/savings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.recentComparisons) setRecentComparisons(data.recentComparisons.slice(0, 4));
        if (data?.savedPlans) setSavedPlans(data.savedPlans.slice(0, 3));
      })
      .catch(() => {});
  }, [dbConnected]);

  const handleSave = async (item: CatalogItemView) => {
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId: item.id, offerId: item.bestOffer?.id }),
      });
      if (res.ok) {
        const d = await res.json();
        setSavedCount(d.count);
        notify(`Saved ${item.title}`, "success");
      }
    } catch {
      notify("Connect PostgreSQL to save items", "error");
    }
  };

  const featuredCompare = initialFood[0];
  const featuredStay = initialStays[0];
  const secondaryStays = initialStays.slice(1, 4);

  return (
    <div>
      {/* 1. Photography-driven Hero Search */}
      <HeroSearch />

      {/* Database setup notice banner only if env var not connected yet */}
      {!dbConnected && (
        <div className="border-b border-[#D97706]/30 bg-[#FFFBEB] px-4 py-3 text-center text-xs font-medium text-[#92400E]">
          Connect an online PostgreSQL database (Neon or Supabase) via <code>DATABASE_URL</code> and run{" "}
          <code>npx prisma db push && npm run db:seed</code> to enable live catalog & persistent workspace data.
        </div>
      )}

      {/* 2. Horizontal Food Discovery Row (Swiggy/Zomato-style visual clarity) */}
      {initialFood.length > 0 && (
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Food discovery
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
              Popular dishes, true payable prices
            </h2>
          </div>
          <Link
            href="/explore?category=FOOD"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#2563EB] hover:underline"
          >
            Explore food <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 flex gap-4 overflow-x-auto pb-3 no-scrollbar">
          {initialFood.slice(0, 6).map((item, idx) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className="group w-[270px] shrink-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#CBD5E1] hover:shadow-md"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F6F7F9]">
                <SafeImage
                  src={item.imageUrl}
                  alt={item.imageAlt}
                  className="transition-transform duration-300 group-hover:scale-[1.03]"
                  showRepresentativeTag
                />
                <button
                  type="button"
                  onClick={() => void handleSave(item)}
                  aria-label={`Save ${item.title}`}
                  className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-sm transition hover:bg-white hover:text-[#2563EB]"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              </div>
              <div className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate font-display text-[15px] font-bold text-[#111827]">
                    {item.title}
                  </h3>
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#F6F7F9] px-1.5 py-0.5 text-xs font-semibold text-[#111827] tabular-nums">
                    <Star className="h-3 w-3 fill-[#15803D] text-[#15803D]" />
                    {item.rating.toFixed(1)}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#64748B]">{item.subtitle}</p>
                <div className="mt-3 flex items-baseline justify-between border-t border-[#E5E7EB] pt-2.5">
                  <div>
                    <span className="tabular-nums text-base font-bold text-[#14213D]">
                      {formatINR(item.bestOffer?.finalPrice ?? 0)}
                    </span>
                    <span className="ml-1.5 text-[11px] text-[#64748B]">
                      via {item.bestOffer?.providerName}
                    </span>
                  </div>
                  {item.maxSpread > 0 && (
                    <span className="tabular-nums text-[11px] font-semibold text-[#15803D]">
                      Save {formatINR(item.maxSpread)}
                    </span>
                  )}
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </section>
      )}

      {/* Compact photography-driven category strip shown only when DB catalog is not yet connected */}
      {!dbConnected && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Platform coverage
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
                Six categories, one transparent comparison engine
              </h2>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { href: "/explore?category=FOOD", label: "Food", img: "/images/food/hyderabadi-biryani.jpg" },
              { href: "/explore?category=RIDES", label: "Rides", img: "/images/rides/sedan-car.jpg" },
              { href: "/explore?category=STAYS", label: "Stays", img: "/images/stays/resort-pool.jpg" },
              { href: "/explore?category=TRAVEL", label: "Travel", img: "/images/travel/express-train.jpg" },
              { href: "/explore?category=GROCERIES", label: "Groceries", img: "/images/groceries/fresh-vegetables.jpg" },
              { href: "/explore?category=SHOPPING", label: "Shopping", img: "/images/shopping/wireless-headphones.jpg" },
            ].map((cat) => (
              <Link
                key={cat.label}
                href={cat.href}
                className="group overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#2563EB] hover:shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6F7F9]">
                  <SafeImage
                    src={cat.img}
                    alt={`${cat.label} representative photo`}
                    className="transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <p className="px-3 py-2.5 font-display text-sm font-bold text-[#14213D]">
                  {cat.label}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3. Editorial Price Breakdown Preview Strip (#F6F7F9 secondary bg) */}
      {featuredCompare && (
        <section className="border-y border-[#E5E7EB] bg-[#F6F7F9]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Full checkout transparency
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#14213D] sm:text-3xl">
                Compare final payable price, not sticker price.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                Every quote breaks down base fare, platform and delivery fees, taxes, and active
                discounts side by side—clearly marking verified quotes versus estimates.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/compare?category=FOOD"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14213D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E293B]"
                >
                  Open full comparison <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setAssistantOpen(true, `Compare providers for ${featuredCompare.title}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F6F7F9]"
                >
                  <Sparkles className="h-4 w-4 text-[#2563EB]" /> Ask Assistant
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
                  <div>
                    <p className="text-sm font-bold text-[#111827]">{featuredCompare.title}</p>
                    <p className="text-xs text-[#64748B]">{featuredCompare.subtitle}</p>
                  </div>
                  <span className="rounded-md bg-[#F6F7F9] px-2.5 py-1 text-[11px] font-medium text-[#64748B]">
                    Sample live breakdown
                  </span>
                </div>
                <div className="divide-y divide-[#E5E7EB]">
                  {featuredCompare.offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#111827]">
                            {offer.providerName}
                          </span>
                          {offer.isBestMatch && (
                            <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                              Best match
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            {offer.priceStatus === "VERIFIED" ? (
                              <ShieldCheck className="h-3 w-3 text-[#15803D]" />
                            ) : (
                              <Clock className="h-3 w-3 text-[#D97706]" />
                            )}
                            {offer.priceStatus === "VERIFIED" ? "Verified" : "Estimated"}
                          </span>
                          <span>·</span>
                          <span>{offer.etaMins ? `${offer.etaMins} min` : offer.freshnessLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
                        <div className="hidden text-right sm:block">
                          <span className="block text-[#64748B]">Base</span>
                          <span className="font-medium text-[#111827]">{formatINR(offer.basePrice)}</span>
                        </div>
                        <div className="hidden text-right sm:block">
                          <span className="block text-[#64748B]">Fees & tax</span>
                          <span className="font-medium text-[#111827]">
                            +{formatINR(offer.fees + offer.taxes)}
                          </span>
                        </div>
                        {offer.discount > 0 && (
                          <div className="hidden text-right sm:block">
                            <span className="block text-[#64748B]">Discount</span>
                            <span className="font-semibold text-[#15803D]">
                              −{formatINR(offer.discount)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-[78px] text-right">
                          <span className="block text-[#64748B]">Payable</span>
                          <span className="text-base font-bold text-[#14213D]">
                            {formatINR(offer.finalPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. Asymmetric Accommodation Editorial Layout (Airbnb/Booking inspired) */}
      {initialStays.length > 0 && (
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              Hotels & stays
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
              Compare verified room rates & cancellation terms
            </h2>
          </div>
          <Link
            href="/explore?category=STAYS"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#2563EB] hover:underline"
          >
            View list & map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {featuredStay && (
            <Link
              href={`/explore?category=STAYS&q=${encodeURIComponent(featuredStay.title)}`}
              className="group relative overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:col-span-7"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F6F7F9] lg:h-full lg:min-h-[380px]">
                <SafeImage
                  src={featuredStay.imageUrl}
                  alt={featuredStay.imageAlt}
                  className="transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/85 via-[#111827]/20 to-transparent" />
                <div className="absolute right-0 bottom-0 left-0 p-6 text-white">
                  <div className="flex items-center gap-2 text-xs font-medium text-white/90">
                    <span className="rounded bg-white/20 px-2 py-0.5 backdrop-blur-sm">
                      Representative photo
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-white text-white" />
                      {featuredStay.rating.toFixed(1)} ({featuredStay.reviewCount.toLocaleString("en-IN")})
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-bold">{featuredStay.title}</h3>
                  <p className="mt-1 text-sm text-white/85">{featuredStay.subtitle}</p>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="tabular-nums text-xl font-bold">
                      {formatINR(featuredStay.bestOffer?.finalPrice ?? 0)}
                    </span>
                    <span className="text-xs text-white/80">
                      total / night incl. taxes via {featuredStay.bestOffer?.providerName}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          <div className="flex flex-col gap-4 lg:col-span-5">
            {secondaryStays.map((stay) => (
              <Link
                key={stay.id}
                href={`/explore?category=STAYS&q=${encodeURIComponent(stay.title)}`}
                className="group flex gap-4 rounded-xl border border-[#E5E7EB] bg-white p-3 transition hover:border-[#CBD5E1] hover:shadow-sm"
              >
                <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9]">
                  <SafeImage
                    src={stay.imageUrl}
                    alt={stay.imageAlt}
                    className="transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate font-display text-sm font-bold text-[#111827]">
                        {stay.title}
                      </h3>
                      <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#111827]">
                        <Star className="h-3 w-3 fill-[#15803D] text-[#15803D]" />
                        {stay.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">{stay.subtitle}</p>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="tabular-nums text-sm font-bold text-[#14213D]">
                      {formatINR(stay.bestOffer?.finalPrice ?? 0)}
                      <span className="ml-1 text-xs font-normal text-[#64748B]">/ night</span>
                    </span>
                    <span className="text-[11px] font-medium text-[#15803D]">
                      {stay.bestOffer?.providerName}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* 5. Signature Midnight Navy Smart Planner Showcase */}
      <section className="bg-[#14213D] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
              <CalendarRange className="h-3.5 w-3.5 text-[#60A5FA]" />
              Cross-category optimization
            </div>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Plan an entire trip inside one strict budget.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-white/80">
              Tell Smart Planner your total budget, travelers, and preferences. It optimizes
              flights or trains, hotels, dining, and local rides together—then lets you lock any
              selection and re-optimize the rest in real time.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-white/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                Interactive lock & swap controls with live budget delta
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                Value Saver, Balanced, and Comfort alternative plans
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                Honest trade-off explanations & verified quote confidence
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                Open Smart Planner <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/planner?preset=goa"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Try Goa weekend example
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-6">
            <div className="relative col-span-2 aspect-[16/9] overflow-hidden rounded-xl border border-white/10">
              <SafeImage
                src="/images/hero/planner-goa-coast.jpg"
                alt="Goa coastal destination"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/70 to-transparent" />
              <div className="absolute bottom-3 left-4">
                <p className="text-xs font-medium text-white/80">Popular route</p>
                <p className="font-display text-base font-bold text-white">Bengaluru → Goa</p>
              </div>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/10">
              <SafeImage src="/images/hero/planner-jaipur-fort.jpg" alt="Jaipur architecture" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/70 to-transparent" />
              <p className="absolute bottom-3 left-3 font-display text-sm font-bold text-white">
                Jaipur Heritage
              </p>
            </div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/10">
              <SafeImage src="/images/hero/planner-kerala-backwaters.jpg" alt="Kerala backwaters" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/70 to-transparent" />
              <p className="absolute bottom-3 left-3 font-display text-sm font-bold text-white">
                Coastal Getaways
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Structured Travel Table Preview + Groceries & Shopping Row */}
      {(initialTravel.length > 0 || initialGroceries.length > 0 || initialShopping.length > 0) && (
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Long-distance travel
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
                  Flights, trains & sleeper coaches
                </h2>
              </div>
              <Link
                href="/explore?category=TRAVEL"
                className="text-sm font-semibold text-[#2563EB] hover:underline"
              >
                Compare routes
              </Link>
            </div>

            <div className="mt-5 overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-[#E5E7EB] bg-[#F6F7F9] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Route & Mode</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Best Provider</th>
                    <th className="px-4 py-3 text-right">Total Fare</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {initialTravel.slice(0, 4).map((t) => {
                    const attrs = t.attributes as Record<string, unknown>;
                    return (
                      <tr key={t.id} className="transition hover:bg-[#F6F7F9]/60">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#111827]">{t.title}</p>
                          <p className="text-xs text-[#64748B]">
                            {String(attrs.mode || "")} · {String(attrs.departureTime || "")} →{" "}
                            {String(attrs.arrivalTime || "")}
                          </p>
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-[#334155]">
                          {formatDuration(t.bestOffer?.durationMins)}
                        </td>
                        <td className="px-4 py-3.5 text-[#334155]">
                          {t.bestOffer?.providerName}
                        </td>
                        <td className="tabular-nums px-4 py-3.5 text-right font-bold text-[#14213D]">
                          {formatINR(t.bestOffer?.finalPrice ?? 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Everyday essentials
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#14213D]">
                  Groceries & shopping
                </h2>
              </div>
              <Link
                href="/explore?category=GROCERIES"
                className="text-sm font-semibold text-[#2563EB] hover:underline"
              >
                Browse all
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {[...initialGroceries.slice(0, 2), ...initialShopping.slice(0, 2)].map((item) => (
                <Link
                  key={item.id}
                  href={`/explore?category=${item.category}&q=${encodeURIComponent(item.title.split(" ")[0])}`}
                  className="group overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#CBD5E1] hover:shadow-sm"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F6F7F9]">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      {item.category}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-bold text-[#111827]">{item.title}</p>
                    <p className="tabular-nums mt-1 text-sm font-semibold text-[#14213D]">
                      {formatINR(item.bestOffer?.finalPrice ?? 0)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 7. Personal Workspace History — ONLY shown when real DB records exist */}
      {(recentComparisons.length > 0 || savedPlans.length > 0) && (
        <section className="border-t border-[#E5E7EB] bg-[#F6F7F9]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 text-[#14213D]">
              <History className="h-5 w-5 text-[#2563EB]" />
              <h2 className="font-display text-xl font-bold">Your recent workspace activity</h2>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {savedPlans.map((plan) => (
                <Link
                  key={plan.id}
                  href={`/planner?load=${plan.id}`}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition hover:border-[#2563EB]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                    Saved plan
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-[#111827]">
                    {plan.title}
                  </h3>
                  <p className="tabular-nums mt-2 text-sm text-[#64748B]">
                    {formatINR(plan.totalCost)} of {formatINR(plan.totalBudget)} budget ·{" "}
                    {slugToLabel(plan.destinationCity)}
                  </p>
                </Link>
              ))}
              {recentComparisons.map((c) => (
                <Link
                  key={c.id}
                  href={`/compare?category=${c.category}`}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition hover:border-[#2563EB]"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Recent comparison · {c.category}
                  </p>
                  <h3 className="mt-1 truncate text-sm font-bold text-[#111827]">{c.query}</h3>
                  {c.estimatedSavings > 0 && (
                    <p className="tabular-nums mt-2 text-xs font-semibold text-[#15803D]">
                      Price spread saved: {formatINR(c.estimatedSavings)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
