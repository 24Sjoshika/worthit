"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ShoppingBag, Minus, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { formatINR } from "@/lib/utils";
import { SafeImage } from "./SafeImage";
import { useApp } from "./AppContext";

interface CartApiResponse {
  items: Array<{
    id: string;
    quantity: number;
    catalogItem: {
      id: string;
      title: string;
      subtitle: string;
      imageUrl: string;
      imageAlt: string;
    };
  }>;
  itemCount: number;
  providerComparison: Array<{
    providerSlug: string;
    providerName: string;
    coveredItems: number;
    totalItems: number;
    isCompleteCart: boolean;
    baseSubtotal: number;
    fees: number;
    taxes: number;
    discount: number;
    finalTotal: number;
    avgEtaMins: number | null;
  }>;
  splitBestTotal: number;
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setCartCount, notify } = useApp();
  const [cart, setCart] = useState<CartApiResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/cart", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CartApiResponse | null) => {
        if (active && data) {
          setCart(data);
          setCartCount(data.itemCount);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, setCartCount]);

  const updateQty = async (catalogItemId: string, quantity: number) => {
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalogItemId, quantity }),
    });
    if (res.ok) {
      const data: CartApiResponse = await res.json();
      setCart(data);
      setCartCount(data.itemCount);
    }
  };

  const clearCart = async () => {
    const res = await fetch("/api/cart", { method: "DELETE" });
    if (res.ok) {
      const data: CartApiResponse = await res.json();
      setCart(data);
      setCartCount(0);
      notify("Cart cleared", "info");
    }
  };

  const bestComplete = cart?.providerComparison.find((p) => p.isCompleteCart);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-[#111827]/40"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-md flex-col border-l border-[#E5E7EB] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
                <h2 className="font-display text-base font-bold text-[#14213D]">
                  Cart Comparison
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F6F7F9]"
                aria-label="Close cart drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {loading && !cart ? (
                <p className="text-sm text-[#64748B]">Loading cart from database...</p>
              ) : !cart || cart.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-6 text-center">
                  <p className="text-sm font-medium text-[#111827]">Your comparison cart is empty</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Add food or grocery items to compare complete checkout totals across providers.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        Items ({cart.itemCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => void clearCart()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Clear
                      </button>
                    </div>
                    {cart.items.map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center gap-3 rounded-lg border border-[#E5E7EB] p-2.5"
                      >
                        <div className="relative h-12 w-14 shrink-0 overflow-hidden rounded-md bg-[#F6F7F9]">
                          <SafeImage src={row.catalogItem.imageUrl} alt={row.catalogItem.imageAlt} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#111827]">
                            {row.catalogItem.title}
                          </p>
                          <p className="truncate text-xs text-[#64748B]">{row.catalogItem.subtitle}</p>
                        </div>
                        <div className="flex items-center gap-1.5 rounded-md border border-[#E5E7EB] px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => void updateQty(row.catalogItem.id, row.quantity - 1)}
                            className="p-0.5 text-[#64748B] hover:text-[#111827]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="tabular-nums w-5 text-center text-xs font-semibold">
                            {row.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => void updateQty(row.catalogItem.id, row.quantity + 1)}
                            className="p-0.5 text-[#64748B] hover:text-[#111827]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Provider-level Cart Totals */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Single-provider checkout totals
                    </h3>
                    {cart.providerComparison.map((p) => {
                      const isWinner = bestComplete?.providerSlug === p.providerSlug;
                      return (
                        <div
                          key={p.providerSlug}
                          className={`rounded-lg border p-3.5 ${
                            isWinner ? "border-[#15803D]/40 bg-[#F0FDF4]/60" : "border-[#E5E7EB] bg-white"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-sm font-bold text-[#111827]">
                                  {p.providerName}
                                </span>
                                {isWinner && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#15803D]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                                    <CheckCircle2 className="h-3 w-3" /> Best cart total
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[#64748B]">
                                {p.coveredItems}/{p.totalItems} items available
                                {p.avgEtaMins ? ` · ~${p.avgEtaMins} min` : ""}
                              </p>
                            </div>
                            <span className="tabular-nums text-base font-bold text-[#14213D]">
                              {formatINR(p.finalTotal)}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#64748B] tabular-nums">
                            <span>Subtotal {formatINR(p.baseSubtotal)}</span>
                            <span>Fees {formatINR(p.fees)}</span>
                            <span>Tax {formatINR(p.taxes)}</span>
                            {p.discount > 0 && (
                              <span className="font-medium text-[#15803D]">
                                Discount −{formatINR(p.discount)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <div className="rounded-lg bg-[#F6F7F9] px-3.5 py-3 text-xs text-[#475569]">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">Split-order theoretical minimum:</span>
                        <span className="tabular-nums font-bold text-[#111827]">
                          {formatINR(cart.splitBestTotal)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Assumes separate checkout per cheapest provider (additional delivery fees may apply).
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
