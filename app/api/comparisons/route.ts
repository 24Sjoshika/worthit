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

    // Derive authoritative prices from PostgreSQL whenever catalogItemId / offerId are supplied
    let verifiedHigh = Math.max(0, Math.round(data.baselineHighPrice));
    let verifiedSelected = Math.max(0, Math.round(data.selectedFinalPrice));
    let verifiedProvider = data.providerName || "Selected Provider";
    let verifiedTitle = data.title || data.query;

    if (data.catalogItemIds.length > 0) {
      const dbItem = await prisma.catalogItem.findUnique({
        where: { id: data.catalogItemIds[0] },
        include: { offers: { include: { provider: true } } },
      });
      if (dbItem && dbItem.offers.length > 0) {
        verifiedTitle = dbItem.title;
        verifiedHigh = Math.max(...dbItem.offers.map((o) => Math.round(o.finalPrice)));
        const matchedOffer = data.selectedOfferId
          ? dbItem.offers.find((o) => o.id === data.selectedOfferId)
          : dbItem.offers.reduce((a, b) => (a.finalPrice <= b.finalPrice ? a : b));
        if (matchedOffer) {
          verifiedSelected = Math.round(matchedOffer.finalPrice);
          verifiedProvider = matchedOffer.provider.name;
        }
      }
    }

    const estimatedSavings = Math.max(0, verifiedHigh - verifiedSelected);

    // Deduplicate accidental rapid double-clicks within 5 seconds
    const recentDup = await prisma.savingsRecord.findFirst({
      where: {
        sessionId: session.id,
        category: data.category,
        title: verifiedTitle,
        providerName: verifiedProvider,
        chosenPrice: verifiedSelected,
        recordedAt: { gte: new Date(Date.now() - 5000) },
      },
    });

    const event = await prisma.comparisonEvent.create({
      data: {
        sessionId: session.id,
        userId: session.userId,
        category: data.category,
        query: data.query,
        catalogItemIds: data.catalogItemIds,
        selectedOfferId: data.selectedOfferId ?? null,
        bestOfferId: data.bestOfferId ?? null,
        baselineHighPrice: verifiedHigh,
        selectedFinalPrice: verifiedSelected,
        estimatedSavings,
      },
    });

    let savingsRecord = recentDup;
    if (data.recordSaving && !recentDup) {
      savingsRecord = await prisma.savingsRecord.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          category: data.category,
          title: verifiedTitle,
          providerName: verifiedProvider,
          comparedHighPrice: verifiedHigh,
          chosenPrice: verifiedSelected,
          savedAmount: estimatedSavings,
        },
      });
    }

    return NextResponse.json({ event, savingsRecord, deduplicated: Boolean(recentDup) }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid comparison payload" }, { status: 400 });
    }
    console.error("POST /api/comparisons error:", err);
    return NextResponse.json({ error: "Failed to log comparison" }, { status: 500 });
  }
}
