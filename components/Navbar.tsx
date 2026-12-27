"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MapPin,
  ChevronDown,
  Bookmark,
  User,
  Sparkles,
  Check,
  TrendingDown,
  Compass,
  Scale,
  CalendarRange,
} from "lucide-react";
import { useApp } from "./AppContext";
import { cn } from "@/lib/utils";

const CITIES = [
  { slug: "bengaluru", name: "Bengaluru" },
  { slug: "mumbai", name: "Mumbai" },
  { slug: "delhi", name: "New Delhi" },
  { slug: "goa", name: "Goa" },
  { slug: "jaipur", name: "Jaipur" },
];

const NAV_LINKS = [
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/compare", label: "Compare", icon: Scale },
  { href: "/planner", label: "Smart Planner", icon: CalendarRange },
  { href: "/savings", label: "My Savings", icon: TrendingDown },
];

export function Navbar() {
  const pathname = usePathname();
  const { selectedCity, setCity, savedCount, user, setAssistantOpen } = useApp();
  const [cityOpen, setCityOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCityOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const currentCityLabel = CITIES.find((c) => c.slug === selectedCity)?.name || "Bengaluru";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        {/* Left: Brand logo + Location selector */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-1.5 sm:gap-2 focus:outline-none">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#14213D] font-display text-sm font-extrabold tracking-tight text-white">
              W
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-[#14213D] sm:text-lg">
              WorthIt
            </span>
          </Link>

          <div className="hidden h-5 w-px bg-[#E5E7EB] sm:block" />

          {/* Location selector */}
          <div className="relative min-w-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCityOpen((o) => !o)}
              className="flex max-w-full items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] px-2 py-1.5 text-xs font-medium text-[#111827] transition hover:border-[#CBD5E1] hover:bg-white sm:gap-1.5 sm:px-2.5 sm:text-sm"
              aria-expanded={cityOpen}
              aria-label="Select city"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
              <span className="max-w-[68px] truncate sm:max-w-[110px]">{currentCityLabel}</span>
              <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform", cityOpen && "rotate-180")} />
            </button>

            {cityOpen && (
              <div className="absolute left-0 mt-2 w-48 rounded-lg border border-[#E5E7EB] bg-white py-1 shadow-lg">
                <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Active city
                </p>
                {CITIES.map((city) => {
                  const active = city.slug === selectedCity;
                  return (
                    <button
                      key={city.slug}
                      type="button"
                      onClick={() => {
                        void setCity(city.slug);
                        setCityOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-[#F6F7F9]",
                        active ? "font-semibold text-[#2563EB]" : "text-[#111827]"
                      )}
                    >
                      <span>{city.name}</span>
                      {active && <Check className="h-4 w-4 text-[#2563EB]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Center: Primary desktop navigation (lg+ so 768px tablets never wrap/overflow) */}
        <nav className="hidden shrink-0 items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-[#EFF6FF] text-[#2563EB]"
                    : "text-[#475569] hover:bg-[#F6F7F9] hover:text-[#111827]"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Assistant trigger, Saved items, Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="hidden shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-sm font-medium text-[#14213D] transition hover:border-[#2563EB] hover:text-[#2563EB] sm:flex lg:px-3"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Assistant</span>
          </button>

          <Link
            href="/saved"
            className={cn(
              "relative flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition sm:px-2.5",
              pathname === "/saved"
                ? "bg-[#EFF6FF] text-[#2563EB]"
                : "text-[#475569] hover:bg-[#F6F7F9] hover:text-[#111827]"
            )}
            aria-label="Saved items"
          >
            <Bookmark className="h-4 w-4 shrink-0" />
            <span className="hidden xl:inline">Saved</span>
            {savedCount > 0 && (
              <span className="tabular-nums rounded-full bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {savedCount}
              </span>
            )}
          </Link>

          <Link
            href="/profile"
            className={cn(
              "flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2 py-1.5 text-sm font-medium transition sm:px-2.5",
              pathname === "/profile"
                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                : "border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F6F7F9]"
            )}
            aria-label="Profile"
          >
            <User className="h-4 w-4 shrink-0 text-[#64748B]" />
            <span className="hidden sm:inline">{user ? user.name.split(" ")[0] : "Profile"}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
