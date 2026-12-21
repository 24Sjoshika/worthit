"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import {
  Lock,
  Unlock,
  RefreshCw,
  BookmarkCheck,
  Bookmark,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldCheck,
  ArrowRightLeft,
  CalendarRange,
  Loader2,
} from "lucide-react";
import { SafeImage } from "./SafeImage";
import { useApp } from "./AppContext";
import { cn, formatDuration, formatINR, slugToLabel } from "@/lib/utils";
import type { PlanSlot, SmartPlanView } from "@/lib/types";

const DEST_IMAGES: Record<string, string> = {
  goa: "/images/hero/planner-goa-coast.jpg",
  jaipur: "/images/hero/planner-jaipur-fort.jpg",
  mumbai: "/images/travel/mumbai-marine.jpg",
  delhi: "/images/travel/delhi-landmark.jpg",
  bengaluru: "/images/hero/hero-travel-city.jpg",
};

const SLOT_COLORS: Record<string, string> = {
  TRAVEL: "#14213D",
  STAYS: "#2563EB",
  FOOD: "#15803D",
  RIDES: "#64748B",
};

const EXAMPLE_REQUESTS = [
  "3-day trip from Bengaluru to Goa for 2 people under ₹24,000",
  "Budget vegetarian weekend in Jaipur from Delhi under ₹18,000",
  "Comfort getaway from Mumbai to Goa for 2 under ₹30,000 with free cancellation",
];

