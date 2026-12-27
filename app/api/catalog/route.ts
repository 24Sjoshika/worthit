import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getOrCreateSession, normalizeWeights } from "@/lib/auth";
import { rankCatalogItems } from "@/lib/recommendation";
import { getFoodDataSourceStatus } from "@/lib/providers/food-adapter";
import { parseSortModes, combinePriorityWeights, type CategoryKey } from "@/lib/types";
import type { Category } from "@prisma/client";

const VALID_CATEGORIES = new Set<CategoryKey>([
  "FOOD",
  "RIDES",
  "STAYS",
  "TRAVEL",
  "GROCERIES",
  "SHOPPING",
]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const catParam = (searchParams.get("category") || "").toUpperCase() as CategoryKey;
    const cityParam = (searchParams.get("city") || "").toLowerCase().trim();
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const dietary = (searchParams.get("dietary") || "ALL").toUpperCase();
    const modeParam = (searchParams.get("mode") || "").toLowerCase();
    const sortParam = searchParams.get("sort") || "";
    const verifiedOnly = searchParams.get("verifiedOnly") === "true";
    const freeCancelOnly = searchParams.get("freeCancelOnly") === "true";
    const maxPriceRaw = searchParams.get("maxPrice");
    let maxPrice: number | undefined;
    if (maxPriceRaw !== null && maxPriceRaw.trim() !== "") {
      const parsed = Number(maxPriceRaw);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return NextResponse.json({ error: "maxPrice must be a positive number." }, { status: 400 });
      }
      maxPrice = parsed;
    }

    const priceW = searchParams.get("wPrice");
    const speedW = searchParams.get("wSpeed");
    const ratingW = searchParams.get("wRating");
    const convW = searchParams.get("wConv");

    let savedIds = new Set<string>();
    let defaultSortRaw = "best";
    let sessionWeights = undefined;

    try {
      const session = await getOrCreateSession(true);
      defaultSortRaw = session.priorityPreset || "best";
      sessionWeights = normalizeWeights(session.weights);
      const saved = await prisma.savedItem.findMany({
        where: { sessionId: session.id },
        select: { catalogItemId: true },
      });
      savedIds = new Set(saved.map((s) => s.catalogItemId));
    } catch {
      // Allow read-only catalog queries even before cookie writes
    }

    const whereClause: Record<string, unknown> = { isActive: true };
    if (VALID_CATEGORIES.has(catParam)) {
      whereClause.category = catParam as Category;
    }
    if (cityParam && cityParam !== "all") {
      whereClause.citySlug = cityParam;
    }
    if (dietary === "VEG") {
      whereClause.dietary = { in: ["VEG", "VEGAN"] };
    } else if (dietary === "VEGAN") {
      whereClause.dietary = "VEGAN";
    } else if (dietary === "NON_VEG") {
      whereClause.dietary = "NON_VEG";
    }

    let rawItems = await prisma.catalogItem.findMany({
      where: whereClause,
      include: {
        offers: {
          include: { provider: true },
        },
      },
    });

    // If a city filter returns 0 items for this category, fall back gracefully with a flag
    let cityFallback = false;
    if (rawItems.length === 0 && cityParam && cityParam !== "all") {
      cityFallback = true;
      delete whereClause.citySlug;
      rawItems = await prisma.catalogItem.findMany({
        where: whereClause,
        include: { offers: { include: { provider: true } } },
      });
    }

    // Text search across title, subtitle, description, tags, provider names
    if (q) {
      rawItems = rawItems.filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.description} ${item.tags.join(" ")} ${item.offers.map((o) => o.provider.name).join(" ")}`.toLowerCase();
        return q.split(/\s+/).every((tok) => hay.includes(tok));
      });
    }

    // Mode filter for Travel (FLIGHT / TRAIN / BUS)
    if (modeParam && ["flight", "train", "bus"].includes(modeParam)) {
      rawItems = rawItems.filter((item) => {
        const attrs = (item.attributes || {}) as Record<string, unknown>;
        return String(attrs.mode || "").toLowerCase() === modeParam;
      });
    }

    if (verifiedOnly) {
      rawItems = rawItems
        .map((item) => ({
          ...item,
          offers: item.offers.filter((o) => o.priceStatus === "VERIFIED"),
        }))
        .filter((item) => item.offers.length > 0);
    }

    if (freeCancelOnly) {
      rawItems = rawItems.filter((item) => {
        const attrs = JSON.stringify(item.attributes || {}).toLowerCase();
        const conds = item.offers.map((o) => o.serviceConditions.toLowerCase()).join(" ");
        return attrs.includes("free cancel") || conds.includes("free cancel") || conds.includes("refundable");
      });
    }

    const activeSortModes = parseSortModes(sortParam || defaultSortRaw);
    const customWeights =
      priceW || speedW || ratingW || convW
        ? {
            price: Number(priceW ?? 38),
            speed: Number(speedW ?? 20),
            rating: Number(ratingW ?? 27),
            convenience: Number(convW ?? 15),
          }
        : activeSortModes.includes("custom")
        ? sessionWeights
        : combinePriorityWeights(activeSortModes);

    const ranked = rankCatalogItems(rawItems, {
      sortModes: activeSortModes,
      customWeights,
      savedItemIds: savedIds,
      maxPrice: maxPrice && Number.isFinite(maxPrice) ? maxPrice : undefined,
    });

    return NextResponse.json({
      items: ranked,
      total: ranked.length,
      sortMode: activeSortModes.join(","),
      sortModes: activeSortModes,
      weights: combinePriorityWeights(activeSortModes, customWeights),
      cityFallback,
      ...(catParam === "FOOD" ? { dataSource: getFoodDataSourceStatus() } : {}),
    });
  } catch (err) {
    console.error("GET /api/catalog error:", err);
    return NextResponse.json(
      { error: "Unable to load catalog from PostgreSQL database." },
      { status: 500 }
    );
  }
}
