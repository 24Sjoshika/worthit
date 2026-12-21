import { Suspense } from "react";
import { SmartPlannerClient } from "@/components/SmartPlannerClient";

export const dynamic = "force-dynamic";

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-[#64748B]">
          Loading Smart Planner...
        </div>
      }
    >
      <SmartPlannerClient />
    </Suspense>
  );
}
