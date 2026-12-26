"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { combinePriorityWeights, parseSortModes, PRIORITY_PRESETS, type PriorityWeights } from "@/lib/types";

interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "error" | "info";
}

interface UserInfo {
  id: string;
  email: string;
  name: string;
  defaultCity: string;
  preferences: PriorityWeights;
}

interface AppContextValue {
  selectedCity: string;
  priorityPreset: string;
  weights: PriorityWeights;
  dietaryFilter: string;
  user: UserInfo | null;
  savedCount: number;
  cartCount: number;
  savingsCount: number;
  totalSaved: number;
  dbReady: boolean;
  assistantOpen: boolean;
  assistantPrompt: string;
  setAssistantOpen: (open: boolean, initialPrompt?: string) => void;
  setCity: (city: string) => Promise<void>;
  setPreferences: (preset: string, weights?: PriorityWeights) => Promise<void>;
  refreshSession: () => Promise<void>;
  setSavedCount: (n: number) => void;
  setCartCount: (n: number) => void;
  notify: (text: string, tone?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [selectedCity, setSelectedCity] = useState("bengaluru");
  const [priorityPreset, setPriorityPreset] = useState<string>("best");
  const [weights, setWeights] = useState<PriorityWeights>(PRIORITY_PRESETS.best);
  const [dietaryFilter, setDietaryFilter] = useState("ALL");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [savingsCount, setSavingsCount] = useState(0);
  const [totalSaved, setTotalSaved] = useState(0);
  const [dbReady, setDbReady] = useState(true);
  const [assistantOpen, setAssistantOpenState] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: "success" | "error" | "info" = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      if (!res.ok) {
        setDbReady(false);
        return;
      }
      const data = await res.json();
      setDbReady(true);
      setSelectedCity(data.selectedCity || "bengaluru");
      setPriorityPreset(data.priorityPreset || "best");
      setWeights(data.weights || PRIORITY_PRESETS.best);
      setDietaryFilter(data.dietaryFilter || "ALL");
      setUser(data.user || null);
      setSavedCount(data.savedCount ?? 0);
      setCartCount(data.cartCount ?? 0);
      setSavingsCount(data.savingsCount ?? 0);
      setTotalSaved(data.totalSaved ?? 0);
    } catch {
      setDbReady(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshSession]);

  const setCity = useCallback(
    async (city: string) => {
      setSelectedCity(city);
      try {
        const res = await fetch("/api/session", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selectedCity: city }),
        });
        if (res.ok) {
          notify(`Location updated to ${city.charAt(0).toUpperCase() + city.slice(1)}`, "success");
        }
      } catch {
        notify("Could not persist location to database", "error");
      }
    },
    [notify]
  );

  const setPreferences = useCallback(
    async (preset: string, nextWeights?: PriorityWeights) => {
      const parsedModes = parseSortModes(preset);
      const canonicalPreset = parsedModes.join(",");
      setPriorityPreset(canonicalPreset);
      const resolved =
        nextWeights ??
        (!parsedModes.includes("custom") ? combinePriorityWeights(parsedModes) : weights);
      setWeights(resolved);
      try {
        await fetch("/api/session", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ priorityPreset: canonicalPreset, weights: resolved }),
        });
      } catch {
        notify("Could not save preference weights", "error");
      }
    },
    [notify, weights]
  );

  const setAssistantOpen = useCallback((open: boolean, initialPrompt?: string) => {
    if (initialPrompt !== undefined) {
      setAssistantPrompt(initialPrompt);
    }
    setAssistantOpenState(open);
  }, []);

  return (
    <AppContext.Provider
      value={{
        selectedCity,
        priorityPreset,
        weights,
        dietaryFilter,
        user,
        savedCount,
        cartCount,
        savingsCount,
        totalSaved,
        dbReady,
        assistantOpen,
        assistantPrompt,
        setAssistantOpen,
        setCity,
        setPreferences,
        refreshSession,
        setSavedCount,
        setCartCount,
        notify,
      }}
    >
      {children}

      {/* Minimal grounded feedback toast stack */}
      <div className="pointer-events-none fixed right-4 bottom-24 z-50 flex flex-col gap-2 md:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-lg border px-4 py-2.5 text-sm font-medium shadow-md transition-all ${
              t.tone === "success"
                ? "border-[#15803D]/20 bg-white text-[#15803D]"
                : t.tone === "error"
                ? "border-[#DC2626]/20 bg-white text-[#DC2626]"
                : "border-[#E5E7EB] bg-[#14213D] text-white"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
