import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const saveSchema = z.object({
  catalogItemId: z.string().min(1),
  offerId: z.string().optional().nullable(),
  note: z.string().max(240).optional(),
});

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const items = await prisma.savedItem.findMany({
      where: { sessionId: session.id },
      include: {
        catalogItem: {
          include: {
            offers: {
              include: { provider: true },
              orderBy: { finalPrice: "asc" },
            },
          },
        },
        offer: { include: { provider: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ items });
  } catch (err) {
    console.error("GET /api/saved error:", err);
    return NextResponse.json({ error: "Failed to load saved items" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = saveSchema.parse(await req.json());
    const session = await getOrCreateSession(true);

    const catalogItem = await prisma.catalogItem.findUnique({
      where: { id: data.catalogItemId },
    });
    if (!catalogItem) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const saved = await prisma.savedItem.upsert({
      where: {
        sessionId_catalogItemId: {
          sessionId: session.id,
          catalogItemId: catalogItem.id,
        },
      },
      update: {
        offerId: data.offerId ?? null,
        note: data.note ?? null,
        userId: session.userId,
      },
      create: {
        sessionId: session.id,
        userId: session.userId,
        catalogItemId: catalogItem.id,
        offerId: data.offerId ?? null,
        category: catalogItem.category,
        note: data.note ?? null,
      },
    });

    const count = await prisma.savedItem.count({ where: { sessionId: session.id } });
    return NextResponse.json({ saved, count }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid save request" }, { status: 400 });
    }
    console.error("POST /api/saved error:", err);
    return NextResponse.json({ error: "Unable to save item" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const catalogItemId = searchParams.get("catalogItemId");
    const id = searchParams.get("id");
    const session = await getOrCreateSession(true);

    if (id) {
      await prisma.savedItem.deleteMany({ where: { id, sessionId: session.id } });
    } else if (catalogItemId) {
      await prisma.savedItem.deleteMany({ where: { catalogItemId, sessionId: session.id } });
    } else {
      return NextResponse.json({ error: "Missing id or catalogItemId" }, { status: 400 });
    }

    const count = await prisma.savedItem.count({ where: { sessionId: session.id } });
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    console.error("DELETE /api/saved error:", err);
    return NextResponse.json({ error: "Unable to remove saved item" }, { status: 500 });
  }
}
