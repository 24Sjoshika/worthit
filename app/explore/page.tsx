import { Suspense } from "react";
import { ExploreClient } from "@/components/ExploreClient";

export const dynamic = "force-dynamic";

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#64748B]">
          Loading WorthIt explorer...
        </div>
      }
    >
      <ExploreClient />
    </Suspense>
  );
}
