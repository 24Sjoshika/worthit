import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createSchema = z.object({
  category: z.enum(["FOOD", "RIDES", "STAYS", "TRAVEL", "GROCERIES", "SHOPPING"]),
  query: z.string().min(1).max(200),
  catalogItemIds: z.array(z.string()).default([]),
  selectedOfferId: z.string().optional().nullable(),
  bestOfferId: z.string().optional().nullable(),
  baselineHighPrice: z.number().min(0),
  selectedFinalPrice: z.number().min(0),
  title: z.string().max(180).optional(),
  providerName: z.string().max(80).optional(),
  recordSaving: z.boolean().default(false),
});

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const events = await prisma.comparisonEvent.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    });
    return NextResponse.json({ events });
  } catch (err) {
    console.error("GET /api/comparisons error:", err);
    return NextResponse.json({ error: "Failed to load comparisons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = createSchema.parse(await req.json());
    const session = await getOrCreateSession(true);
    const estimatedSavings = Math.max(0, Math.round(data.baselineHighPrice - data.selectedFinalPrice));

    const event = await prisma.comparisonEvent.create({
      data: {
        sessionId: session.id,
        userId: session.userId,
        category: data.category,
        query: data.query,
        catalogItemIds: data.catalogItemIds,
        selectedOfferId: data.selectedOfferId ?? null,
        bestOfferId: data.bestOfferId ?? null,
        baselineHighPrice: data.baselineHighPrice,
        selectedFinalPrice: data.selectedFinalPrice,
        estimatedSavings,
      },
    });

    let savingsRecord = null;
    if (data.recordSaving && estimatedSavings >= 0) {
      savingsRecord = await prisma.savingsRecord.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          category: data.category,
          title: data.title || data.query,
          providerName: data.providerName || "Selected Provider",
          comparedHighPrice: data.baselineHighPrice,
          chosenPrice: data.selectedFinalPrice,
          savedAmount: estimatedSavings,
        },
      });
    }

    return NextResponse.json({ event, savingsRecord }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid comparison payload" }, { status: 400 });
    }
    console.error("POST /api/comparisons error:", err);
    return NextResponse.json({ error: "Failed to log comparison" }, { status: 500 });
  }
}
