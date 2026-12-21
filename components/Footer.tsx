import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#E5E7EB] bg-[#F6F7F9]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#14213D] font-display text-xs font-extrabold text-white">
                W
              </span>
              <span className="font-display text-base font-extrabold text-[#14213D]">WorthIt</span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#64748B]">
              Transparent price comparison and cross-category budget planning across food, rides,
              stays, travel, groceries, and everyday shopping.
            </p>
            <p className="mt-3 text-xs text-[#64748B]">
              Demo notice: Merchant quotes reflect simulated comparison data for demonstration.
              All listing photos are representative openly licensed photography — see{" "}
              <Link href="/attribution" className="underline hover:text-[#111827]">
                asset attribution
              </Link>
              .
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
              Categories
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#64748B]">
              <li><Link href="/explore?category=FOOD" className="hover:text-[#111827]">Food delivery</Link></li>
              <li><Link href="/explore?category=RIDES" className="hover:text-[#111827]">City rides</Link></li>
              <li><Link href="/explore?category=STAYS" className="hover:text-[#111827]">Hotels & stays</Link></li>
              <li><Link href="/explore?category=TRAVEL" className="hover:text-[#111827]">Flights, trains & buses</Link></li>
              <li><Link href="/explore?category=GROCERIES" className="hover:text-[#111827]">Groceries</Link></li>
              <li><Link href="/explore?category=SHOPPING" className="hover:text-[#111827]">Shopping</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
              Workspace
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#64748B]">
              <li><Link href="/compare" className="hover:text-[#111827]">Price comparison</Link></li>
              <li><Link href="/planner" className="hover:text-[#111827]">Smart Planner</Link></li>
              <li><Link href="/assistant" className="hover:text-[#111827]">AI Search Assistant</Link></li>
              <li><Link href="/savings" className="hover:text-[#111827]">My Savings</Link></li>
              <li><Link href="/saved" className="hover:text-[#111827]">Saved items</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#E5E7EB] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} WorthIt. Persistent workspace powered by PostgreSQL.</span>
          <span>No local browser storage · All preferences synced via database session.</span>
        </div>
      </div>
    </footer>
  );
}
