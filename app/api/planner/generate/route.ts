import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { generateSmartPlan } from "@/lib/planner-engine";

const plannerSchema = z.object({
  naturalQuery: z.string().max(400).optional(),
  originCity: z.string().max(40).optional(),
  destinationCity: z.string().max(40).optional(),
  totalBudget: z.number().min(3000).max(500000).optional(),
  travelers: z.number().int().min(1).max(8).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  categories: z.array(z.enum(["TRAVEL", "STAYS", "FOOD", "RIDES"])).optional(),
  preferenceTier: z.enum(["saver", "balanced", "comfort"]).optional(),
  dietary: z.enum(["ALL", "VEG", "VEGAN"]).optional(),
  mustHaves: z.array(z.string()).optional(),
  flexible: z.array(z.string()).optional(),
  lockedSlots: z
    .record(z.string(), z.object({ itemId: z.string(), offerId: z.string() }))
    .optional(),
  existingPlanId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = plannerSchema.parse(await req.json());
    const session = await getOrCreateSession(true);

    const plan = await generateSmartPlan({
      ...body,
      sessionId: session.id,
      userId: session.userId,
    });

    return NextResponse.json({ plan });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid planner parameters", issues: err.issues }, { status: 400 });
    }
    console.error("POST /api/planner/generate error:", err);
    return NextResponse.json({ error: "Unable to generate optimized plan right now." }, { status: 500 });
  }
}
