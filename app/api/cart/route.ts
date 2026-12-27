import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const cartSchema = z.object({
  catalogItemId: z.string().min(1),
  offerId: z.string().optional().nullable(),
  quantity: z.number().int().min(1).max(20).default(1),
});

async function buildCartResponse(sessionId: string) {
  const rows = await prisma.cartItem.findMany({
    where: { sessionId },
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
    orderBy: { createdAt: "asc" },
  });

  // Compute cart-level provider comparison (e.g., all items ordered via Swiggy vs Zomato vs ONDC)
  const providerTotals = new Map<
    string,
    { providerName: string; providerSlug: string; coveredItems: number; totalPrice: number; baseSubtotal: number; fees: number; taxes: number; discount: number; avgEta: number[] }
  >();

  for (const row of rows) {
    for (const offer of row.catalogItem.offers) {
      const slug = offer.provider.slug;
      const existing = providerTotals.get(slug) ?? {
        providerName: offer.provider.name,
        providerSlug: slug,
        coveredItems: 0,
        totalPrice: 0,
        baseSubtotal: 0,
        fees: 0,
        taxes: 0,
        discount: 0,
        avgEta: [],
      };
      existing.coveredItems += 1;
      existing.baseSubtotal += offer.basePrice * row.quantity;
      // Delivery/platform fee charged once (highest single fee) per provider cart rather than duplicated per item
      existing.fees = Math.max(existing.fees, offer.fees);
      existing.taxes += offer.taxes * row.quantity;
      existing.discount += offer.discount * row.quantity;
      existing.totalPrice = Math.max(0, existing.baseSubtotal + existing.fees + existing.taxes - existing.discount);
      if (offer.etaMins) existing.avgEta.push(offer.etaMins);
      providerTotals.set(slug, existing);
    }
  }

  const providerComparison = Array.from(providerTotals.values())
    .map((p) => ({
      providerSlug: p.providerSlug,
      providerName: p.providerName,
      coveredItems: p.coveredItems,
      totalItems: rows.length,
      isCompleteCart: p.coveredItems === rows.length && rows.length > 0,
      baseSubtotal: Math.round(p.baseSubtotal),
      fees: Math.round(p.fees),
      taxes: Math.round(p.taxes),
      discount: Math.round(p.discount),
      finalTotal: Math.round(p.totalPrice),
      avgEtaMins: p.avgEta.length ? Math.round(p.avgEta.reduce((a, b) => a + b, 0) / p.avgEta.length) : null,
    }))
    .sort((a, b) => {
      if (a.isCompleteCart !== b.isCompleteCart) return a.isCompleteCart ? -1 : 1;
      return a.finalTotal - b.finalTotal;
    });

  // Enrich each cart row with best unit price, provider name, and line total
  const enrichedItems = rows.map((row) => {
    const cheapest = row.catalogItem.offers[0];
    const selectedOffer = row.offer ?? cheapest;
    const unitFinalPrice = selectedOffer ? Math.round(selectedOffer.finalPrice) : 0;
    return {
      ...row,
      unitFinalPrice,
      unitProviderName: selectedOffer?.provider.name ?? "Provider",
      lineTotal: Math.round(unitFinalPrice * row.quantity),
    };
  });

  // Also calculate split-best (pick cheapest provider per individual item)
  const splitBestTotal = enrichedItems.reduce((sum, row) => {
    const cheapest = row.catalogItem.offers[0];
    return sum + (cheapest ? cheapest.finalPrice * row.quantity : 0);
  }, 0);

  const completeProviders = providerComparison.filter((p) => p.isCompleteCart);
  const bestSingleProvider = completeProviders[0] ?? null;
  const highestSingleProvider = completeProviders.length > 0 ? completeProviders[completeProviders.length - 1] : null;
  const cartSavings =
    bestSingleProvider && highestSingleProvider
      ? Math.max(0, highestSingleProvider.finalTotal - bestSingleProvider.finalTotal)
      : 0;

  return {
    items: enrichedItems,
    itemCount: enrichedItems.reduce((s, r) => s + r.quantity, 0),
    providerComparison,
    splitBestTotal: Math.round(splitBestTotal),
    bestCartTotal: bestSingleProvider ? bestSingleProvider.finalTotal : Math.round(splitBestTotal),
    bestCartProvider: bestSingleProvider ? bestSingleProvider.providerName : null,
    cartSavings,
  };
}

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const data = await buildCartResponse(session.id);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return NextResponse.json({ error: "Failed to load cart" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = cartSchema.parse(await req.json());
    const session = await getOrCreateSession(true);

    const catalogItem = await prisma.catalogItem.findUnique({ where: { id: data.catalogItemId } });
    if (!catalogItem) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        sessionId_catalogItemId: {
          sessionId: session.id,
          catalogItemId: catalogItem.id,
        },
      },
    });

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: {
          quantity: Math.min(20, existing.quantity + data.quantity),
          offerId: data.offerId ?? existing.offerId,
        },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          sessionId: session.id,
          userId: session.userId,
          catalogItemId: catalogItem.id,
          offerId: data.offerId ?? null,
          category: catalogItem.category,
          quantity: data.quantity,
        },
      });
    }

    const response = await buildCartResponse(session.id);
    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid cart request" }, { status: 400 });
    }
    console.error("POST /api/cart error:", err);
    return NextResponse.json({ error: "Unable to add to cart" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = z
      .object({
        catalogItemId: z.string().min(1),
        quantity: z.number().int().min(0).max(20),
      })
      .parse(await req.json());

    const session = await getOrCreateSession(true);
    if (body.quantity === 0) {
      await prisma.cartItem.deleteMany({
        where: { sessionId: session.id, catalogItemId: body.catalogItemId },
      });
    } else {
      await prisma.cartItem.updateMany({
        where: { sessionId: session.id, catalogItemId: body.catalogItemId },
        data: { quantity: body.quantity },
      });
    }

    const response = await buildCartResponse(session.id);
    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid cart update request" }, { status: 400 });
    }
    console.error("PATCH /api/cart error:", err);
    return NextResponse.json({ error: "Unable to update cart" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const catalogItemId = searchParams.get("catalogItemId");
    const session = await getOrCreateSession(true);

    if (catalogItemId) {
      await prisma.cartItem.deleteMany({
        where: { sessionId: session.id, catalogItemId },
      });
    } else {
      await prisma.cartItem.deleteMany({ where: { sessionId: session.id } });
    }

    const response = await buildCartResponse(session.id);
    return NextResponse.json(response);
  } catch (err) {
    console.error("DELETE /api/cart error:", err);
    return NextResponse.json({ error: "Unable to clear cart" }, { status: 500 });
  }
}
