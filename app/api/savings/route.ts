import { NextResponse } from "next/server";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const [records, recentComparisons, savedPlans] = await Promise.all([
      prisma.savingsRecord.findMany({
        where: { sessionId: session.id },
        orderBy: { recordedAt: "desc" },
        take: 100,
      }),
      prisma.comparisonEvent.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.smartPlan.findMany({
        where: { sessionId: session.id, isSaved: true },
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
    ]);

    const totalSaved = records.reduce((s, r) => s + r.savedAmount, 0);
    const totalSpent = records.reduce((s, r) => s + r.chosenPrice, 0);
    const totalBaseline = records.reduce((s, r) => s + r.comparedHighPrice, 0);

    const byCategoryMap = new Map<string, { category: string; saved: number; count: number; spent: number }>();
    for (const r of records) {
      const cur = byCategoryMap.get(r.category) ?? { category: r.category, saved: 0, count: 0, spent: 0 };
      cur.saved += r.savedAmount;
      cur.spent += r.chosenPrice;
      cur.count += 1;
      byCategoryMap.set(r.category, cur);
    }

    return NextResponse.json({
      records,
      summary: {
        totalSaved: Math.round(totalSaved),
        totalSpent: Math.round(totalSpent),
        totalBaseline: Math.round(totalBaseline),
        avgSavingsPct: totalBaseline > 0 ? Math.round((totalSaved / totalBaseline) * 100) : 0,
        decisionCount: records.length,
        byCategory: Array.from(byCategoryMap.values()).sort((a, b) => b.saved - a.saved),
      },
      recentComparisons,
      savedPlans,
    });
  } catch (err) {
    console.error("GET /api/savings error:", err);
    return NextResponse.json({ error: "Failed to load savings ledger" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const session = await getOrCreateSession(true);
    if (!id) return NextResponse.json({ error: "Missing record id" }, { status: 400 });
    await prisma.savingsRecord.deleteMany({ where: { id, sessionId: session.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/savings error:", err);
    return NextResponse.json({ error: "Failed to delete savings record" }, { status: 500 });
  }
}
