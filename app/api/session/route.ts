import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateSession, normalizeWeights } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PRIORITY_PRESETS, type SortMode } from "@/lib/types";

const patchSchema = z.object({
  selectedCity: z.string().min(2).max(40).optional(),
  priorityPreset: z.enum(["best", "cheapest", "fastest", "highest_rated", "custom"]).optional(),
  weights: z
    .object({
      price: z.number().min(0).max(100),
      speed: z.number().min(0).max(100),
      rating: z.number().min(0).max(100),
      convenience: z.number().min(0).max(100),
    })
    .optional(),
  dietaryFilter: z.enum(["ALL", "VEG", "VEGAN", "NON_VEG"]).optional(),
});

export async function GET() {
  try {
    const session = await getOrCreateSession(true);
    const [savedCount, cartCount, savingsRecords] = await Promise.all([
      prisma.savedItem.count({ where: { sessionId: session.id } }),
      prisma.cartItem.count({ where: { sessionId: session.id } }),
      prisma.savingsRecord.findMany({
        where: { sessionId: session.id },
        select: { savedAmount: true },
      }),
    ]);

    return NextResponse.json({
      sessionId: session.id,
      selectedCity: session.selectedCity,
      priorityPreset: session.priorityPreset as SortMode,
      weights: normalizeWeights(session.weights),
      dietaryFilter: session.dietaryFilter,
      user: session.user
        ? {
            id: session.user.id,
            email: session.user.email,
            name: session.user.name,
            defaultCity: session.user.defaultCity,
            preferences: normalizeWeights(session.user.preferences),
          }
        : null,
      savedCount,
      cartCount,
      savingsCount: savingsRecords.length,
      totalSaved: savingsRecords.reduce((s, r) => s + r.savedAmount, 0),
    });
  } catch (err) {
    console.error("GET /api/session error:", err);
    return NextResponse.json(
      { error: "Database unavailable. Verify DATABASE_URL is configured for PostgreSQL." },
      { status: 503 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = patchSchema.parse(await req.json());
    const session = await getOrCreateSession(true);

    const nextPreset = body.priorityPreset ?? (session.priorityPreset as SortMode);
    const nextWeights =
      body.weights !== undefined
        ? normalizeWeights(body.weights)
        : body.priorityPreset && body.priorityPreset !== "custom"
        ? PRIORITY_PRESETS[body.priorityPreset]
        : normalizeWeights(session.weights);

    const updated = await prisma.visitorSession.update({
      where: { id: session.id },
      data: {
        ...(body.selectedCity ? { selectedCity: body.selectedCity.toLowerCase() } : {}),
        ...(body.priorityPreset ? { priorityPreset: nextPreset } : {}),
        weights: nextWeights as unknown as object,
        ...(body.dietaryFilter ? { dietaryFilter: body.dietaryFilter } : {}),
      },
      include: { user: true },
    });

    if (updated.userId && (body.selectedCity || body.weights)) {
      await prisma.user.update({
        where: { id: updated.userId },
        data: {
          ...(body.selectedCity ? { defaultCity: body.selectedCity.toLowerCase() } : {}),
          ...(body.weights ? { preferences: nextWeights as unknown as object } : {}),
        },
      });
    }

    return NextResponse.json({
      sessionId: updated.id,
      selectedCity: updated.selectedCity,
      priorityPreset: updated.priorityPreset,
      weights: nextWeights,
      dietaryFilter: updated.dietaryFilter,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid preferences payload", issues: err.issues }, { status: 400 });
    }
    console.error("PATCH /api/session error:", err);
    return NextResponse.json({ error: "Failed to save session preferences" }, { status: 500 });
  }
}
