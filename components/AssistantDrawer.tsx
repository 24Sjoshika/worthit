"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { X, Send, Sparkles, ArrowUpRight, Bookmark, Scale, Loader2 } from "lucide-react";
import { useApp } from "./AppContext";
import { SafeImage } from "./SafeImage";
import { formatINR } from "@/lib/utils";
import type { AssistantStructuredPayload } from "@/lib/types";

interface MessageItem {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  structuredPayload?: AssistantStructuredPayload | null;
}

const STARTERS = [
  "Compare biryani delivery prices under ₹400",
  "Fastest ride to the airport right now",
  "Free cancellation resorts in Goa under ₹6,000",
  "Compare train vs flight from Bengaluru to Goa",
];

export function AssistantDrawer() {
  const { assistantOpen, assistantPrompt, setAssistantOpen, setSavedCount, notify } = useApp();
  const [threadId, setThreadId] = useState<string | undefined>();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const msgCounterRef = useRef(0);

  useEffect(() => {
    if (assistantOpen && assistantPrompt) {
      const id = setTimeout(() => setInput(assistantPrompt), 0);
      return () => clearTimeout(id);
    }
  }, [assistantOpen, assistantPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendQuery = async (queryText: string, overridePreferences?: Record<string, unknown>) => {
    const trimmed = queryText.trim();
    if (!trimmed || loading) return;

    msgCounterRef.current += 1;
    const tempId = `tmp-${msgCounterRef.current}`;
    setMessages((prev) => [...prev, { id: tempId, role: "USER", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, threadId, overridePreferences }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      if (data.threadId) setThreadId(data.threadId);
      setMessages((prev) => [...prev, data.message]);
    } catch {
      notify("Assistant could not query the database right now.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveItem = async (itemId: string, offerId?: string) => {
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId: itemId, offerId }),
      });
      if (res.ok) {
        const d = await res.json();
        setSavedCount(d.count);
        notify("Saved to your account", "success");
      }
    } catch {
      notify("Unable to save item", "error");
    }
  };

  return (
    <AnimatePresence>
      {assistantOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setAssistantOpen(false)}
            className="fixed inset-0 z-50 bg-[#111827]/40 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-lg flex-col border-l border-[#E5E7EB] bg-white shadow-2xl"
            aria-label="WorthIt AI Assistant"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#14213D]">WorthIt Assistant</h2>
                  <p className="text-xs text-[#64748B]">Grounded in live catalog pricing</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/assistant"
                  onClick={() => setAssistantOpen(false)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs font-medium text-[#111827] hover:bg-[#F6F7F9]"
                >
                  Full view <ArrowUpRight className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={() => setAssistantOpen(false)}
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F6F7F9] hover:text-[#111827]"
                  aria-label="Close assistant"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.length === 0 && (
                <div className="space-y-4 pt-4">
                  <p className="text-sm text-[#64748B]">
                    Ask in plain language to compare final payable prices, filter preferences, or build a budget-aware shortlist.
                  </p>
                  <div className="grid gap-2">
                    {STARTERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void sendQuery(s)}
                        className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-left text-sm text-[#111827] transition hover:border-[#2563EB] hover:bg-[#EFF6FF]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div key={m.id} className={m.role === "USER" ? "flex justify-end" : "space-y-3"}>
                  {m.role === "USER" ? (
                    <div className="max-w-[85%] rounded-xl rounded-br-sm bg-[#14213D] px-4 py-2.5 text-sm text-white">
                      {m.content}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-3 text-sm leading-relaxed text-[#111827]">
                        {m.content.replace(/\*\*/g, "")}
                      </div>

                      {m.structuredPayload?.extractedPreferences && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-medium text-[#64748B]">Filters:</span>
                          {m.structuredPayload.category && (
                            <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#2563EB]">
                              {m.structuredPayload.category}
                            </span>
                          )}
                          {m.structuredPayload.extractedPreferences.city && (
                            <span className="rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#111827]">
                              {m.structuredPayload.extractedPreferences.city}
                            </span>
                          )}
                          {m.structuredPayload.extractedPreferences.budget && (
                            <span className="tabular-nums rounded-md border border-[#E5E7EB] bg-white px-2 py-0.5 text-[#111827]">
                              ≤ {formatINR(m.structuredPayload.extractedPreferences.budget)}
                            </span>
                          )}
                          {m.structuredPayload.extractedPreferences.dietary && (
                            <span className="rounded-md border border-[#15803D]/30 bg-white px-2 py-0.5 text-[#15803D]">
                              {m.structuredPayload.extractedPreferences.dietary}
                            </span>
                          )}
                        </div>
                      )}

                      {m.structuredPayload?.recommendations?.slice(0, 3).map((item) => (
                        <div
                          key={item.id}
                          className="flex gap-3 rounded-lg border border-[#E5E7EB] bg-white p-2.5"
                        >
                          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-md bg-[#F6F7F9]">
                            <SafeImage src={item.imageUrl} alt={item.imageAlt} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-[#111827]">
                                {item.title}
                              </p>
                              <span className="tabular-nums shrink-0 text-sm font-bold text-[#14213D]">
                                {formatINR(item.bestOffer?.finalPrice ?? 0)}
                              </span>
                            </div>
                            <p className="truncate text-xs text-[#64748B]">
                              {item.bestOffer?.providerName} · {item.rating.toFixed(1)} rating
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleSaveItem(item.id, item.bestOffer?.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                              >
                                <Bookmark className="h-3 w-3" /> Save
                              </button>
                              <Link
                                href={`/compare?category=${item.category}`}
                                onClick={() => setAssistantOpen(false)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#111827]"
                              >
                                <Scale className="h-3 w-3" /> Compare
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}

                      {m.structuredPayload?.followUps && m.structuredPayload.followUps.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {m.structuredPayload.followUps.slice(0, 3).map((fu) => (
                            <button
                              key={fu}
                              type="button"
                              onClick={() => void sendQuery(fu)}
                              className="rounded-full border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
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
                <div className="flex items-center gap-2 rounded-lg bg-[#F6F7F9] px-3 py-2 text-xs text-[#64748B]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                  Checking live database quotes...
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendQuery(input);
              }}
              className="border-t border-[#E5E7EB] p-4"
            >
              <div className="flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 focus-within:border-[#2563EB] focus-within:bg-white">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask to compare food, rides, stays, or travel..."
                  className="flex-1 bg-transparent text-sm text-[#111827] placeholder-[#64748B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="flex h-8 w-8 items-center justify-center rounded-md bg-[#2563EB] text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
