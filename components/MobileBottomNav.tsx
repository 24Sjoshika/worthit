"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Scale, CalendarRange, TrendingDown, Home } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/compare", label: "Compare", icon: Scale },
  { href: "/planner", label: "Planner", icon: CalendarRange },
  { href: "/savings", label: "Savings", icon: TrendingDown },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E5E7EB] bg-white/95 backdrop-blur-sm md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition",
                active ? "text-[#2563EB]" : "text-[#64748B]"
              )}
            >
              <Icon className={cn("h-5 w-5", active ? "stroke-[2.2]" : "stroke-[1.7]")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
