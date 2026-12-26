"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  UtensilsCrossed,
  Car,
  Building2,
  Plane,
  ShoppingBasket,
  ShoppingBag,
  Search,
  Sparkles,
  MapPin,
  Calendar,
  Users,
} from "lucide-react";
import { useApp } from "./AppContext";
import { SafeImage } from "./SafeImage";
import { cn } from "@/lib/utils";
import type { CategoryKey } from "@/lib/types";

const TABS: Array<{
  key: CategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  suggestions: string[];
}> = [
  {
    key: "FOOD",
    label: "Food",
    icon: UtensilsCrossed,
    suggestions: ["Hyderabadi biryani", "Vegetarian thali", "Wood-fired pizza"],
  },
  {
    key: "RIDES",
    label: "Rides",
    icon: Car,
    suggestions: ["Airport EV cab", "Quick auto ride", "Compact AC sedan"],
  },
  {
    key: "STAYS",
    label: "Stays",
    icon: Building2,
    suggestions: ["Goa resort with pool", "Free cancellation hotel", "Jaipur heritage haveli"],
  },
  {
    key: "TRAVEL",
    label: "Travel",
    icon: Plane,
    suggestions: ["Bengaluru to Goa flight", "Overnight sleeper bus", "Delhi to Jaipur train"],
  },
  {
    key: "GROCERIES",
    label: "Groceries",
    icon: ShoppingBasket,
    suggestions: ["Fresh vegetables basket", "Milk & eggs pack", "Basmati rice combo"],
  },
  {
    key: "SHOPPING",
    label: "Shopping",
    icon: ShoppingBag,
    suggestions: ["ANC wireless headphones", "Running shoes", "14\" ultrabook laptop"],
  },
];

