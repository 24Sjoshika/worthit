import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const plans = await prisma.smartPlan.findMany({
      where: { sessionId: session.id, isSaved: true },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });
    return NextResponse.json({ plans });
  } catch (err) {
    console.error("GET /api/planner/plans error:", err);
    return NextResponse.json({ error: "Failed to load saved plans" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = z
      .object({
        id: z.string().min(1),
        isSaved: z.boolean(),
      })
      .parse(await req.json());

    const session = await getOrCreateSession(true);
    const plan = await prisma.smartPlan.findFirst({
      where: { id: body.id, sessionId: session.id },
    });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

    const updated = await prisma.smartPlan.update({
      where: { id: plan.id },
      data: { isSaved: body.isSaved },
    });
    return NextResponse.json({ plan: updated });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid plan update payload" }, { status: 400 });
    }
    console.error("PATCH /api/planner/plans error:", err);
    return NextResponse.json({ error: "Failed to update plan" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const session = await getOrCreateSession(true);
    if (!id) return NextResponse.json({ error: "Missing plan id" }, { status: 400 });
    await prisma.smartPlan.deleteMany({ where: { id, sessionId: session.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/planner/plans error:", err);
    return NextResponse.json({ error: "Failed to delete plan" }, { status: 500 });
  }
}
