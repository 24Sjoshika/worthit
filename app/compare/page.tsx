"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ShieldCheck, Clock, Star, CheckCircle2, Check, Bookmark, SlidersHorizontal } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { useApp } from "@/components/AppContext";
import { cn, formatDuration, formatINR } from "@/lib/utils";
import {
  combinePriorityWeights,
  parseSortModes,
  type CatalogItemView,
  type CategoryKey,
  type OfferView,
  type SortMode,
} from "@/lib/types";

const CATS: CategoryKey[] = ["FOOD", "RIDES", "STAYS", "TRAVEL", "GROCERIES", "SHOPPING"];
const SORTS: Array<{ key: SortMode; label: string }> = [
  { key: "best", label: "Best overall" },
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "highest_rated", label: "Highest rated" },
  { key: "custom", label: "Custom priorities" },
];

function CompareInner() {
  const sp = useSearchParams();
  const { priorityPreset, weights, setPreferences, setSavedCount, notify } = useApp();
  const [category, setCategory] = useState<CategoryKey>(
    ((sp.get("category") || "FOOD").toUpperCase() as CategoryKey) || "FOOD"
  );
  const [sortModes, setSortModes] = useState<SortMode[]>(() => parseSortModes(priorityPreset));
  const [customWeights, setCustomWeights] = useState(weights);
  const [items, setItems] = useState<CatalogItemView[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      category,
      sort: sortModes.join(","),
      city: "all",
    });
    if (sortModes.includes("custom")) {
      params.set("wPrice", String(customWeights.price));
      params.set("wSpeed", String(customWeights.speed));
      params.set("wRating", String(customWeights.rating));
      params.set("wConv", String(customWeights.convenience));
    }
    try {
      const res = await fetch(`/api/catalog?${params.toString()}`, { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Unable to load comparison catalog.");
      setItems(d.items || []);
      setSelectedItemId((cur) => cur && d.items?.some((x: CatalogItemView) => x.id === cur) ? cur : d.items?.[0]?.id ?? null);
    } catch (err) {
      setItems([]);
      setSelectedItemId(null);
      setError(err instanceof Error ? err.message : "Database unavailable. Configure DATABASE_URL for PostgreSQL.");
    } finally {
      setLoading(false);
    }
  }, [category, sortModes, customWeights]);

  const handleSortToggle = (clicked: SortMode) => {
    if (clicked === "best") {
      setSortModes(["best"]);
      void setPreferences("best");
      return;
    }
    if (clicked === "custom") {
      setSortModes(["custom"]);
      return;
    }
    const current = sortModes.filter((m) => m !== "best" && m !== "custom");
    const next = current.includes(clicked)
      ? current.filter((m) => m !== clicked)
      : [...current, clicked];
    const resolved: SortMode[] = next.length > 0 ? next : ["best"];
    setSortModes(resolved);
    void setPreferences(resolved.join(","), combinePriorityWeights(resolved));
  };

  const activeWeights = useMemo(
    () => combinePriorityWeights(sortModes, customWeights),
    [sortModes, customWeights]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || items[0] || null,
    [items, selectedItemId]
  );

  const chartData = useMemo(() => {
    if (!activeItem) return [];
    return activeItem.offers.map((o) => ({
      provider: o.providerName,
      Base: o.basePrice,
      "Fees & Tax": o.fees + o.taxes,
      Final: o.finalPrice,
    }));
  }, [activeItem]);

  const recordChoice = async (item: CatalogItemView, offer: OfferView) => {
    const high = item.highestOffer?.finalPrice ?? offer.finalPrice;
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
          baselineHighPrice: high,
          selectedFinalPrice: offer.finalPrice,
          title: item.title,
          providerName: offer.providerName,
          recordSaving: true,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const saved = Math.max(0, high - offer.finalPrice);
      notify(
        saved > 0
          ? `Recorded choice · ${formatINR(saved)} saved vs highest quote`
          : `Recorded choice via ${offer.providerName}`,
        "success"
      );
    } catch {
      notify("Connect PostgreSQL to record comparison choices.", "error");
    }
  };

  const handleSave = async (item: CatalogItemView) => {
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId: item.id, offerId: item.bestOffer?.id }),
      });
      if (!res.ok) throw new Error("Failed");
      const d = await res.json();
      setSavedCount(d.count);
      notify(`Saved ${item.title}`, "success");
    } catch {
      notify("Connect PostgreSQL to save items.", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Price Comparison Engine
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#14213D]">
            Transparent checkout breakdown
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#64748B]">
            Switch priorities to re-rank providers using the live weighted scoring engine. Best match
            highlights balanced value—not blindly the cheapest quote.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-1.5">
              {CATS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={cn(
                    "rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                    category === c
                      ? "bg-[#14213D] text-white"
                      : "border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#111827]"
                  )}
                >
                  {c.charAt(0) + c.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-1" role="group" aria-label="Combine priority filters">
              {SORTS.map((s) => {
                const isActive = sortModes.includes(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSortToggle(s.key)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                      isActive
                        ? s.key === "best" || s.key === "custom"
                          ? "bg-[#14213D] text-white shadow-xs"
                          : "bg-[#2563EB] text-white shadow-xs"
                        : "text-[#64748B] hover:bg-white/70 hover:text-[#111827]"
                    )}
                  >
                    {isActive && s.key !== "best" && s.key !== "custom" && (
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    )}
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {sortModes.length > 1 && !sortModes.includes("custom") && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2563EB]/20 bg-[#EFF6FF]/60 px-3.5 py-2 text-xs text-[#14213D]">
              <span>
                Combining{" "}
                <strong>
                  {sortModes.map((m) => (m === "highest_rated" ? "Highest rated" : m.charAt(0).toUpperCase() + m.slice(1))).join(" + ")}
                </strong>
                <span className="ml-2 tabular-nums text-[#475569]">
                  Price {activeWeights.price}% · Speed {activeWeights.speed}% · Rating {activeWeights.rating}% · Trust {activeWeights.convenience}%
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

          {sortModes.includes("custom") && (
            <div className="mt-4 grid gap-4 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-4 sm:grid-cols-4">
              {(
                [
                  ["price", "Price"],
                  ["speed", "Speed / ETA"],
                  ["rating", "Rating"],
                  ["convenience", "Trust & Cancellation"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="block text-xs">
                  <div className="mb-1 flex justify-between font-semibold text-[#334155]">
                    <span className="inline-flex items-center gap-1">
                      <SlidersHorizontal className="h-3 w-3" /> {label}
                    </span>
                    <span className="tabular-nums text-[#2563EB]">{customWeights[k]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={customWeights[k]}
                    onChange={(e) =>
                      setCustomWeights((p) => ({ ...p, [k]: Number(e.target.value) }))
                    }
                    onMouseUp={() => void setPreferences("custom", customWeights)}
                    onTouchEnd={() => void setPreferences("custom", customWeights)}
                    className="w-full accent-[#2563EB]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-10 text-sm text-[#64748B]">
            Calculating multi-provider rankings...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-[#DC2626]/30 bg-white p-6 text-sm text-[#DC2626]">
            <p className="font-semibold">Unable to load comparison data</p>
            <p className="mt-1 text-xs text-[#64748B]">{error}</p>
          </div>
        ) : !activeItem ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-10 text-sm text-[#64748B]">
            No listings available for this category.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left selector list */}
            <div className="min-w-0 space-y-2 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Select listing ({items.length})
              </p>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItemId(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition",
                    activeItem.id === item.id
                      ? "border-[#2563EB] bg-white shadow-sm ring-1 ring-[#2563EB]"
                      : "border-[#E5E7EB] bg-white hover:border-[#CBD5E1]"
                  )}
                >
                  <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9]">
                    <SafeImage src={item.imageUrl} alt={item.imageAlt} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-[#111827]">{item.title}</p>
                    </div>
                    <p className="truncate text-xs text-[#64748B]">{item.subtitle}</p>
                    <div className="mt-1 flex items-center justify-between text-xs tabular-nums">
                      <span className="font-bold text-[#14213D]">
                        {formatINR(item.bestOffer?.finalPrice ?? 0)}
                      </span>
                      {item.maxSpread > 0 && (
                        <span className="font-semibold text-[#15803D]">
                          Δ {formatINR(item.maxSpread)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Right detailed comparison */}
            <div className="min-w-0 space-y-6 lg:col-span-8">
              <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
                <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
                  <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9] sm:w-52">
                    <SafeImage
                      src={activeItem.imageUrl}
                      alt={activeItem.imageAlt}
                      showRepresentativeTag
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563EB]">
                          {activeItem.matchReason}
                        </span>
                        <h2 className="mt-2 font-display text-2xl font-bold text-[#14213D]">
                          {activeItem.title}
                        </h2>
                        <p className="text-sm text-[#64748B]">{activeItem.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleSave(activeItem)}
                        className="rounded-lg border border-[#E5E7EB] p-2 text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
                        aria-label="Save item"
                      >
                        <Bookmark className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                        <Star className="h-3.5 w-3.5 fill-[#15803D] text-[#15803D]" />
                        {activeItem.rating.toFixed(1)} ({activeItem.reviewCount.toLocaleString("en-IN")})
                      </span>
                      <span className="tabular-nums font-semibold text-[#15803D]">
                        Spread across providers: {formatINR(activeItem.maxSpread)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Comparison Table */}
                <div className="overflow-x-auto border-t border-[#E5E7EB]">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-[#E5E7EB] bg-[#F6F7F9] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3">Provider</th>
                        <th className="px-4 py-3 text-right">Base</th>
                        <th className="px-4 py-3 text-right">Fees</th>
                        <th className="px-4 py-3 text-right">Taxes</th>
                        <th className="px-4 py-3 text-right">Discount</th>
                        <th className="px-4 py-3 text-right">Final Payable</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {activeItem.offers.map((offer) => (
                        <tr
                          key={offer.id}
                          className={offer.isBestMatch ? "bg-[#EFF6FF]/40" : "hover:bg-[#F6F7F9]/60"}
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#111827]">
                                {offer.providerName}
                              </span>
                              {offer.isBestMatch && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Best
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#64748B]">
                              {offer.serviceConditions}
                              {offer.etaMins ? ` · ${formatDuration(offer.etaMins)}` : ""}
                            </p>
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right text-[#334155]">
                            {formatINR(offer.basePrice)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right text-[#334155]">
                            {formatINR(offer.fees)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right text-[#334155]">
                            {formatINR(offer.taxes)}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right font-medium text-[#15803D]">
                            {offer.discount > 0 ? `−${formatINR(offer.discount)}` : "—"}
                          </td>
                          <td className="tabular-nums px-4 py-3.5 text-right text-base font-bold text-[#14213D]">
                            {formatINR(offer.finalPrice)}
                          </td>
                          <td className="px-4 py-3.5 text-xs">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 font-medium",
                                offer.priceStatus === "VERIFIED"
                                  ? "text-[#15803D]"
                                  : "text-[#D97706]"
                              )}
                            >
                              {offer.priceStatus === "VERIFIED" ? (
                                <ShieldCheck className="h-3.5 w-3.5" />
                              ) : (
                                <Clock className="h-3.5 w-3.5" />
                              )}
                              {offer.priceStatus === "VERIFIED" ? "Verified" : "Estimated"}
                            </span>
                            <p className="text-[11px] text-[#64748B]">{offer.freshnessLabel}</p>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => void recordChoice(activeItem, offer)}
                              className="rounded-lg bg-[#14213D] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2563EB]"
                            >
                              Choose
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Compact Chart */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <h3 className="font-display text-sm font-bold text-[#14213D]">
                  Provider final payable comparison
                </h3>
                <p className="text-xs text-[#64748B]">
                  Visualizes total out-of-pocket cost including fees, taxes, and applied discounts.
                </p>
                <div className="mt-4 h-[230px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="provider" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748B" }} width={56} />
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                      <Bar dataKey="Base" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Final" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#64748B]">Loading comparison...</div>}>
      <CompareInner />
    </Suspense>
  );
}