export function HeroSearch() {
  const router = useRouter();
  const { selectedCity, setAssistantOpen } = useApp();
  const [activeTab, setActiveTab] = useState<CategoryKey>("FOOD");

  // Dynamic category-specific form fields
  const [query, setQuery] = useState("");
  const [dietary, setDietary] = useState("ALL");
  const [pickup, setPickup] = useState("Indiranagar 100ft Rd");
  const [dropoff, setDropoff] = useState("Koramangala 4th Block");
  const [origin, setOrigin] = useState("Bengaluru");
  const [destination, setDestination] = useState("Goa");
  const [guests, setGuests] = useState("2");
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const currentTab = TABS.find((t) => t.key === activeTab) || TABS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({ category: activeTab });
    if (activeTab === "RIDES") {
      params.set("pickup", pickup);
      params.set("dropoff", dropoff);
      if (query) params.set("q", query);
    } else if (activeTab === "TRAVEL") {
      params.set("origin", origin.toLowerCase());
      params.set("destination", destination.toLowerCase());
      params.set("date", travelDate);
      params.set("passengers", guests);
      if (query) params.set("q", query);
    } else if (activeTab === "STAYS") {
      params.set("city", query.trim() ? "all" : selectedCity);
      params.set("guests", guests);
      params.set("date", travelDate);
      if (query) params.set("q", query);
    } else {
      if (query) params.set("q", query);
      if (activeTab === "FOOD" && dietary !== "ALL") params.set("dietary", dietary);
      params.set("city", selectedCity);
    }
    router.push(`/explore?${params.toString()}`);
  };

  return (
    <section className="relative overflow-hidden bg-[#14213D]">
      {/* Real destination skyline photography with restrained readability scrim */}
      <div className="absolute inset-0">
        <SafeImage
          src="/images/hero/hero-travel-city.jpg"
          alt="City skyline at sunset"
          priority
          sizes="100vw"
          className="object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#14213D]/80 via-[#14213D]/60 to-[#14213D]/88" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-20 lg:px-8">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
            Everything you need.
            <br />
            At a better price.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Compare food, rides, stays and travel. Find what works best for your budget and
            preferences.
          </p>
        </div>

        {/* Interactive Search Console */}
        <div className="mt-8 rounded-xl border border-white/15 bg-white p-2 shadow-xl sm:p-3">
          {/* Category Tabs */}
          <div className="relative">
          <div className="flex items-center gap-1 overflow-x-auto pb-2 pr-6 no-scrollbar sm:pb-3 sm:pr-0" role="tablist" aria-label="Search categories">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "relative flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition",
                    active
                      ? "bg-[#14213D] text-white"
                      : "text-[#475569] hover:bg-[#F6F7F9] hover:text-[#111827]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none absolute top-0 right-0 bottom-2 w-8 bg-gradient-to-l from-white to-transparent sm:hidden" />
          </div>

          {/* Dynamic Category Form */}
          <AnimatePresence mode="wait">
            <motion.form
              key={activeTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              onSubmit={handleSubmit}
              className="grid gap-2 border-t border-[#E5E7EB] pt-3 sm:grid-cols-12"
            >
              {activeTab === "RIDES" ? (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#15803D]" />
                    <input
                      value={pickup}
                      onChange={(e) => setPickup(e.target.value)}
                      placeholder="Pickup location"
                      className="w-full bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <input
                      value={dropoff}
                      onChange={(e) => setDropoff(e.target.value)}
                      placeholder="Destination"
                      className="w-full bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
                    />
                  </div>
                </>
              ) : activeTab === "TRAVEL" ? (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-3">
                    <MapPin className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <select
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      aria-label="Origin city"
                      className="w-full bg-transparent text-sm font-medium text-[#111827] focus:outline-none"
                    >
                      <option value="Bengaluru">From: Bengaluru</option>
                      <option value="Mumbai">From: Mumbai</option>
                      <option value="Delhi">From: New Delhi</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-3">
                    <MapPin className="h-4 w-4 shrink-0 text-[#2563EB]" />
                    <select
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      aria-label="Destination city"
                      className="w-full bg-transparent text-sm font-medium text-[#111827] focus:outline-none"
                    >
                      <option value="Goa">To: Goa</option>
                      <option value="Jaipur">To: Jaipur</option>
                      <option value="Mumbai">To: Mumbai</option>
                      <option value="Delhi">To: New Delhi</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-2">
                    <Calendar className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <input
                      type="date"
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full bg-transparent text-sm text-[#111827] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-2">
                    <Users className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <select
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      aria-label="Passengers"
                      className="w-full bg-transparent text-sm text-[#111827] focus:outline-none"
                    >
                      <option value="1">1 pax</option>
                      <option value="2">2 pax</option>
                      <option value="3">3 pax</option>
                      <option value="4">4 pax</option>
                    </select>
                  </div>
                </>
              ) : activeTab === "STAYS" ? (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-5">
                    <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="City, neighborhood, or hotel style (e.g. Goa resort)"
                      className="w-full bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-3">
                    <Calendar className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <input
                      type="date"
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full bg-transparent text-sm text-[#111827] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-2">
                    <Users className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <select
                      value={guests}
                      onChange={(e) => setGuests(e.target.value)}
                      aria-label="Guests"
                      className="w-full bg-transparent text-sm text-[#111827] focus:outline-none"
                    >
                      <option value="1">1 guest</option>
                      <option value="2">2 guests</option>
                      <option value="4">4 guests</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5",
                      activeTab === "FOOD" ? "sm:col-span-7" : "sm:col-span-10"
                    )}
                  >
                    <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        activeTab === "FOOD"
                          ? "Search biryani, pizza, dosa..."
                          : activeTab === "GROCERIES"
                          ? "Search veggies, milk, rice..."
                          : "Search headphones, shoes, laptops..."
                      }
                      className="w-full bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
                    />
                  </div>
                  {activeTab === "FOOD" && (
                    <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2.5 sm:col-span-3">
                      <select
                        value={dietary}
                        onChange={(e) => setDietary(e.target.value)}
                        aria-label="Dietary preference"
                        className="w-full bg-transparent text-sm font-medium text-[#111827] focus:outline-none"
                      >
                        <option value="ALL">All diets</option>
                        <option value="VEG">Vegetarian</option>
                        <option value="VEGAN">Vegan</option>
                        <option value="NON_VEG">Non-veg</option>
                      </select>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] sm:col-span-2"
              >
                <Search className="h-4 w-4" />
                <span>Compare</span>
              </button>
            </motion.form>
          </AnimatePresence>

          {/* Compact natural-language suggestions */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#64748B]">Try:</span>
              {currentTab.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setQuery(s);
                    router.push(`/explore?category=${activeTab}&q=${encodeURIComponent(s)}`);
                  }}
                  className="rounded-md bg-[#F6F7F9] px-2.5 py-1 text-xs font-medium text-[#334155] transition hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  {s}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAssistantOpen(true, `Find the best ${activeTab.toLowerCase()} option in ${selectedCity} under budget`)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask in natural language
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