export function SmartPlannerClient() {
  const searchParams = useSearchParams();
  const { notify } = useApp();

  const [mode, setMode] = useState<"natural" | "structured">("natural");
  const [naturalQuery, setNaturalQuery] = useState(
    searchParams.get("preset") === "goa"
      ? "3-day trip from Bengaluru to Goa for 2 people under ₹24,000"
      : ""
  );
  const [originCity, setOriginCity] = useState("bengaluru");
  const [destinationCity, setDestinationCity] = useState("goa");
  const [totalBudget, setTotalBudget] = useState(24000);
  const [travelers, setTravelers] = useState(2);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 16);
    return d.toISOString().slice(0, 10);
  });
  const [preferenceTier, setPreferenceTier] = useState<"saver" | "balanced" | "comfort">("balanced");
  const [dietary, setDietary] = useState<"ALL" | "VEG" | "VEGAN">("ALL");
  const [categories, setCategories] = useState<Array<"TRAVEL" | "STAYS" | "FOOD" | "RIDES">>([
    "TRAVEL",
    "STAYS",
    "FOOD",
    "RIDES",
  ]);
  const [mustHavesText, setMustHavesText] = useState("Free cancellation, Reliable Wi-Fi");
  const [flexibleText, setFlexibleText] = useState("Departure window, Meal venue");

  const [lockedSlots, setLockedSlots] = useState<Record<string, { itemId: string; offerId: string }>>({});
  const [swapOpenSlot, setSwapOpenSlot] = useState<string | null>(null);
  const [plan, setPlan] = useState<SmartPlanView | null>(null);
  const [savedPlans, setSavedPlans] = useState<SmartPlanView[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/planner/plans")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.plans) setSavedPlans(d.plans);
      })
      .catch(() => {});
  }, []);

  const generate = async (overrides?: {
    tier?: "saver" | "balanced" | "comfort";
    locks?: Record<string, { itemId: string; offerId: string }>;
    existingId?: string;
    prompt?: string;
  }) => {
    setLoading(true);
    setError(null);
    const activeTier = overrides?.tier ?? preferenceTier;
    const activeLocks = overrides?.locks ?? lockedSlots;

    try {
      const res = await fetch("/api/planner/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          naturalQuery: mode === "natural" ? overrides?.prompt ?? naturalQuery : undefined,
          originCity: mode === "structured" ? originCity : undefined,
          destinationCity: mode === "structured" ? destinationCity : undefined,
          totalBudget: mode === "structured" ? totalBudget : plan?.totalBudget ?? totalBudget,
          travelers: mode === "structured" ? travelers : plan?.travelers ?? travelers,
          startDate: mode === "structured" ? startDate : plan?.startDate ?? startDate,
          endDate: mode === "structured" ? endDate : plan?.endDate ?? endDate,
          categories,
          preferenceTier: activeTier,
          dietary,
          mustHaves: mustHavesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          flexible: flexibleText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          lockedSlots: activeLocks,
          existingPlanId: overrides?.existingId ?? plan?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to optimize plan");
      setPlan(data.plan);
      setPreferenceTier(data.plan.constraints?.preferenceTier || activeTier);
      setOriginCity(data.plan.originCity);
      setDestinationCity(data.plan.destinationCity);
      setTotalBudget(data.plan.totalBudget);
      setTravelers(data.plan.travelers);
      setStartDate(data.plan.startDate);
      setEndDate(data.plan.endDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Planner request failed");
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate when arriving from preset link or loading saved plan
  useEffect(() => {
    const preset = searchParams.get("preset");
    const loadId = searchParams.get("load");
    if (preset === "goa" && !plan) {
      const id = setTimeout(() => {
        void generate({ prompt: "3-day trip from Bengaluru to Goa for 2 people under ₹24,000" });
      }, 0);
      return () => clearTimeout(id);
    }
    if (loadId && savedPlans.length > 0 && !plan) {
      const found = savedPlans.find((p) => p.id === loadId);
      if (found) {
        const id = setTimeout(() => setPlan(found), 0);
        return () => clearTimeout(id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, savedPlans]);

  const toggleLock = (slot: PlanSlot) => {
    setLockedSlots((prev) => {
      const next = { ...prev };
      if (next[slot.slotId]) {
        delete next[slot.slotId];
        notify(`Unlocked ${slot.category.toLowerCase()}`, "info");
      } else {
        next[slot.slotId] = { itemId: slot.itemId, offerId: slot.offerId };
        notify(`Locked ${slot.title} — will remain fixed on regenerate`, "success");
      }
      if (plan) {
        setPlan({
          ...plan,
          allocations: plan.allocations.map((a) =>
            a.slotId === slot.slotId ? { ...a, locked: Boolean(next[slot.slotId]) } : a
          ),
        });
      }
      return next;
    });
  };

  const applySwap = async (slot: PlanSlot, alt: PlanSlot["alternatives"][number]) => {
    const nextLocks = {
      ...lockedSlots,
      [slot.slotId]: { itemId: alt.itemId, offerId: alt.offerId },
    };
    setLockedSlots(nextLocks);
    setSwapOpenSlot(null);
    await generate({ locks: nextLocks, existingId: plan?.id });
    notify(`Updated ${slot.category.toLowerCase()} to ${alt.title}`, "success");
  };

  const toggleSavePlan = async () => {
    if (!plan) return;
    const nextState = !plan.isSaved;
    const res = await fetch("/api/planner/plans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: plan.id, isSaved: nextState }),
    });
    if (res.ok) {
      setPlan({ ...plan, isSaved: nextState });
      notify(nextState ? "Plan saved to your workspace" : "Plan removed from saved", "success");
      const listRes = await fetch("/api/planner/plans");
      if (listRes.ok) {
        const d = await listRes.json();
        setSavedPlans(d.plans || []);
      }
    }
  };

  const toggleCategory = (cat: "TRAVEL" | "STAYS" | "FOOD" | "RIDES") => {
    setCategories((prev) =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter((c) => c !== cat) : prev) : [...prev, cat]
    );
  };

  const chartData = useMemo(() => {
    if (!plan) return [];
    const data = plan.allocations.map((s) => ({
      name: slugToLabel(s.category.toLowerCase()),
      value: s.totalPrice,
      color: SLOT_COLORS[s.category] || "#64748B",
    }));
    if (plan.remainingBudget > 0) {
      data.push({
        name: "Remaining",
        value: plan.remainingBudget,
        color: "#E5E7EB",
      });
    }
    return data;
  }, [plan]);

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      {/* Midnight Navy Hero Header */}
      <section className="bg-[#14213D] text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold">
                <CalendarRange className="h-3.5 w-3.5 text-[#60A5FA]" />
                Smart Planner Workspace
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Cross-category budget optimizer
              </h1>
              <p className="mt-2 text-sm text-white/80 sm:text-base">
                Balance travel, stays, food, and local transport inside one realistic budget. Lock
                what you love and re-optimize the rest.
              </p>
            </div>

            <div className="flex rounded-lg border border-white/15 bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setMode("natural")}
                className={cn(
                  "rounded-md px-4 py-2 text-xs font-semibold transition",
                  mode === "natural" ? "bg-white text-[#14213D]" : "text-white/80 hover:text-white"
                )}
              >
                Natural language
              </button>
              <button
                type="button"
                onClick={() => setMode("structured")}
                className={cn(
                  "rounded-md px-4 py-2 text-xs font-semibold transition",
                  mode === "structured"
                    ? "bg-white text-[#14213D]"
                    : "text-white/80 hover:text-white"
                )}
              >
                Structured form
              </button>
            </div>
          </div>

          {/* Input Console */}
          <div className="mt-6 rounded-xl bg-white p-4 text-[#111827] shadow-xl sm:p-5">
            {mode === "natural" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void generate();
                }}
                className="space-y-3"
              >
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    value={naturalQuery}
                    onChange={(e) => setNaturalQuery(e.target.value)}
                    placeholder="e.g. 3-day trip from Bengaluru to Goa for 2 people under ₹24,000"
                    className="flex-1 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-3 text-sm text-[#111827] placeholder-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    Optimize plan
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-[#64748B]">Examples:</span>
                  {EXAMPLE_REQUESTS.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => {
                        setNaturalQuery(ex);
                        void generate({ prompt: ex });
                      }}
                      className="rounded-md bg-[#F6F7F9] px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void generate();
                }}
                className="space-y-4"
              >
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <label className="text-xs font-semibold text-[#475569]">
                    Origin
                    <select
                      value={originCity}
                      onChange={(e) => setOriginCity(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    >
                      <option value="bengaluru">Bengaluru</option>
                      <option value="mumbai">Mumbai</option>
                      <option value="delhi">New Delhi</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Destination
                    <select
                      value={destinationCity}
                      onChange={(e) => setDestinationCity(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    >
                      <option value="goa">Goa</option>
                      <option value="jaipur">Jaipur</option>
                      <option value="mumbai">Mumbai</option>
                      <option value="delhi">New Delhi</option>
                      <option value="bengaluru">Bengaluru</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Total budget (₹)
                    <input
                      type="number"
                      min={3000}
                      max={500000}
                      step={500}
                      value={totalBudget}
                      onChange={(e) => setTotalBudget(Number(e.target.value))}
                      className="tabular-nums mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Travelers
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={travelers}
                      onChange={(e) => setTravelers(Number(e.target.value))}
                      className="tabular-nums mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Start date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    End date
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm text-[#111827]"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold text-[#475569]">
                    Mandatory constraints
                    <input
                      value={mustHavesText}
                      onChange={(e) => setMustHavesText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-xs text-[#111827]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Flexible constraints
                    <input
                      value={flexibleText}
                      onChange={(e) => setFlexibleText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-xs text-[#111827]"
                    />
                  </label>
                  <label className="text-xs font-semibold text-[#475569]">
                    Dietary preference
                    <select
                      value={dietary}
                      onChange={(e) => setDietary(e.target.value as "ALL" | "VEG" | "VEGAN")}
                      className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-xs text-[#111827]"
                    >
                      <option value="ALL">All options</option>
                      <option value="VEG">Vegetarian</option>
                      <option value="VEGAN">Vegan</option>
                    </select>
                  </label>
                  <div className="text-xs font-semibold text-[#475569]">
                    Required categories
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(["TRAVEL", "STAYS", "FOOD", "RIDES"] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={cn(
                            "rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition",
                            categories.includes(cat)
                              ? "border-[#14213D] bg-[#14213D] text-white"
                              : "border-[#E5E7EB] bg-white text-[#64748B]"
                          )}
                        >
                          {slugToLabel(cat.toLowerCase())}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    Generate optimized itinerary
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Main Results Workspace */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 rounded-xl border border-[#DC2626]/30 bg-white p-4 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {!plan ? (
          <div className="grid gap-6 md:grid-cols-3">
            {["goa", "jaipur", "mumbai"].map((dest) => (
              <button
                key={dest}
                type="button"
                onClick={() => {
                  setDestinationCity(dest);
                  const q = `3-day trip to ${slugToLabel(dest)} for 2 people under ₹24,000`;
                  setNaturalQuery(q);
                  void generate({ prompt: q });
                }}
                className="group overflow-hidden rounded-xl border border-[#E5E7EB] bg-white text-left transition hover:border-[#2563EB] hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <SafeImage
                    src={DEST_IMAGES[dest]}
                    alt={`${slugToLabel(dest)} destination`}
                    className="transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#2563EB]">
                    Quick scenario
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#14213D]">
                    {slugToLabel(dest)} weekend plan
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Click to optimize travel, stay, food, and local transfers under ₹24,000.
                  </p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${plan.id}-${plan.totalCost}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {/* Destination Banner + Core KPIs */}
              <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
                <div className="grid lg:grid-cols-12">
                  <div className="relative min-h-[200px] lg:col-span-5">
                    <SafeImage
                      src={DEST_IMAGES[plan.destinationCity] || DEST_IMAGES.goa}
                      alt={`${slugToLabel(plan.destinationCity)} destination view`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111827]/80 to-transparent" />
                    <div className="absolute right-4 bottom-4 left-4 text-white">
                      <p className="text-xs font-medium text-white/80">
                        {plan.startDate} → {plan.endDate} · {plan.travelers}{" "}
                        {plan.travelers === 1 ? "traveler" : "travelers"}
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold">{plan.title}</h2>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between p-6 lg:col-span-7">
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">Total budget</p>
                        <p className="tabular-nums mt-1 text-xl font-bold text-[#14213D]">
                          {formatINR(plan.totalBudget)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">Planned cost</p>
                        <p className="tabular-nums mt-1 text-xl font-bold text-[#2563EB]">
                          {formatINR(plan.totalCost)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">Remaining</p>
                        <p
                          className={cn(
                            "tabular-nums mt-1 text-xl font-bold",
                            plan.remainingBudget >= 0 ? "text-[#15803D]" : "text-[#DC2626]"
                          )}
                        >
                          {plan.remainingBudget >= 0
                            ? formatINR(plan.remainingBudget)
                            : `−${formatINR(Math.abs(plan.remainingBudget))}`}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">Data confidence</p>
                        <p className="tabular-nums mt-1 inline-flex items-center gap-1 text-xl font-bold text-[#14213D]">
                          <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                          {plan.confidence.overallScore}%
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void generate({ existingId: plan.id })}
                          disabled={loading}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                          Re-optimize unlocked
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleSavePlan()}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition",
                            plan.isSaved
                              ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                              : "border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F6F7F9]"
                          )}
                        >
                          {plan.isSaved ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5" /> Saved
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-3.5 w-3.5" /> Save plan
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#64748B]">{plan.confidence.freshnessNote}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Alternative Plans Tier Switcher */}
              <div className="grid gap-3 md:grid-cols-3">
                {plan.alternatives.map((alt) => {
                  const active = plan.constraints?.preferenceTier === alt.tier;
                  return (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => void generate({ tier: alt.tier, existingId: plan.id })}
                      className={cn(
                        "rounded-xl border p-4 text-left transition",
                        active
                          ? "border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]"
                          : "border-[#E5E7EB] bg-white hover:border-[#CBD5E1]"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-[#14213D]">
                          {alt.label}
                        </span>
                        <span className="tabular-nums text-base font-bold text-[#14213D]">
                          {formatINR(alt.totalCost)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">{alt.summary}</p>
                      <p
                        className={cn(
                          "tabular-nums mt-2 text-xs font-semibold",
                          alt.remainingBudget >= 0 ? "text-[#15803D]" : "text-[#DC2626]"
                        )}
                      >
                        {alt.remainingBudget >= 0
                          ? `${formatINR(alt.remainingBudget)} under budget`
                          : `${formatINR(Math.abs(alt.remainingBudget))} over budget`}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Allocations + Interactive Budget Charts */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  <h3 className="font-display text-lg font-bold text-[#14213D]">
                    Selected allocations (lock to keep fixed)
                  </h3>
                  {plan.allocations.map((slot) => (
                    <div
                      key={slot.slotId}
                      className={cn(
                        "overflow-hidden rounded-xl border bg-white transition",
                        slot.locked ? "border-[#14213D]" : "border-[#E5E7EB]"
                      )}
                    >
                      <div className="flex flex-col gap-4 p-4 sm:flex-row">
                        <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-lg bg-[#F6F7F9] sm:w-32">
                          <SafeImage src={slot.imageUrl} alt={slot.title} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                                {slot.label}
                              </span>
                              <h4 className="font-display text-base font-bold text-[#111827]">
                                {slot.title}
                              </h4>
                              <p className="text-xs text-[#64748B]">
                                {slot.providerName} · {slot.rating.toFixed(1)} rating
                                {slot.durationMins ? ` · ${formatDuration(slot.durationMins)}` : ""}
                              </p>
                            </div>
                            <p className="tabular-nums text-lg font-bold text-[#14213D]">
                              {formatINR(slot.totalPrice)}
                            </p>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleLock(slot)}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition",
                                slot.locked
                                  ? "border-[#14213D] bg-[#14213D] text-white"
                                  : "border-[#E5E7EB] bg-[#F6F7F9] text-[#334155] hover:border-[#14213D]"
                              )}
                            >
                              {slot.locked ? (
                                <>
                                  <Lock className="h-3 w-3" /> Locked
                                </>
                              ) : (
                                <>
                                  <Unlock className="h-3 w-3" /> Lock
                                </>
                              )}
                            </button>

                            {slot.alternatives.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSwapOpenSlot((cur) =>
                                    cur === slot.slotId ? null : slot.slotId
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#2563EB] hover:border-[#2563EB]"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
                                {swapOpenSlot === slot.slotId ? "Hide swaps" : "Swap / upgrade"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {swapOpenSlot === slot.slotId && (
                        <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB] bg-[#F6F7F9] px-4">
                          {slot.alternatives.map((alt) => (
                            <div
                              key={`${alt.itemId}-${alt.offerId}`}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <div className="relative h-10 w-14 overflow-hidden rounded bg-white">
                                  <SafeImage src={alt.imageUrl} alt={alt.title} />
                                </div>
                                <div>
                                  <p className="font-semibold text-[#111827]">{alt.title}</p>
                                  <p className="text-[#64748B]">
                                    {alt.providerName} · {alt.reason}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 tabular-nums">
                                <span
                                  className={cn(
                                    "font-bold",
                                    alt.delta < 0
                                      ? "text-[#15803D]"
                                      : alt.delta > 0
                                      ? "text-[#D97706]"
                                      : "text-[#64748B]"
                                  )}
                                >
                                  {alt.delta < 0
                                    ? `−${formatINR(Math.abs(alt.delta))}`
                                    : alt.delta > 0
                                    ? `+${formatINR(alt.delta)}`
                                    : "Same"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void applySwap(slot, alt)}
                                  className="rounded-md bg-[#2563EB] px-3 py-1 font-semibold text-white hover:bg-[#1D4ED8]"
                                >
                                  Select
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Right Column: Charts + Trade-offs + Confidence */}
                <div className="space-y-5 lg:col-span-5">
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                    <h3 className="font-display text-sm font-bold text-[#14213D]">
                      Budget allocation
                    </h3>
                    <div className="mt-2 h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={56}
                            outerRadius={86}
                            paddingAngle={2}
                          >
                            {chartData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val) => formatINR(Number(val))} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      {chartData.map((d) => (
                        <div key={d.name} className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[#475569]">
                            <span
                              className="h-2.5 w-2.5 rounded-sm"
                              style={{ backgroundColor: d.color }}
                            />
                            {d.name}
                          </span>
                          <span className="tabular-nums font-semibold text-[#111827]">
                            {formatINR(d.value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Plan Comparison Bar */}
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                    <h3 className="font-display text-sm font-bold text-[#14213D]">
                      Tier total comparison
                    </h3>
                    <div className="mt-3 h-[160px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={plan.alternatives}>
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748B" }} width={52} />
                          <Tooltip formatter={(val) => formatINR(Number(val))} />
                          <Bar dataKey="totalCost" fill="#2563EB" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Trade-off Explanations */}
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                    <h3 className="font-display text-sm font-bold text-[#14213D]">
                      Trade-off analysis
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {plan.tradeOffs.map((t) => (
                        <div
                          key={t.title}
                          className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-3 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-[#111827]">
                            {t.sentiment === "positive" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                            ) : t.sentiment === "caution" ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                            ) : (
                              <Info className="h-3.5 w-3.5 text-[#2563EB]" />
                            )}
                            <span>{t.title}</span>
                          </div>
                          <p className="mt-1 text-[#475569]">{t.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Assumptions */}
                  <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                    <h3 className="font-display text-sm font-bold text-[#14213D]">
                      Assumptions & confidence
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-[#64748B]">
                      {plan.confidence.assumptions.map((a) => (
                        <li key={a} className="flex gap-2">
                          <span>•</span>
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Day-by-Day Itinerary */}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
                <h3 className="font-display text-lg font-bold text-[#14213D]">
                  Day-by-day itinerary
                </h3>
                <div className="mt-5 grid gap-5 md:grid-cols-3">
                  {plan.itinerary.map((day) => (
                    <div key={day.day} className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#2563EB]">
                        Day {day.day} · {day.dateLabel}
                      </p>
                      <h4 className="mt-0.5 font-display text-base font-bold text-[#14213D]">
                        {day.title}
                      </h4>
                      <div className="mt-4 space-y-3">
                        {day.items.map((item, idx) => (
                          <div key={idx} className="rounded-lg border border-[#E5E7EB] bg-white p-3 text-xs">
                            <div className="flex items-center justify-between font-semibold text-[#111827]">
                              <span className="tabular-nums text-[#2563EB]">{item.time}</span>
                              <span className="tabular-nums">{formatINR(item.cost)}</span>
                            </div>
                            <p className="mt-1 font-semibold text-[#111827]">{item.title}</p>
                            <p className="mt-0.5 text-[#64748B]">{item.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
