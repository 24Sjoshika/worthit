"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2, CalendarRange, ArrowRight } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { useApp } from "@/components/AppContext";
import { formatINR } from "@/lib/utils";

interface SavedRow {
  id: string;
  catalogItemId: string;
  category: string;
  catalogItem: {
    id: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    imageAlt: string;
    offers: Array<{ finalPrice: number; provider: { name: string } }>;
  };
}

export default function SavedPage() {
  const { setSavedCount, notify } = useApp();
  const [items, setItems] = useState<SavedRow[]>([]);
  const [plans, setPlans] = useState<Array<{ id: string; title: string; totalCost: number; totalBudget: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, pRes] = await Promise.all([
        fetch("/api/saved", { cache: "no-store" }),
        fetch("/api/planner/plans", { cache: "no-store" }),
      ]);
      if (!sRes.ok) {
        const errData = await sRes.json().catch(() => ({}));
        throw new Error(errData.error || "Unable to connect to PostgreSQL.");
      }
      const d = await sRes.json();
      setItems(d.items || []);
      setSavedCount(d.items?.length ?? 0);
      if (pRes.ok) {
        const pd = await pRes.json();
        setPlans(pd.plans || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Database unavailable.");
    } finally {
      setLoading(false);
    }
  }, [setSavedCount]);

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, [load]);

  const remove = async (id: string) => {
    const res = await fetch(`/api/saved?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      const d = await res.json();
      setSavedCount(d.count);
      setItems((prev) => prev.filter((x) => x.id !== id));
      notify("Removed from saved items", "info");
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="font-display text-3xl font-extrabold text-[#14213D]">Saved items</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Your bookmarked listings and trip plans persisted in PostgreSQL.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {loading ? (
          <p className="text-sm text-[#64748B]">Loading saved items...</p>
        ) : error ? (
          <div className="rounded-xl border border-[#DC2626]/30 bg-white p-6 text-sm text-[#DC2626]">
            <p className="font-semibold">Unable to load saved items</p>
            <p className="mt-1 text-xs text-[#64748B]">{error}</p>
          </div>
        ) : items.length === 0 && plans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <Bookmark className="mx-auto h-9 w-9 text-[#64748B]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#14213D]">Nothing saved yet</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Bookmark food, hotels, flights, or Smart Planner itineraries to revisit them here.
            </p>
            <Link
              href="/explore"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Explore catalog <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            {items.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((row) => {
                  const best = row.catalogItem.offers[0];
                  return (
                    <article
                      key={row.id}
                      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
                    >
                      <div className="relative aspect-[16/10] w-full bg-[#F6F7F9]">
                        <SafeImage src={row.catalogItem.imageUrl} alt={row.catalogItem.imageAlt} />
                      </div>
                      <div className="p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#2563EB]">
                          {row.category}
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#111827]">
                          {row.catalogItem.title}
                        </h3>
                        <p className="text-xs text-[#64748B]">{row.catalogItem.subtitle}</p>
                        <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                          <span className="tabular-nums text-sm font-bold text-[#14213D]">
                            {best ? `${formatINR(best.finalPrice)} via ${best.provider.name}` : "—"}
                          </span>
                          <button
                            type="button"
                            onClick={() => void remove(row.id)}
                            className="text-[#64748B] hover:text-[#DC2626]"
                            aria-label="Remove saved item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {plans.length > 0 && (
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#14213D]">
                  <CalendarRange className="h-5 w-5 text-[#2563EB]" /> Saved plans
                </h2>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {plans.map((p) => (
                    <Link
                      key={p.id}
                      href={`/planner?load=${p.id}`}
                      className="rounded-xl border border-[#E5E7EB] bg-white p-4 hover:border-[#2563EB]"
                    >
                      <h3 className="font-display text-base font-bold text-[#111827]">{p.title}</h3>
                      <p className="tabular-nums mt-1 text-sm text-[#64748B]">
                        {formatINR(p.totalCost)} of {formatINR(p.totalBudget)}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
