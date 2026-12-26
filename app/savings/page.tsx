"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { TrendingDown, Trash2, ArrowRight, CalendarRange } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/AppContext";

interface SavingsPayload {
  records: Array<{
    id: string;
    category: string;
    title: string;
    providerName: string;
    comparedHighPrice: number;
    chosenPrice: number;
    savedAmount: number;
    recordedAt: string;
  }>;
  summary: {
    totalSaved: number;
    totalSpent: number;
    totalBaseline: number;
    avgSavingsPct: number;
    decisionCount: number;
    byCategory: Array<{ category: string; saved: number; count: number; spent: number }>;
  };
  savedPlans: Array<{
    id: string;
    title: string;
    totalBudget: number;
    totalCost: number;
    remainingBudget: number;
  }>;
}

export default function SavingsPage() {
  const { notify } = useApp();
  const [data, setData] = useState<SavingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/savings", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Unable to connect to PostgreSQL.");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Database unavailable.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const remove = async (id: string) => {
    const res = await fetch(`/api/savings?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Entry removed", "info");
      void load();
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
            Verified Ledger
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#14213D]">My Savings</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#64748B]">
            Tracks only real decisions you explicitly record from comparisons. New accounts start at
            zero—no fabricated totals or estimated hype metrics.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-10 text-sm text-[#64748B]">
            Loading savings ledger...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-[#DC2626]/30 bg-white p-6 text-sm text-[#DC2626]">
            <p className="font-semibold">Unable to load savings ledger</p>
            <p className="mt-1 text-xs text-[#64748B]">{error}</p>
          </div>
        ) : !data || data.records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <TrendingDown className="mx-auto h-9 w-9 text-[#64748B]" />
            <h2 className="mt-3 font-display text-xl font-bold text-[#14213D]">
              No savings recorded yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              Compare options across Food, Rides, Stays, Travel, Groceries, or Shopping and click{" "}
              <strong className="text-[#111827]">Choose / Record choice</strong> to track the exact
              difference versus the highest listed quote.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/compare"
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Start comparing <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F6F7F9]"
              >
                Open Smart Planner
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">Total recorded savings</p>
                <p className="tabular-nums mt-1 text-3xl font-extrabold text-[#15803D]">
                  {formatINR(data.summary.totalSaved)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">Total chosen spend</p>
                <p className="tabular-nums mt-1 text-3xl font-extrabold text-[#14213D]">
                  {formatINR(data.summary.totalSpent)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">Recorded decisions</p>
                <p className="tabular-nums mt-1 text-3xl font-extrabold text-[#14213D]">
                  {data.summary.decisionCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
                <p className="text-xs font-medium text-[#64748B]">Average reduction</p>
                <p className="tabular-nums mt-1 text-3xl font-extrabold text-[#2563EB]">
                  {data.summary.avgSavingsPct}%
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:col-span-8">
                <div className="border-b border-[#E5E7EB] px-5 py-4">
                  <h2 className="font-display text-base font-bold text-[#14213D]">
                    Recorded comparison decisions
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-sm">
                    <thead className="border-b border-[#E5E7EB] bg-[#F6F7F9] text-xs font-semibold uppercase text-[#64748B]">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Provider</th>
                        <th className="px-4 py-3 text-right">Chosen</th>
                        <th className="px-4 py-3 text-right">Saved</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {data.records.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#111827]">{r.title}</p>
                            <p className="text-xs text-[#64748B]">{r.category}</p>
                          </td>
                          <td className="px-4 py-3 text-[#475569]">{r.providerName}</td>
                          <td className="tabular-nums px-4 py-3 text-right font-medium text-[#111827]">
                            {formatINR(r.chosenPrice)}
                          </td>
                          <td className="tabular-nums px-4 py-3 text-right font-bold text-[#15803D]">
                            {formatINR(r.savedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void remove(r.id)}
                              className="text-[#64748B] hover:text-[#DC2626]"
                              aria-label="Delete entry"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4">
                <h2 className="font-display text-base font-bold text-[#14213D]">
                  Savings by category
                </h2>
                <div className="mt-4 h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.summary.byCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="category" tick={{ fontSize: 10, fill: "#64748B" }} />
                      <YAxis tick={{ fontSize: 10, fill: "#64748B" }} width={46} />
                      <Tooltip formatter={(val) => formatINR(Number(val))} />
                      <Bar dataKey="saved" fill="#15803D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {data && data.savedPlans.length > 0 && (
          <div className="mt-8">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#14213D]">
              <CalendarRange className="h-5 w-5 text-[#2563EB]" /> Saved Smart Planner itineraries
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {data.savedPlans.map((p) => (
                <Link
                  key={p.id}
                  href={`/planner?load=${p.id}`}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4 transition hover:border-[#2563EB]"
                >
                  <p className="font-display text-base font-bold text-[#111827]">{p.title}</p>
                  <p className="tabular-nums mt-1 text-sm text-[#64748B]">
                    {formatINR(p.totalCost)} / {formatINR(p.totalBudget)}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
