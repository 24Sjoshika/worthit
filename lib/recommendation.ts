import type { CatalogItem, Offer, Provider } from "@prisma/client";
import {
  PRIORITY_PRESETS,
  type CatalogItemView,
  type CategoryKey,
  type OfferView,
  type PriorityWeights,
  type SortMode,
} from "./types";
import { formatDuration, formatINR } from "./utils";

export type RawCatalogItem = CatalogItem & {
  offers: Array<Offer & { provider: Provider }>;
};

export function resolveWeights(sortMode: SortMode, customWeights?: Partial<PriorityWeights>): PriorityWeights {
  if (sortMode !== "custom") {
    return PRIORITY_PRESETS[sortMode];
  }
  const price = Math.max(0, customWeights?.price ?? 38);
  const speed = Math.max(0, customWeights?.speed ?? 20);
  const rating = Math.max(0, customWeights?.rating ?? 27);
  const convenience = Math.max(0, customWeights?.convenience ?? 15);
  const total = price + speed + rating + convenience;
  if (total <= 0) return PRIORITY_PRESETS.best;
  return {
    price: price / total * 100,
    speed: speed / total * 100,
    rating: rating / total * 100,
    convenience: convenience / total * 100,
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

function hasFlexibleCancellation(conditions: string): boolean {
  const c = conditions.toLowerCase();
  return c.includes("free cancel") || c.includes("refundable") || c.includes("flexible");
}

/**
 * Multi-objective recommendation scoring engine.
 * Ranks both offers within a listing and listings across a category strictly
 * using the active priority weights (price, speed, rating, convenience/trust).
 */
export function rankCatalogItems(
  items: RawCatalogItem[],
  options: {
    sortMode?: SortMode;
    customWeights?: Partial<PriorityWeights>;
    savedItemIds?: Set<string>;
    maxPrice?: number;
  } = {}
): CatalogItemView[] {
  if (items.length === 0) return [];

  const sortMode: SortMode = options.sortMode ?? "best";
  const weights = resolveWeights(sortMode, options.customWeights);
  const wSum = weights.price + weights.speed + weights.rating + weights.convenience || 100;
  const wp = weights.price / wSum;
  const ws = weights.speed / wSum;
  const wr = weights.rating / wSum;
  const wc = weights.convenience / wSum;

  // Global ranges for consistent cross-item normalization
  const allPrices = items.flatMap((i) => i.offers.map((o) => o.finalPrice)).filter((p) => p > 0);
  const minGlobalPrice = allPrices.length ? Math.min(...allPrices) : 0;
  const maxGlobalPrice = allPrices.length ? Math.max(...allPrices) : 1;
  const priceSpan = Math.max(1, maxGlobalPrice - minGlobalPrice);

  const allTimes = items
    .flatMap((i) => i.offers.map((o) => o.etaMins ?? o.durationMins ?? null))
    .filter((t): t is number => t !== null && t > 0);
  const minGlobalTime = allTimes.length ? Math.min(...allTimes) : 10;
  const maxGlobalTime = allTimes.length ? Math.max(...allTimes) : 60;
  const timeSpan = Math.max(1, maxGlobalTime - minGlobalTime);

  const minRating = Math.min(...items.map((i) => i.rating));
  const maxRating = Math.max(...items.map((i) => i.rating));
  const ratingSpan = Math.max(0.2, maxRating - minRating);

  const views: CatalogItemView[] = items.map((item) => {
    const lowestPriceInItem = item.offers.length ? Math.min(...item.offers.map((o) => o.finalPrice)) : 0;
    const highestPriceInItem = item.offers.length ? Math.max(...item.offers.map((o) => o.finalPrice)) : 0;

    const scoredOffers: OfferView[] = item.offers.map((offer) => {
      const priceNorm = clamp01(1 - (offer.finalPrice - minGlobalPrice) / priceSpan);
      const tVal = offer.etaMins ?? offer.durationMins ?? maxGlobalTime;
      const speedNorm = clamp01(1 - (tVal - minGlobalTime) / timeSpan);
      const ratingNorm = clamp01((item.rating - minRating) / ratingSpan);
      const verifiedBonus = offer.priceStatus === "VERIFIED" ? 0.14 : 0;
      const cancelBonus = hasFlexibleCancellation(offer.serviceConditions) ? 0.14 : 0;
      const trustNorm = clamp01((offer.provider.trustScore / 5) * 0.72 + verifiedBonus + cancelBonus);

      let score = (priceNorm * wp + speedNorm * ws + ratingNorm * wr + trustNorm * wc) * 100;

      // Penalize offers above an explicit budget ceiling without hiding them
      if (options.maxPrice && offer.finalPrice > options.maxPrice) {
        score = Math.max(0, score - 22);
      }

      return {
        id: offer.id,
        providerId: offer.providerId,
        providerSlug: offer.provider.slug,
        providerName: offer.provider.name,
        trustScore: offer.provider.trustScore,
        basePrice: offer.basePrice,
        fees: offer.fees,
        taxes: offer.taxes,
        discount: offer.discount,
        finalPrice: offer.finalPrice,
        currency: offer.currency,
        etaMins: offer.etaMins,
        durationMins: offer.durationMins,
        availability: offer.availability,
        priceStatus: offer.priceStatus,
        serviceConditions: offer.serviceConditions,
        freshnessLabel: offer.freshnessLabel,
        lastVerifiedAt: offer.lastVerifiedAt.toISOString(),
        deepLink: offer.deepLink,
        score: Math.round(score * 10) / 10,
        scoreBreakdown: {
          price: Math.round(priceNorm * 100),
          speed: Math.round(speedNorm * 100),
          rating: Math.round(ratingNorm * 100),
          convenience: Math.round(trustNorm * 100),
        },
        isLowestPrice: offer.finalPrice === lowestPriceInItem,
        isBestMatch: false,
      };
    });

    // Sort offers within the listing by active sort mode
    scoredOffers.sort((a, b) => {
      if (sortMode === "cheapest") return a.finalPrice - b.finalPrice;
      if (sortMode === "fastest") {
        const ta = a.etaMins ?? a.durationMins ?? 99999;
        const tb = b.etaMins ?? b.durationMins ?? 99999;
        return ta - tb || a.finalPrice - b.finalPrice;
      }
      if (sortMode === "highest_rated") return (b.trustScore - a.trustScore) || (a.finalPrice - b.finalPrice);
      return (b.score ?? 0) - (a.score ?? 0);
    });

    if (scoredOffers[0]) {
      scoredOffers[0].isBestMatch = true;
    }

    const lowestOffer = scoredOffers.reduce<OfferView | null>(
      (acc, o) => (!acc || o.finalPrice < acc.finalPrice ? o : acc),
      null
    );
    const highestOffer = scoredOffers.reduce<OfferView | null>(
      (acc, o) => (!acc || o.finalPrice > acc.finalPrice ? o : acc),
      null
    );
    const bestOffer = scoredOffers[0] ?? null;

    // Build honest, factual match rationale
    let matchReason = "Balanced across price, speed, and rating";
    if (sortMode === "cheapest" && lowestOffer) {
      matchReason = `Lowest final payable price via ${lowestOffer.providerName}`;
    } else if (sortMode === "fastest" && bestOffer) {
      const timeVal = bestOffer.etaMins ?? bestOffer.durationMins;
      matchReason = timeVal
        ? `Quickest option (${formatDuration(timeVal)}) via ${bestOffer.providerName}`
        : `Fastest available via ${bestOffer.providerName}`;
    } else if (sortMode === "highest_rated") {
      matchReason = `Rated ${item.rating.toFixed(1)} across ${item.reviewCount.toLocaleString("en-IN")} reviews`;
    } else if (bestOffer && lowestOffer && bestOffer.id !== lowestOffer.id) {
      matchReason = `Stronger overall balance via ${bestOffer.providerName} than cheapest option`;
    } else if (bestOffer && highestOffer && highestOffer.finalPrice > bestOffer.finalPrice) {
      matchReason = `Saves ${formatINR(highestOffer.finalPrice - bestOffer.finalPrice)} vs highest listed provider`;
    }

    return {
      id: item.id,
      slug: item.slug,
      category: item.category as CategoryKey,
      citySlug: item.citySlug,
      title: item.title,
      subtitle: item.subtitle,
      description: item.description,
      imageUrl: item.imageUrl,
      imageAlt: item.imageAlt,
      isRepresentativeImage: item.isRepresentativeImage,
      rating: item.rating,
      reviewCount: item.reviewCount,
      dietary: item.dietary,
      tags: item.tags,
      attributes: (item.attributes ?? {}) as Record<string, unknown>,
      offers: scoredOffers,
      bestOffer,
      lowestOffer,
      highestOffer,
      maxSpread: Math.max(0, highestPriceInItem - lowestPriceInItem),
      rankingScore: bestOffer?.score ?? 0,
      isBestMatch: false,
      matchReason,
      isSaved: options.savedItemIds?.has(item.id) ?? false,
    };
  });

  // Sort listings according to active mode
  views.sort((a, b) => {
    if (sortMode === "cheapest") {
      return (a.lowestOffer?.finalPrice ?? Infinity) - (b.lowestOffer?.finalPrice ?? Infinity);
    }
    if (sortMode === "fastest") {
      const ta = a.bestOffer?.etaMins ?? a.bestOffer?.durationMins ?? 99999;
      const tb = b.bestOffer?.etaMins ?? b.bestOffer?.durationMins ?? 99999;
      return ta - tb || (a.bestOffer?.finalPrice ?? 0) - (b.bestOffer?.finalPrice ?? 0);
    }
    if (sortMode === "highest_rated") {
      return b.rating - a.rating || b.reviewCount - a.reviewCount;
    }
    return b.rankingScore - a.rankingScore;
  });

  if (views[0]) {
    views[0].isBestMatch = true;
  }

  return views;
}
