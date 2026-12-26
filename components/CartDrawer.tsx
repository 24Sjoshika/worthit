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
    unitFinalPrice: number;
    unitProviderName: string;
    lineTotal: number;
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
  bestCartTotal: number;
  bestCartProvider: string | null;
  cartSavings: number;
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setCartCount, notify } = useApp();
  const [cart, setCart] = useState<CartApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      fetch("/api/cart", { cache: "no-store" })
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || "Unable to load cart.");
          return data as CartApiResponse;
        })
        .then((data) => {
          if (active) {
            setCart(data);
            setCartCount(data.itemCount);
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load cart.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, setCartCount]);

  const updateQty = async (catalogItemId: string, quantity: number) => {
    setBusyItemId(catalogItemId);
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ catalogItemId, quantity: Math.max(0, quantity) }),
      });
      if (!res.ok) throw new Error("Failed");
      const data: CartApiResponse = await res.json();
      setCart(data);
      setCartCount(data.itemCount);
      if (quantity === 0) notify("Item removed from cart", "info");
    } catch {
      notify("Could not update cart item", "error");
    } finally {
      setBusyItemId(null);
    }
  };

  const removeItem = async (catalogItemId: string, title: string) => {
    setBusyItemId(catalogItemId);
    try {
      const res = await fetch(`/api/cart?catalogItemId=${encodeURIComponent(catalogItemId)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      const data: CartApiResponse = await res.json();
      setCart(data);
      setCartCount(data.itemCount);
      notify(`Removed ${title} from cart`, "info");
    } catch {
      notify("Could not remove item from cart", "error");
    } finally {
      setBusyItemId(null);
    }
  };

  const clearCart = async () => {
    try {
      const res = await fetch("/api/cart", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      const data: CartApiResponse = await res.json();
      setCart(data);
      setCartCount(0);
      notify("Cart cleared", "info");
    } catch {
      notify("Could not clear cart", "error");
    }
  };

  const bestComplete = cart?.providerComparison.find((p) => p.isCompleteCart);
  const itemsSubtotal = cart?.items.reduce((s, r) => s + r.lineTotal, 0) ?? 0;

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
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
                <div>
                  <h2 className="font-display text-base font-bold text-[#14213D]">
                    Cart Comparison
                  </h2>
                  {cart && cart.itemCount > 0 && (
                    <p className="text-[11px] text-[#64748B] tabular-nums">
                      {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"} selected
                    </p>
                  )}
                </div>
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

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {loading && !cart ? (
                <p className="text-sm text-[#64748B]">Loading cart from database...</p>
              ) : error ? (
                <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-4 text-xs text-[#DC2626]">
                  {error}
                </div>
              ) : !cart || cart.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-6 text-center">
                  <p className="text-sm font-medium text-[#111827]">Your comparison cart is empty</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Add food or grocery items to compare complete checkout totals across providers.
                  </p>
                </div>
              ) : (
                <>
                  {/* Line Items with individual Delete button & per-item price */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        Selected items ({cart.itemCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => void clearCart()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#DC2626] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Clear all
                      </button>
                    </div>
                    {cart.items.map((row) => {
                      const isBusy = busyItemId === row.catalogItem.id;
                      return (
                        <div
                          key={row.id}
                          className={`rounded-lg border border-[#E5E7EB] p-3 transition ${
                            isBusy ? "opacity-60" : "bg-white"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-md bg-[#F6F7F9]">
                              <SafeImage
                                src={row.catalogItem.imageUrl}
                                alt={row.catalogItem.imageAlt}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="truncate text-sm font-semibold text-[#111827]">
                                  {row.catalogItem.title}
                                </p>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void removeItem(row.catalogItem.id, row.catalogItem.title)
                                  }
                                  className="shrink-0 rounded p-1 text-[#64748B] transition hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-40"
                                  aria-label={`Delete ${row.catalogItem.title}`}
                                  title="Remove item from cart"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                              <p className="truncate text-xs text-[#64748B]">
                                {row.catalogItem.subtitle}
                              </p>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <div className="tabular-nums text-xs">
                                  <span className="font-bold text-[#14213D]">
                                    {formatINR(row.lineTotal)}
                                  </span>
                                  <span className="ml-1.5 text-[#64748B]">
                                    ({formatINR(row.unitFinalPrice)} × {row.quantity} ·{" "}
                                    {row.unitProviderName})
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F6F7F9] px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void updateQty(row.catalogItem.id, row.quantity - 1)
                                    }
                                    className="p-0.5 text-[#475569] hover:text-[#111827] disabled:opacity-40"
                                    aria-label={`Decrease quantity of ${row.catalogItem.title}`}
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="tabular-nums w-5 text-center text-xs font-semibold text-[#111827]">
                                    {row.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void updateQty(row.catalogItem.id, row.quantity + 1)
                                    }
                                    className="p-0.5 text-[#475569] hover:text-[#111827] disabled:opacity-40"
                                    aria-label={`Increase quantity of ${row.catalogItem.title}`}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Provider-level Cart Totals */}
                  <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Single-provider checkout totals
                    </h3>
                    {cart.providerComparison.map((p) => {
                      const isWinner = bestComplete?.providerSlug === p.providerSlug;
                      return (
                        <div
                          key={p.providerSlug}
                          className={`rounded-lg border p-3.5 ${
                            isWinner
                              ? "border-[#15803D]/40 bg-[#F0FDF4]/60"
                              : "border-[#E5E7EB] bg-white"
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

            {/* Pinned Total Amount Footer */}
            {cart && cart.items.length > 0 && (
              <div className="border-t border-[#E5E7EB] bg-[#F6F7F9] px-5 py-4">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>Items subtotal ({cart.itemCount} qty)</span>
                  <span className="tabular-nums font-medium text-[#111827]">
                    {formatINR(itemsSubtotal)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#14213D]">Total payable</p>
                    <p className="text-[11px] text-[#64748B]">
                      {bestComplete
                        ? `Best complete cart via ${bestComplete.providerName} (incl. fees & tax)`
                        : "Lowest estimated combined total across items"}
                    </p>
                  </div>
                  <span className="tabular-nums font-display text-2xl font-extrabold text-[#14213D]">
                    {formatINR(cart.bestCartTotal)}
                  </span>
                </div>
                {cart.cartSavings > 0 && (
                  <p className="mt-1.5 text-xs font-semibold text-[#15803D] tabular-nums">
                    Saves {formatINR(cart.cartSavings)} vs highest complete-cart provider quote
                  </p>
                )}
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
