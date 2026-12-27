"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Send, Bookmark, Scale, Loader2, SlidersHorizontal } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { useApp } from "@/components/AppContext";
import { formatINR } from "@/lib/utils";
import type { AssistantStructuredPayload } from "@/lib/types";

interface Msg {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  structuredPayload?: AssistantStructuredPayload | null;
}

const SUGGESTIONS = [
  "Compare biryani delivery prices under ₹400",
  "Show vegetarian meals in Jaipur sorted by cheapest",
  "Find the fastest EV or sedan ride right now",
  "Compare hotels in Goa with free cancellation",
  "Compare trains vs flights from Bengaluru to Goa",
  "How much have I saved so far?",
];

export default function AssistantPage() {
  const { setSavedCount, notify } = useApp();
  const [threadId, setThreadId] = useState<string | undefined>();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/assistant")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const latest = data?.threads?.[0];
        if (latest) {
          setThreadId(latest.id);
          setMessages(latest.messages || []);
        }
      })
      .catch(() => {});
  }, []);

  const submit = async (text: string, overridePreferences?: Record<string, unknown>) => {
    const q = text.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "USER", content: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, threadId, overridePreferences }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      if (data.threadId) setThreadId(data.threadId);
      setMessages((prev) => [...prev, data.message]);
    } catch {
      notify("Assistant could not connect to PostgreSQL.", "error");
    } finally {
      setLoading(false);
    }
  };

  const saveItem = async (catalogItemId: string, offerId?: string) => {
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalogItemId, offerId }),
    });
    if (res.ok) {
      const d = await res.json();
      setSavedCount(d.count);
      notify("Saved recommendation", "success");
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#14213D]">
                Conversational Search
              </h1>
              <p className="text-xs text-[#64748B]">
                Every recommendation and comparison table is queried live from PostgreSQL.
              </p>
            </div>
          </div>
          <Link
            href="/planner"
            className="hidden rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] sm:inline-flex"
          >
            Open Smart Planner
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="space-y-6 pb-44 lg:pb-28">
          {messages.length === 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#14213D]">
                What would you like to compare?
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Ask naturally with budget limits, cities, dietary filters, or priority goals.
              </p>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void submit(s)}
                    className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-3 text-left text-sm font-medium text-[#111827] transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={msg.role === "USER" ? "flex justify-end" : "space-y-4"}>
              {msg.role === "USER" ? (
                <div className="max-w-xl rounded-xl rounded-br-sm bg-[#14213D] px-4 py-3 text-sm text-white">
                  {msg.content}
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-5">
                  <p className="text-sm leading-relaxed text-[#111827]">
                    {msg.content.replace(/\*\*/g, "")}
                  </p>

                  {/* Editable extracted preferences */}
                  {msg.structuredPayload?.extractedPreferences && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#F6F7F9] px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#475569]">
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Extracted preferences:
                      </span>
                      {msg.structuredPayload.extractedPreferences.city && (
                        <span className="rounded bg-white px-2 py-0.5 font-medium border border-[#E5E7EB]">
                          City: {msg.structuredPayload.extractedPreferences.city}
                        </span>
                      )}
                      {msg.structuredPayload.extractedPreferences.budget && (
                        <span className="tabular-nums rounded bg-white px-2 py-0.5 font-medium border border-[#E5E7EB]">
                          Max: {formatINR(msg.structuredPayload.extractedPreferences.budget)}
                        </span>
                      )}
                      {msg.structuredPayload.extractedPreferences.sortMode && (
                        <button
                          type="button"
                          onClick={() =>
                            void submit(`Re-rank ${msg.structuredPayload?.category?.toLowerCase() || ""} by cheapest`, {
                              sortMode: "cheapest",
                            })
                          }
                          className="rounded border border-[#2563EB]/30 bg-[#EFF6FF] px-2 py-0.5 font-semibold text-[#2563EB] hover:underline"
                        >
                          Sort: {msg.structuredPayload.extractedPreferences.sortMode} (switch to cheapest)
                        </button>
                      )}
                    </div>
                  )}

                  {/* Budget Summary */}
                  {msg.structuredPayload?.budgetSummary &&
                    msg.structuredPayload.budgetSummary.totalRecommended > 0 && (
                      <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#E5E7EB] p-3 text-xs tabular-nums">
                        <div>
                          <span className="text-[#64748B]">Top match total</span>
                          <p className="mt-0.5 text-base font-bold text-[#14213D]">
                            {formatINR(msg.structuredPayload.budgetSummary.totalRecommended)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#64748B]">Highest listed</span>
                          <p className="mt-0.5 text-base font-bold text-[#475569]">
                            {formatINR(msg.structuredPayload.budgetSummary.highestAlternative)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#64748B]">Savings delta</span>
                          <p className="mt-0.5 text-base font-bold text-[#15803D]">
                            {formatINR(msg.structuredPayload.budgetSummary.potentialSavings)}
                          </p>
                        </div>
                      </div>
                    )}

                  {/* Inline Comparison Table */}
                  {msg.structuredPayload?.comparisonRows &&
                    msg.structuredPayload.comparisonRows.length > 0 && (
                      <div className="overflow-x-auto rounded-lg border border-[#E5E7EB]">
                        <table className="w-full min-w-[520px] text-left text-xs">
                          <thead className="border-b border-[#E5E7EB] bg-[#F6F7F9] font-semibold uppercase text-[#64748B]">
                            <tr>
                              <th className="px-3 py-2.5">Option</th>
                              <th className="px-3 py-2.5">Provider</th>
                              <th className="px-3 py-2.5">Time / Detail</th>
                              <th className="px-3 py-2.5">Rating</th>
                              <th className="px-3 py-2.5 text-right">Final Payable</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB]">
                            {msg.structuredPayload.comparisonRows.map((row) => (
                              <tr key={row.itemId}>
                                <td className="px-3 py-2.5 font-semibold text-[#111827]">
                                  {row.title}
                                  {row.badge && (
                                    <span className="ml-1.5 rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                      {row.badge}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-[#475569]">{row.provider}</td>
                                <td className="px-3 py-2.5 text-[#475569]">{row.etaOrDuration}</td>
                                <td className="tabular-nums px-3 py-2.5">{row.rating.toFixed(1)}</td>
                                <td className="tabular-nums px-3 py-2.5 text-right font-bold text-[#14213D]">
                                  {formatINR(row.finalPrice)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                  {/* Photographic Listing Previews */}
                  {msg.structuredPayload?.recommendations &&
                    msg.structuredPayload.recommendations.length > 0 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {msg.structuredPayload.recommendations.map((item) => (
                          <div
                            key={item.id}
                            className="flex gap-3 rounded-lg border border-[#E5E7EB] p-2.5"
                          >
                            <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-md bg-[#F6F7F9]">
                              <SafeImage src={item.imageUrl} alt={item.imageAlt} />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <p className="truncate text-sm font-bold text-[#111827]">
                                  {item.title}
                                </p>
                                <p className="truncate text-xs text-[#64748B]">
                                  {item.bestOffer?.providerName} ·{" "}
                                  {formatINR(item.bestOffer?.finalPrice ?? 0)}
                                </p>
                              </div>
                              <div className="flex items-center gap-3 text-xs font-semibold">
                                <button
                                  type="button"
                                  onClick={() => void saveItem(item.id, item.bestOffer?.id)}
                                  className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
                                >
                                  <Bookmark className="h-3.5 w-3.5" /> Save
                                </button>
                                <Link
                                  href={`/compare?category=${item.category}`}
                                  className="inline-flex items-center gap-1 text-[#475569] hover:text-[#111827]"
                                >
                                  <Scale className="h-3.5 w-3.5" /> Compare
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Follow-ups */}
                  {msg.structuredPayload?.followUps && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.structuredPayload.followUps.map((fu) => (
                        <button
                          key={fu}
                          type="button"
                          onClick={() => void submit(fu)}
                          className="rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-1 text-xs font-medium text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          {fu}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-sm text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
              Querying PostgreSQL catalog...
            </div>
          )}
        </div>

        {/* Sticky Bottom Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(input);
          }}
          className="fixed right-0 bottom-16 left-0 z-30 border-t border-[#E5E7EB] bg-white p-3 lg:bottom-0"
        >
          <div className="mx-auto flex max-w-5xl items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 focus-within:border-[#2563EB] focus-within:bg-white">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything — e.g. Compare pizza under ₹500 or trains to Goa..."
              className="flex-1 bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" /> Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
