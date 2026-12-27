"use client";

import { useState } from "react";
import { User, LogOut, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { PRIORITY_PRESETS, type PriorityWeights } from "@/lib/types";

export default function ProfilePage() {
  const { user, selectedCity, weights, dbReady, setCity, setPreferences, refreshSession, notify } = useApp();
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [draftWeights, setDraftWeights] = useState<PriorityWeights | null>(null);
  const [busy, setBusy] = useState(false);

  const localWeights = draftWeights ?? weights ?? PRIORITY_PRESETS.best;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = authTab === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authTab === "login"
            ? { email, password }
            : { name, email, password, defaultCity: selectedCity }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");
      await refreshSession();
      notify(authTab === "login" ? "Signed in" : "Account created", "success");
      setEmail("");
      setPassword("");
      setName("");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Auth error", "error");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshSession();
    notify("Signed out", "info");
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9]">
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <h1 className="font-display text-3xl font-extrabold text-[#14213D]">
            Profile & preferences
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Your settings sync directly to PostgreSQL through an HTTP-only session cookie. Zero
            browser local storage is used.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {!dbReady && (
          <div className="rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E]">
            PostgreSQL is not connected yet in this environment. Set <code>DATABASE_URL</code> and{" "}
            <code>DIRECT_URL</code> in <code>.env</code>, then run{" "}
            <code>npx prisma db push && npm run db:seed</code> to enable account sign-in and synced
            preferences.
          </div>
        )}
        {/* Account Card */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6">
          {user ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#14213D]">{user.name}</h2>
                  <p className="text-sm text-[#64748B]">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F6F7F9]"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          ) : (
            <div>
              <div className="mb-4 flex gap-2 border-b border-[#E5E7EB] pb-3">
                <button
                  type="button"
                  onClick={() => setAuthTab("login")}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                    authTab === "login"
                      ? "bg-[#14213D] text-white"
                      : "text-[#64748B] hover:text-[#111827]"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab("register")}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                    authTab === "register"
                      ? "bg-[#14213D] text-white"
                      : "text-[#64748B] hover:text-[#111827]"
                  }`}
                >
                  Create account
                </button>
              </div>
              <form onSubmit={handleAuth} className="grid gap-3 sm:grid-cols-2">
                {authTab === "register" && (
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm sm:col-span-2"
                  />
                )}
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  type="password"
                  minLength={authTab === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (8+ characters)"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                    Demo account: demo@worthit.app / WorthItDemo123!
                  </p>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    {authTab === "login" ? "Sign in" : "Create account"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Location & Ranking Weights */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#14213D]">Default city</h2>
            <select
              value={selectedCity}
              onChange={(e) => void setCity(e.target.value)}
              className="mt-2 w-full max-w-xs rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-3 py-2 text-sm font-medium text-[#111827]"
            >
              <option value="bengaluru">Bengaluru</option>
              <option value="mumbai">Mumbai</option>
              <option value="delhi">New Delhi</option>
              <option value="goa">Goa</option>
              <option value="jaipur">Jaipur</option>
            </select>
          </div>

          <div className="border-t border-[#E5E7EB] pt-5">
            <h2 className="font-display text-base font-bold text-[#14213D]">
              Default recommendation weights
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Controls how WorthIt ranks options under &ldquo;Best overall&rdquo;.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["price", "Final price priority"],
                  ["speed", "Speed & ETA priority"],
                  ["rating", "Guest/user rating priority"],
                  ["convenience", "Provider trust & cancellation"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="block text-xs">
                  <div className="mb-1 flex justify-between font-medium text-[#334155]">
                    <span>{label}</span>
                    <span className="tabular-nums font-bold text-[#2563EB]">{localWeights[k]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={localWeights[k]}
                    onChange={(e) =>
                      setDraftWeights({ ...localWeights, [k]: Number(e.target.value) })
                    }
                    className="w-full accent-[#2563EB]"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                void setPreferences("custom", localWeights);
                notify("Default ranking weights saved to PostgreSQL", "success");
              }}
              className="mt-4 rounded-lg bg-[#14213D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              Save weights
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
