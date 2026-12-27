"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  UtensilsCrossed,
  Car,
  Building2,
  Plane,
  ShoppingBasket,
  ShoppingBag,
  Search,
  Star,
  Clock,
  ShieldCheck,
  Bookmark,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Map as MapIcon,
  List,
  Plus,
  Check,
  Users,
  TrainFront,
  Bus,
} from "lucide-react";
import { SafeImage } from "./SafeImage";
import { LeafletMap } from "./LeafletMap";
import { CartDrawer } from "./CartDrawer";
import { useApp } from "./AppContext";
import { cn, formatDuration, formatINR, slugToLabel } from "@/lib/utils";
import {
  combinePriorityWeights,
  parseSortModes,
  type CatalogItemView,
  type CategoryKey,
  type OfferView,
  type SortMode,
} from "@/lib/types";

const CATEGORIES: Array<{
  key: CategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "FOOD", label: "Food", icon: UtensilsCrossed },
  { key: "RIDES", label: "Rides", icon: Car },
  { key: "STAYS", label: "Stays", icon: Building2 },
  { key: "TRAVEL", label: "Travel", icon: Plane },
  { key: "GROCERIES", label: "Groceries", icon: ShoppingBasket },
  { key: "SHOPPING", label: "Shopping", icon: ShoppingBag },
];

const SORT_OPTIONS: Array<{ key: SortMode; label: string }> = [
  { key: "best", label: "Best overall" },
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "highest_rated", label: "Highest rated" },
  { key: "custom", label: "Custom" },
];

export function ExploreClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    selectedCity,
    priorityPreset,
    weights,
    setPreferences,
    setSavedCount,
    cartCount,
    setCartCount,
    notify,
  } = useApp();

  const initialCat = ((searchParams.get("category") || "FOOD").toUpperCase() as CategoryKey) || "FOOD";
  const [category, setCategory] = useState<CategoryKey>(initialCat);
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [dietary, setDietary] = useState(searchParams.get("dietary") || "ALL");
  const [travelMode, setTravelMode] = useState<string>("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [freeCancelOnly, setFreeCancelOnly] = useState(false);
  const [sortModes, setSortModes] = useState<SortMode[]>(() => parseSortModes(priorityPreset));
  const [customWeights, setCustomWeights] = useState(weights);
  const [showCustomSliders, setShowCustomSliders] = useState(() => parseSortModes(priorityPreset).includes("custom"));
  const [cityFallback, setCityFallback] = useState(false);
  const [dataSourceNote, setDataSourceNote] = useState<string | null>(null);

  // Rides inputs
  const [pickup, setPickup] = useState(searchParams.get("pickup") || "Indiranagar 100ft Rd");
  const [dropoff, setDropoff] = useState(searchParams.get("dropoff") || "Koramangala 4th Block");

  // Stays interactive state
  const [mobileStayView, setMobileStayView] = useState<"list" | "map">("list");
  const [activeStayId, setActiveStayId] = useState<string | null>(null);

  // Expandable breakdowns + drawers
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [items, setItems] = useState<CatalogItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const paramCat = (searchParams.get("category") || "").toUpperCase() as CategoryKey;
    const qParam = searchParams.get("q");
    const id = setTimeout(() => {
      if (["FOOD", "RIDES", "STAYS", "TRAVEL", "GROCERIES", "SHOPPING"].includes(paramCat)) {
        setCategory(paramCat);
      }
      if (qParam !== null) setQuery(qParam);
    }, 0);
    return () => clearTimeout(id);
  }, [searchParams]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    const sortCsv = sortModes.join(",");
    const params = new URLSearchParams({
      category,
      sort: sortCsv,
      city: category === "TRAVEL" || category === "STAYS" ? "all" : selectedCity,
    });
    if (query.trim()) params.set("q", query.trim());
    if (category === "FOOD" && dietary !== "ALL") params.set("dietary", dietary);
    if (category === "TRAVEL" && travelMode !== "all") params.set("mode", travelMode);
    if (verifiedOnly) params.set("verifiedOnly", "true");
    if (freeCancelOnly) params.set("freeCancelOnly", "true");
    if (sortModes.includes("custom")) {
      params.set("wPrice", String(customWeights.price));
      params.set("wSpeed", String(customWeights.speed));
      params.set("wRating", String(customWeights.rating));
      params.set("wConv", String(customWeights.convenience));
    }

    try {
      const res = await fetch(`/api/catalog?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to fetch listings");
      setItems(data.items || []);
      setCityFallback(Boolean(data.cityFallback));
      setDataSourceNote(data.dataSource?.disclaimer || null);
      if (data.items?.[0]?.id && category === "STAYS") {
        setActiveStayId(data.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load catalog");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [category, sortModes, selectedCity, query, dietary, travelMode, verifiedOnly, freeCancelOnly, customWeights]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchCatalog();
    }, 120);
    return () => clearTimeout(t);
  }, [fetchCatalog]);

  const switchCategory = (cat: CategoryKey) => {
    setCategory(cat);
    setTravelMode("all");
    setExpandedIds({});
    router.replace(`/explore?category=${cat}`, { scroll: false });
  };

  const handleSortToggle = (clicked: SortMode) => {
    if (clicked === "best") {
      setSortModes(["best"]);
      setShowCustomSliders(false);
      void setPreferences("best");
      return;
    }
    if (clicked === "custom") {
      setSortModes(["custom"]);
      setShowCustomSliders(true);
      return;
    }
    setShowCustomSliders(false);
    const current = sortModes.filter((m) => m !== "best" && m !== "custom");
    const exists = current.includes(clicked);
    const next = exists ? current.filter((m) => m !== clicked) : [...current, clicked];
    const resolved: SortMode[] = next.length > 0 ? next : ["best"];
    setSortModes(resolved);
    void setPreferences(resolved.join(","), combinePriorityWeights(resolved));
  };

  const activeCombinedWeights = useMemo(
    () => combinePriorityWeights(sortModes, customWeights),
    [sortModes, customWeights]
  );

  const toggleSave = async (item: CatalogItemView) => {
    const isCurrentlySaved = item.isSaved;
    try {
      if (isCurrentlySaved) {
        const res = await fetch(`/api/saved?catalogItemId=${item.id}`, { method: "DELETE" });
        if (res.ok) {
          const d = await res.json();
          setSavedCount(d.count);
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isSaved: false } : x)));
          notify("Removed from saved", "info");
        }
      } else {
        const res = await fetch("/api/saved", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ catalogItemId: item.id, offerId: item.bestOffer?.id }),
        });
        if (res.ok) {
          const d = await res.json();
          setSavedCount(d.count);
          setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isSaved: true } : x)));
          notify(`Saved ${item.title}`, "success");
        }
      }
    } catch {
      notify("Unable to update saved items", "error");
    }
  };

  const addToCart = async (item: CatalogItemView) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId: item.id, offerId: item.bestOffer?.id, quantity: 1 }),
      });
      if (res.ok) {
        const d = await res.json();
        setCartCount(d.itemCount);
        notify(`Added ${item.title} to cart comparison`, "success");
      }
    } catch {
      notify("Unable to add to cart", "error");
    }
  };

  const recordChoice = async (item: CatalogItemView, offer: OfferView) => {
    const highPrice = item.highestOffer?.finalPrice ?? offer.finalPrice;
    try {
      const res = await fetch("/api/comparisons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: item.category,
          query: item.title,
          catalogItemIds: [item.id],
          selectedOfferId: offer.id,
          bestOfferId: item.bestOffer?.id,
          baselineHighPrice: highPrice,
          selectedFinalPrice: offer.finalPrice,
          title: item.title,
          providerName: offer.providerName,
          recordSaving: true,
        }),
      });
      if (res.ok) {
        const diff = Math.max(0, highPrice - offer.finalPrice);
        notify(
          diff > 0
            ? `Choice recorded · Saved ${formatINR(diff)} vs highest quote`
            : `Choice recorded via ${offer.providerName}`,
          "success"
        );
      }
    } catch {
      notify("Unable to record choice", "error");
    }
  };

  // Price-vs-time scatter data for Rides
  const rideScatterData = useMemo(() => {
    if (category !== "RIDES") return [];
    return items.flatMap((item) =>
      item.offers.map((o) => ({
        name: `${item.title} · ${o.providerName}`,
        price: o.finalPrice,
        time: (o.etaMins ?? 0) + (o.durationMins ?? 20),
        provider: o.providerName,
      }))
    );
  }, [category, items]);

  // Map markers for Stays
  const stayMarkers = useMemo(() => {
    if (category !== "STAYS") return [];
    return items
      .map((item) => {
        const attrs = item.attributes as Record<string, unknown>;
        const lat = Number(attrs.lat);
        const lng = Number(attrs.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          id: item.id,
          title: item.title,
          subtitle: item.subtitle,
          priceLabel: formatINR(item.bestOffer?.finalPrice ?? 0),
          lat,
          lng,
          active: activeStayId === item.id,
        };
      })
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
  }, [category, items, activeStayId]);

  const stayCenter: [number, number] = useMemo(() => {
    const active = stayMarkers.find((m) => m.id === activeStayId) || stayMarkers[0];
    return active ? [active.lat, active.lng] : [15.5186, 73.7626];
  }, [stayMarkers, activeStayId]);

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {/* Sticky Category + Filter Bar */}
      <div className="sticky top-16 z-30 border-b border-[#E5E7EB] bg-white">
        <h1 className="sr-only">
          Compare {category.toLowerCase()} prices and providers in {slugToLabel(selectedCity)}
        </h1>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="relative min-w-0 flex-1">
            <div className="flex items-center gap-1 overflow-x-auto pr-6 no-scrollbar sm:pr-0">
              {CATEGORIES.map((c) => {
                const Icon = c.icon;
                const active = category === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => switchCategory(c.key)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                      active
                        ? "bg-[#14213D] text-white"
                        : "text-[#475569] hover:bg-[#F6F7F9] hover:text-[#111827]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-7 bg-gradient-to-l from-white to-transparent sm:hidden" />
            </div>

            {(category === "FOOD" || category === "GROCERIES") && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-1.5 text-sm font-semibold text-[#111827] hover:border-[#2563EB]"
              >
                <ShoppingBag className="h-4 w-4 text-[#2563EB]" />
                <span className="hidden sm:inline">Cart</span>
                <span className="tabular-nums rounded bg-[#2563EB] px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              </button>
            )}
          </div>

          {/* Search & Ranking Controls Row */}
          <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] py-2.5">
            <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-1.5 focus-within:border-[#2563EB] focus-within:bg-white">
              <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${category.toLowerCase()}...`}
                className="w-full bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
              />
            </div>

            {category === "FOOD" && (
              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                aria-label="Dietary filter"
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827]"
              >
                <option value="ALL">All diets</option>
                <option value="VEG">Vegetarian</option>
                <option value="VEGAN">Vegan</option>
                <option value="NON_VEG">Non-veg</option>
              </select>
            )}

            <button
              type="button"
              onClick={() => setVerifiedOnly((v) => !v)}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                verifiedOnly
                  ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                  : "border-[#E5E7EB] bg-white text-[#475569] hover:text-[#111827]"
              )}
            >
              Verified only
            </button>

            {category === "STAYS" && (
              <button
                type="button"
                onClick={() => setFreeCancelOnly((v) => !v)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                  freeCancelOnly
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E5E7EB] bg-white text-[#475569] hover:text-[#111827]"
                )}
              >
                Free cancellation
              </button>
            )}

            {/* Multi-select Priority Sort Switcher */}
            <div className="relative min-w-0 max-w-full">
            <div
              className="flex items-center gap-1 overflow-x-auto pr-5 no-scrollbar rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-0.5 sm:pr-0.5"
              role="group"
              aria-label="Combine priority filters"
            >
              {SORT_OPTIONS.map((opt) => {
                const isActive = sortModes.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSortToggle(opt.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition",
                      isActive
                        ? opt.key === "best" || opt.key === "custom"
                          ? "bg-[#14213D] text-white shadow-xs"
                          : "bg-[#2563EB] text-white shadow-xs"
                        : "text-[#64748B] hover:bg-white/70 hover:text-[#111827]"
                    )}
                  >
                    {isActive && opt.key !== "best" && opt.key !== "custom" && (
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    )}
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute top-0.5 right-0.5 bottom-0.5 w-6 rounded-r-lg bg-gradient-to-l from-[#F6F7F9] to-transparent sm:hidden" />
            </div>
          </div>

          {sortModes.length > 1 && !sortModes.includes("custom") && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] py-1.5 text-[11px] text-[#475569]">
              <span className="font-medium">
                Combined priority:{" "}
                <strong className="text-[#14213D]">
                  {sortModes.map((m) => (m === "highest_rated" ? "Highest rated" : m.charAt(0).toUpperCase() + m.slice(1))).join(" + ")}
                </strong>
                <span className="ml-2 tabular-nums text-[#64748B]">
                  (Price {activeCombinedWeights.price}% · Speed {activeCombinedWeights.speed}% · Rating {activeCombinedWeights.rating}%)
                </span>
              </span>
              <button
                type="button"
                onClick={() => handleSortToggle("best")}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Reset
              </button>
            </div>
          )}

          {/* Expandable Custom Priority Sliders */}
          <AnimatePresence>
            {showCustomSliders && sortModes.includes("custom") && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden border-t border-[#E5E7EB]"
              >
                <div className="grid gap-4 py-3 sm:grid-cols-4">
                  {(
                    [
                      ["price", "Price weight"],
                      ["speed", "Speed weight"],
                      ["rating", "Rating weight"],
                      ["convenience", "Trust & policy"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="block text-xs">
                      <div className="mb-1 flex justify-between font-medium text-[#334155]">
                        <span>{label}</span>
                        <span className="tabular-nums font-bold text-[#2563EB]">
                          {customWeights[key]}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={customWeights[key]}
                        onChange={(e) => {
                          const next = { ...customWeights, [key]: Number(e.target.value) };
                          setCustomWeights(next);
                        }}
                        onMouseUp={() => void setPreferences("custom", customWeights)}
                        onTouchEnd={() => void setPreferences("custom", customWeights)}
                        className="w-full accent-[#2563EB]"
                      />
                    </label>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Main Category Content Area */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {category === "FOOD" && dataSourceNote && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs text-[#64748B]">
            <span>{dataSourceNote}</span>
            <span className="shrink-0 rounded bg-[#F6F7F9] px-2 py-0.5 font-medium text-[#475569] tabular-nums">
              {items.length} dishes shown
            </span>
          </div>
        )}

        {cityFallback && (
          <div className="mb-4 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs text-[#64748B]">
            Showing listings across all supported cities because {slugToLabel(selectedCity)} has
            no exact matches for these filters.
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-[#DC2626]/30 bg-white p-5 text-sm text-[#DC2626]">
            <p className="font-semibold">Unable to load listings</p>
            <p className="mt-1 text-xs text-[#64748B]">{error}</p>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
                <div className="aspect-[16/10] animate-pulse bg-[#E5E7EB]" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[#E5E7EB]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#F1F5F9]" />
                  <div className="h-6 w-1/3 animate-pulse rounded bg-[#E5E7EB]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? null : items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <SlidersHorizontal className="mx-auto h-8 w-8 text-[#64748B]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#14213D]">
              No matching options found
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              {category === "FOOD"
                ? "Try clearing your search text, switching dietary filters, or toggling off Verified only."
                : "Try clearing your search text or adjusting active filters."}
            </p>
          </div>
        ) : category === "RIDES" ? (
          /* ===================== RIDES: MAP-CENTRIC SPLIT LAYOUT ===================== */
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              {/* Pickup / Dropoff Inputs */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <h2 className="font-display text-sm font-bold text-[#14213D]">Route details</h2>
                <div className="mt-3 space-y-2">
                  <input
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    placeholder="Pickup location"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  <input
                    value={dropoff}
                    onChange={(e) => setDropoff(e.target.value)}
                    placeholder="Destination"
                    className="w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <LeafletMap
                center={[12.9568, 77.6326]}
                zoom={13}
                className="h-[280px]"
                markers={[]}
                route={{
                  from: [12.9784, 77.6408],
                  to: [12.9352, 77.6245],
                  fromLabel: pickup,
                  toLabel: dropoff,
                }}
              />

              {/* Price vs Time Scatter Plot */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <h3 className="font-display text-sm font-bold text-[#14213D]">
                  Fare vs total travel time
                </h3>
                <p className="text-xs text-[#64748B]">
                  Bottom-left options offer the quickest and lowest-cost balance.
                </p>
                <div className="mt-3 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 10, right: 12, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis
                        type="number"
                        dataKey="time"
                        name="Total min"
                        unit="m"
                        tick={{ fontSize: 11, fill: "#64748B" }}
                      />
                      <YAxis
                        type="number"
                        dataKey="price"
                        name="Fare"
                        unit="₹"
                        tick={{ fontSize: 11, fill: "#64748B" }}
                        width={46}
                      />
                      <Tooltip
                        formatter={(value, name) =>
                          name === "Fare" ? formatINR(Number(value)) : `${value} min`
                        }
                        labelFormatter={() => ""}
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid #E5E7EB",
                          fontSize: 12,
                        }}
                      />
                      <Scatter data={rideScatterData} fill="#2563EB" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              {items.map((item) => {
                const attrs = item.attributes as Record<string, unknown>;
                return (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#CBD5E1]"
                  >
                    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                      <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9] sm:w-36">
                        <SafeImage src={item.imageUrl} alt={item.imageAlt} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-display text-base font-bold text-[#111827]">
                                {item.title}
                              </h3>
                              {item.isBestMatch && (
                                <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                  Best match
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#64748B]">
                              <span className="inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" /> {String(attrs.capacity || 4)} seats
                              </span>
                              {" · "}
                              {attrs.ac ? "AC" : "Non-AC"}
                              {" · "}
                              {String(attrs.distanceKm || 8.4)} km estimate
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="tabular-nums text-lg font-bold text-[#14213D]">
                              {formatINR(item.bestOffer?.finalPrice ?? 0)}
                            </span>
                            <p className="text-[11px] text-[#64748B]">
                              {item.bestOffer?.etaMins ? `${item.bestOffer.etaMins} min pickup` : ""}
                            </p>
                          </div>
                        </div>

                        {/* Provider-specific fare strips */}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {item.offers.map((offer) => (
                            <div
                              key={offer.id}
                              className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-[#111827]">
                                  {offer.providerName}
                                </span>
                                <span className="ml-1.5 text-[#64748B]">
                                  {offer.etaMins}m pickup
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="tabular-nums font-bold text-[#14213D]">
                                  {formatINR(offer.finalPrice)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void recordChoice(item, offer)}
                                  className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2563EB] border border-[#E5E7EB] hover:border-[#2563EB]"
                                >
                                  Pick
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : category === "STAYS" ? (
          /* ===================== STAYS: LIST & MAP SPLIT LAYOUT ===================== */
          <div>
            <div className="mb-4 flex items-center justify-between lg:hidden">
              <span className="text-xs font-medium text-[#64748B]">{items.length} properties</span>
              <button
                type="button"
                onClick={() => setMobileStayView((v) => (v === "list" ? "map" : "list"))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#14213D]"
              >
                {mobileStayView === "list" ? (
                  <>
                    <MapIcon className="h-3.5 w-3.5" /> Show map
                  </>
                ) : (
                  <>
                    <List className="h-3.5 w-3.5" /> Show list
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div
                className={cn(
                  "space-y-4 lg:col-span-7",
                  mobileStayView === "map" ? "hidden lg:block" : "block"
                )}
              >
                {items.map((item) => {
                  const attrs = item.attributes as Record<string, unknown>;
                  const amenities = Array.isArray(attrs.amenities) ? (attrs.amenities as string[]) : [];
                  const expanded = Boolean(expandedIds[item.id]);
                  return (
                    <article
                      key={item.id}
                      onMouseEnter={() => setActiveStayId(item.id)}
                      className={cn(
                        "overflow-hidden rounded-xl border bg-white transition",
                        activeStayId === item.id
                          ? "border-[#2563EB] shadow-md"
                          : "border-[#E5E7EB] hover:border-[#CBD5E1]"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row">
                        <div className="relative aspect-[16/10] w-full shrink-0 bg-[#F6F7F9] sm:aspect-auto sm:w-60">
                          <SafeImage src={item.imageUrl} alt={item.imageAlt} showRepresentativeTag />
                        </div>
                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-medium text-[#64748B]">
                                  {String(attrs.area || slugToLabel(item.citySlug))} ·{" "}
                                  {String(attrs.roomType || "Room")}
                                </p>
                                <h3 className="mt-0.5 font-display text-lg font-bold text-[#111827]">
                                  {item.title}
                                </h3>
                              </div>
                              <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-md bg-[#14213D] px-2 py-1 text-xs font-bold text-white">
                                <Star className="h-3 w-3 fill-white" />
                                {item.rating.toFixed(1)}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {amenities.slice(0, 4).map((a) => (
                                <span
                                  key={a}
                                  className="rounded bg-[#F6F7F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]"
                                >
                                  {a}
                                </span>
                              ))}
                            </div>

                            <p className="mt-2 text-xs text-[#15803D]">
                              {String(attrs.cancellation || item.bestOffer?.serviceConditions || "")}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#E5E7EB] pt-3">
                            <div>
                              <span className="text-[11px] text-[#64748B]">
                                Best total via {item.bestOffer?.providerName}
                              </span>
                              <div className="flex items-baseline gap-2">
                                <span className="tabular-nums text-xl font-bold text-[#14213D]">
                                  {formatINR(item.bestOffer?.finalPrice ?? 0)}
                                </span>
                                <span className="text-xs text-[#64748B]">/ night incl. tax</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void toggleSave(item)}
                                className={cn(
                                  "rounded-lg border p-2 transition",
                                  item.isSaved
                                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                                    : "border-[#E5E7EB] text-[#64748B] hover:text-[#111827]"
                                )}
                                aria-label="Save property"
                              >
                                <Bookmark className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                              >
                                {item.offers.length} rates
                                {expanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {expanded && (
                        <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB] bg-[#F6F7F9] px-4">
                          {item.offers.map((offer) => (
                            <div
                              key={offer.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-[#111827]">
                                  {offer.providerName}
                                </span>
                                <span className="ml-2 text-[#64748B]">{offer.serviceConditions}</span>
                              </div>
                              <div className="flex items-center gap-3 tabular-nums">
                                <span className="text-[#64748B]">
                                  Base {formatINR(offer.basePrice)} + Tax {formatINR(offer.taxes + offer.fees)}
                                </span>
                                <span className="text-sm font-bold text-[#14213D]">
                                  {formatINR(offer.finalPrice)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void recordChoice(item, offer)}
                                  className="rounded-md bg-white px-2.5 py-1 font-semibold text-[#2563EB] border border-[#E5E7EB] hover:border-[#2563EB]"
                                >
                                  Record choice
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <div
                className={cn(
                  "lg:col-span-5",
                  mobileStayView === "list" ? "hidden lg:block" : "block"
                )}
              >
                <div className="sticky top-44">
                  <LeafletMap
                    center={stayCenter}
                    zoom={10}
                    markers={stayMarkers}
                    onSelectMarker={(id) => setActiveStayId(id)}
                    className="h-[520px]"
                  />
                  <p className="mt-2 text-xs text-[#64748B]">
                    Click any price pin to highlight the matching property and compare providers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : category === "TRAVEL" ? (
          /* ===================== TRAVEL: STRUCTURED FLIGHT/TRAIN/BUS TIMELINES ===================== */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "all", label: "All modes", icon: Plane },
                { key: "flight", label: "Flights", icon: Plane },
                { key: "train", label: "Trains", icon: TrainFront },
                { key: "bus", label: "Buses", icon: Bus },
              ].map((m) => {
                const Icon = m.icon;
                const active = travelMode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setTravelMode(m.key)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition",
                      active
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                        : "border-[#E5E7EB] bg-white text-[#475569] hover:text-[#111827]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {items.map((item) => {
                const attrs = item.attributes as Record<string, unknown>;
                const mode = String(attrs.mode || "FLIGHT");
                const dep = String(attrs.departureTime || "08:00");
                const arr = String(attrs.arrivalTime || "10:00");
                const transfers = Number(attrs.transfers || 0);
                const expanded = Boolean(expandedIds[item.id]);

                return (
                  <article
                    key={item.id}
                    className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#CBD5E1]"
                  >
                    <div className="grid gap-4 p-5 md:grid-cols-12 md:items-center">
                      <div className="flex items-center gap-3 md:col-span-4">
                        <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9]">
                          <SafeImage src={item.imageUrl} alt={item.imageAlt} />
                        </div>
                        <div className="min-w-0">
                          <span className="rounded bg-[#F6F7F9] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                            {mode}
                          </span>
                          <h3 className="mt-1 truncate font-display text-sm font-bold text-[#111827]">
                            {item.title}
                          </h3>
                          <p className="truncate text-xs text-[#64748B]">{item.subtitle}</p>
                        </div>
                      </div>

                      {/* Clean Journey Timeline */}
                      <div className="flex items-center justify-between gap-3 md:col-span-4">
                        <div className="text-center">
                          <p className="tabular-nums text-lg font-bold text-[#14213D]">{dep}</p>
                          <p className="text-[11px] uppercase text-[#64748B]">
                            {String(attrs.origin || "")}
                          </p>
                        </div>
                        <div className="flex-1 px-2 text-center">
                          <p className="tabular-nums text-[11px] font-medium text-[#64748B]">
                            {formatDuration(item.bestOffer?.durationMins)}
                          </p>
                          <div className="relative my-1 h-px w-full bg-[#CBD5E1]">
                            <span className="absolute -top-1 left-0 h-2 w-2 rounded-full bg-[#14213D]" />
                            <span className="absolute -top-1 right-0 h-2 w-2 rounded-full bg-[#2563EB]" />
                          </div>
                          <p className="text-[11px] font-medium text-[#15803D]">
                            {transfers === 0 ? "Nonstop" : `${transfers} stop`}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="tabular-nums text-lg font-bold text-[#14213D]">{arr}</p>
                          <p className="text-[11px] uppercase text-[#64748B]">
                            {String(attrs.destination || "")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-[#E5E7EB] pt-3 md:col-span-4 md:justify-end md:border-t-0 md:pt-0">
                        <div className="text-left md:text-right">
                          <p className="tabular-nums text-xl font-bold text-[#14213D]">
                            {formatINR(item.bestOffer?.finalPrice ?? 0)}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            via {item.bestOffer?.providerName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                          }
                          className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                        >
                          {expanded ? "Hide fares" : "View fares"}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB] bg-[#F6F7F9] px-5">
                        {item.offers.map((offer) => (
                          <div
                            key={offer.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#111827]">{offer.providerName}</span>
                              <span className="ml-2 text-[#64748B]">{offer.serviceConditions}</span>
                            </div>
                            <div className="flex items-center gap-3 tabular-nums">
                              <span className="text-[#64748B]">
                                Base {formatINR(offer.basePrice)} + Taxes/fees{" "}
                                {formatINR(offer.fees + offer.taxes)}
                                {offer.discount > 0 ? ` − ${formatINR(offer.discount)}` : ""}
                              </span>
                              <span className="text-sm font-bold text-[#14213D]">
                                {formatINR(offer.finalPrice)}
                              </span>
                              <button
                                type="button"
                                onClick={() => void recordChoice(item, offer)}
                                className="rounded border border-[#E5E7EB] bg-white px-2.5 py-1 font-semibold text-[#2563EB] hover:border-[#2563EB]"
                              >
                                Record choice
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          /* ===================== FOOD / GROCERIES / SHOPPING GRID ===================== */
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const expanded = Boolean(expandedIds[item.id]);
              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition hover:border-[#CBD5E1] hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F6F7F9]">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                      showRepresentativeTag
                    />
                    {item.isBestMatch && (
                      <span className="absolute top-2.5 left-2.5 rounded bg-[#14213D] px-2 py-0.5 text-[10px] font-semibold text-white">
                        Best match
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleSave(item)}
                      aria-label={`Save ${item.title}`}
                      className={cn(
                        "absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition",
                        item.isSaved
                          ? "bg-[#2563EB] text-white"
                          : "bg-white/95 text-[#111827] hover:text-[#2563EB]"
                      )}
                    >
                      {item.isSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {category === "FOOD" && item.dietary !== "NONE" && (
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                item.dietary === "NON_VEG" ? "bg-[#DC2626]" : "bg-[#15803D]"
                              )}
                            />
                            <span className="text-[#475569]">
                              {item.dietary === "NON_VEG"
                                ? "Non-veg"
                                : item.dietary === "VEGAN"
                                ? "Vegan"
                                : "Vegetarian"}
                            </span>
                          </div>
                        )}
                        <h3 className="font-display text-base font-bold text-[#111827]">
                          {item.title}
                        </h3>
                      </div>
                      <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded bg-[#F6F7F9] px-1.5 py-0.5 text-xs font-bold text-[#111827]">
                        <Star className="h-3 w-3 fill-[#15803D] text-[#15803D]" />
                        {item.rating.toFixed(1)}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-[#64748B]">{item.subtitle}</p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                      {item.description}
                    </p>

                    <div className="mt-auto pt-4">
                      <div className="flex items-baseline justify-between border-t border-[#E5E7EB] pt-3">
                        <div>
                          <span className="tabular-nums text-lg font-bold text-[#14213D]">
                            {formatINR(item.bestOffer?.finalPrice ?? 0)}
                          </span>
                          <span className="ml-1.5 text-xs text-[#64748B]">
                            via {item.bestOffer?.providerName}
                          </span>
                        </div>
                        {item.maxSpread > 0 && (
                          <span className="tabular-nums text-xs font-semibold text-[#15803D]">
                            Save {formatINR(item.maxSpread)}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          {item.bestOffer?.priceStatus === "VERIFIED" ? (
                            <ShieldCheck className="h-3 w-3 text-[#15803D]" />
                          ) : (
                            <Clock className="h-3 w-3 text-[#D97706]" />
                          )}
                          {item.bestOffer?.priceStatus === "VERIFIED" ? "Verified" : "Estimated"}
                        </span>
                        {item.bestOffer?.etaMins && (
                          <>
                            <span>·</span>
                            <span>{formatDuration(item.bestOffer.etaMins)}</span>
                          </>
                        )}
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                          }
                          className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-xs font-semibold text-[#111827] hover:border-[#CBD5E1]"
                        >
                          {expanded ? "Hide prices" : `Compare ${item.offers.length}`}
                          {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {(category === "FOOD" || category === "GROCERIES") && (
                          <button
                            type="button"
                            onClick={() => void addToCart(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        )}
                      </div>

                      {expanded && (
                        <div className="mt-3 space-y-2 border-t border-[#E5E7EB] pt-3">
                          {item.offers.map((offer) => (
                            <div
                              key={offer.id}
                              className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#111827]">
                                  {offer.providerName}
                                  {offer.isBestMatch && (
                                    <span className="ml-1.5 rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                                      Best
                                    </span>
                                  )}
                                </span>
                                <span className="tabular-nums font-bold text-[#14213D]">
                                  {formatINR(offer.finalPrice)}
                                </span>
                              </div>
                              <p className="mt-1 tabular-nums text-[11px] text-[#64748B]">
                                Base {formatINR(offer.basePrice)} · Fees {formatINR(offer.fees)} · Tax{" "}
                                {formatINR(offer.taxes)}
                                {offer.discount > 0 ? ` · −${formatINR(offer.discount)}` : ""}
                              </p>
                              <div className="mt-1.5 flex items-center justify-between">
                                <span className="text-[11px] text-[#64748B]">
                                  {offer.freshnessLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void recordChoice(item, offer)}
                                  className="font-semibold text-[#2563EB] hover:underline"
                                >
                                  Record choice
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
