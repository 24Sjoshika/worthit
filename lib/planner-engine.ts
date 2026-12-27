import { prisma } from "./db";
import type { ItineraryDay, PlanSlot, SmartPlanView } from "./types";
import { formatDuration, formatINR, slugToLabel } from "./utils";

export interface PlannerInput {
  sessionId: string;
  userId?: string | null;
  naturalQuery?: string;
  originCity?: string;
  destinationCity?: string;
  totalBudget?: number;
  travelers?: number;
  startDate?: string;
  endDate?: string;
  categories?: Array<"TRAVEL" | "STAYS" | "FOOD" | "RIDES">;
  preferenceTier?: "saver" | "balanced" | "comfort";
  dietary?: "ALL" | "VEG" | "VEGAN";
  mustHaves?: string[];
  flexible?: string[];
  lockedSlots?: Record<string, { itemId: string; offerId: string }>;
  existingPlanId?: string;
}

const CITY_ALIASES: Record<string, string> = {
  goa: "goa",
  panaji: "goa",
  jaipur: "jaipur",
  bengaluru: "bengaluru",
  bangalore: "bengaluru",
  blr: "bengaluru",
  mumbai: "mumbai",
  bombay: "mumbai",
  bom: "mumbai",
  delhi: "delhi",
  "new delhi": "delhi",
  del: "delhi",
};

export function parsePlannerNaturalQuery(text: string): Partial<PlannerInput> {
  const lower = text.toLowerCase();
  const parsed: Partial<PlannerInput> = {};

  // Budget extraction (e.g., "under ₹24,000", "₹18,000", "budget 25000", "18k")
  // Prioritizes explicit currency/budget keywords and avoids matching traveler/day counts like "for 2 people".
  const budgetMatch =
    lower.match(/(?:₹|rs\.?|inr)\s*([\d,]+)\s*(k)?/i) ||
    lower.match(/(?:budget|under|within|around|max|below)\s*(?:of\s*)?(?:₹|rs\.?|inr)?\s*([\d,]+)\s*(k)?(?!\s*(?:people|persons|travelers|travellers|guests|friends|adults|nights?|days?))/i) ||
    lower.match(/([\d,]+)\s*(k)\b/i) ||
    lower.match(/\bfor\s+(?:₹|rs\.?|inr)?\s*([\d,]{3,})\s*(k)?(?!\s*(?:people|persons|travelers|travellers|guests|friends|adults|nights?|days?))/i);
  if (budgetMatch) {
    const raw = Number(budgetMatch[1].replace(/,/g, ""));
    if (Number.isFinite(raw) && raw > 0) {
      const val = budgetMatch[2] ? raw * 1000 : raw;
      if (val >= 500) {
        parsed.totalBudget = val;
      }
    }
  }

  // Travelers
  const pplMatch = lower.match(/(\d+)\s*(?:people|persons|travelers|travellers|guests|friends|adults)/);
  if (pplMatch) {
    parsed.travelers = Math.max(1, Math.min(8, Number(pplMatch[1])));
  } else if (lower.includes("couple") || lower.includes("for 2") || lower.includes("for two")) {
    parsed.travelers = 2;
  } else if (lower.includes("solo")) {
    parsed.travelers = 1;
  }

  // Nights / days
  const nightMatch = lower.match(/(\d+)\s*nights?/);
  const dayMatch = lower.match(/(\d+)\s*days?/);
  if (nightMatch) {
    const nights = Math.max(1, Math.min(10, Number(nightMatch[1])));
    const start = new Date();
    start.setDate(start.getDate() + 14);
    const end = new Date(start);
    end.setDate(start.getDate() + nights);
    parsed.startDate = start.toISOString().slice(0, 10);
    parsed.endDate = end.toISOString().slice(0, 10);
  } else if (dayMatch) {
    const nights = Math.max(1, Math.min(10, Number(dayMatch[1]) - 1));
    const start = new Date();
    start.setDate(start.getDate() + 14);
    const end = new Date(start);
    end.setDate(start.getDate() + nights);
    parsed.startDate = start.toISOString().slice(0, 10);
    parsed.endDate = end.toISOString().slice(0, 10);
  }

  // Origin / Destination ("from Bengaluru to Goa")
  const fromTo = lower.match(/from\s+([a-z\s]+?)\s+to\s+([a-z\s]+?)(?:\s+for|\s+under|\s+with|\s+budget|[.,]|$)/);
  if (fromTo) {
    const o = CITY_ALIASES[fromTo[1].trim()];
    const d = CITY_ALIASES[fromTo[2].trim()];
    if (o) parsed.originCity = o;
    if (d) parsed.destinationCity = d;
  } else {
    for (const [alias, slug] of Object.entries(CITY_ALIASES)) {
      if (lower.includes(`to ${alias}`) || lower.includes(`trip to ${alias}`) || lower.includes(`${alias} weekend`) || lower.includes(`${alias} trip`)) {
        parsed.destinationCity = slug;
        break;
      }
    }
  }

  // Dietary
  if (lower.includes("vegan")) parsed.dietary = "VEGAN";
  else if (lower.includes("vegetarian") || /\bveg\b/.test(lower)) parsed.dietary = "VEG";

  // Tier
  if (lower.includes("luxury") || lower.includes("comfort") || lower.includes("premium") || lower.includes("4 star") || lower.includes("resort")) {
    parsed.preferenceTier = "comfort";
  } else if (lower.includes("cheap") || lower.includes("budget") || lower.includes("saver") || lower.includes("backpack")) {
    parsed.preferenceTier = "saver";
  } else {
    parsed.preferenceTier = "balanced";
  }

  // Must-haves
  const mustHaves: string[] = [];
  if (lower.includes("free cancellation") || lower.includes("refundable")) mustHaves.push("Free cancellation");
  if (lower.includes("flight")) mustHaves.push("Flight preferred");
  if (lower.includes("train")) mustHaves.push("Train preferred");
  if (lower.includes("breakfast")) mustHaves.push("Breakfast included");
  if (lower.includes("pool")) mustHaves.push("Pool access");
  if (lower.includes("wifi")) mustHaves.push("High-speed Wi-Fi");
  if (mustHaves.length) parsed.mustHaves = mustHaves;

  return parsed;
}

function diffNights(startDate: string, endDate: string): number {
  const s = new Date(startDate).getTime();
  const e = new Date(endDate).getTime();
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 2;
  return Math.max(1, Math.min(14, Math.round((e - s) / (1000 * 60 * 60 * 24))));
}

function pickBestCandidate(
  candidates: Array<{
    itemId: string;
    offerId: string;
    title: string;
    subtitle: string;
    providerName: string;
    imageUrl: string;
    unitPrice: number;
    totalPrice: number;
    rating: number;
    durationMins: number | null;
    priceStatus: "VERIFIED" | "ESTIMATED";
    serviceConditions: string;
  }>,
  budgetCap: number,
  tier: "saver" | "balanced" | "comfort",
  preferredId?: { itemId: string; offerId: string }
) {
  if (candidates.length === 0) return null;

  if (preferredId) {
    const exact = candidates.find((c) => c.itemId === preferredId.itemId && c.offerId === preferredId.offerId)
      ?? candidates.find((c) => c.itemId === preferredId.itemId);
    if (exact) return exact;
  }

  const withinCap = candidates.filter((c) => c.totalPrice <= budgetCap);
  const pool = withinCap.length > 0 ? withinCap : candidates;

  const sorted = [...pool].sort((a, b) => {
    if (tier === "saver") {
      return a.totalPrice - b.totalPrice || b.rating - a.rating;
    }
    if (tier === "comfort") {
      return b.rating - a.rating || a.totalPrice - b.totalPrice;
    }
    // Balanced value-per-rupee score
    const maxP = Math.max(...pool.map((x) => x.totalPrice), 1);
    const scoreA = (1 - a.totalPrice / maxP) * 0.52 + (a.rating / 5) * 0.38 + (a.priceStatus === "VERIFIED" ? 0.1 : 0);
    const scoreB = (1 - b.totalPrice / maxP) * 0.52 + (b.rating / 5) * 0.38 + (b.priceStatus === "VERIFIED" ? 0.1 : 0);
    return scoreB - scoreA;
  });

  return sorted[0];
}

function buildAlternatives(
  candidates: Array<{
    itemId: string;
    offerId: string;
    title: string;
    providerName: string;
    imageUrl: string;
    unitPrice: number;
    totalPrice: number;
    rating: number;
  }>,
  chosenItemId: string,
  chosenTotal: number
) {
  // Deduplicate by itemId, picking cheapest offer per item
  const byItem = new Map<string, typeof candidates[number]>();
  for (const c of candidates) {
    const prev = byItem.get(c.itemId);
    if (!prev || c.totalPrice < prev.totalPrice) {
      byItem.set(c.itemId, c);
    }
  }
  return Array.from(byItem.values())
    .filter((c) => c.itemId !== chosenItemId)
    .sort((a, b) => Math.abs(a.totalPrice - chosenTotal) - Math.abs(b.totalPrice - chosenTotal))
    .slice(0, 3)
    .map((c) => {
      const delta = c.totalPrice - chosenTotal;
      return {
        ...c,
        delta,
        reason:
          delta < 0
            ? `Saves ${formatINR(Math.abs(delta))} (${c.rating.toFixed(1)} rating)`
            : delta > 0
            ? `Upgrade for +${formatINR(delta)} (${c.rating.toFixed(1)} rating)`
            : `Same total price (${c.rating.toFixed(1)} rating)`,
      };
    });
}

function formatDayLabel(startDate: string, offset: number): string {
  const d = new Date(startDate);
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export async function generateSmartPlan(rawInput: PlannerInput): Promise<SmartPlanView> {
  const nlParsed = rawInput.naturalQuery ? parsePlannerNaturalQuery(rawInput.naturalQuery) : {};

  const originCity = (rawInput.originCity || nlParsed.originCity || "bengaluru").toLowerCase();
  const destinationCity = (rawInput.destinationCity || nlParsed.destinationCity || "goa").toLowerCase();
  const travelers = Math.max(1, Math.min(8, rawInput.travelers ?? nlParsed.travelers ?? 2));
  const totalBudget = Math.max(3000, Math.min(500000, rawInput.totalBudget ?? nlParsed.totalBudget ?? 24000));

  const defaultStart = new Date();
  defaultStart.setDate(defaultStart.getDate() + 14);
  const defaultEnd = new Date(defaultStart);
  defaultEnd.setDate(defaultStart.getDate() + 2);

  const startDate = rawInput.startDate || nlParsed.startDate || defaultStart.toISOString().slice(0, 10);
  const endDate = rawInput.endDate || nlParsed.endDate || defaultEnd.toISOString().slice(0, 10);
  const nights = diffNights(startDate, endDate);
  const days = nights + 1;

  const preferenceTier = rawInput.preferenceTier || nlParsed.preferenceTier || "balanced";
  const dietary = rawInput.dietary || nlParsed.dietary || "ALL";
  const categories = rawInput.categories?.length
    ? rawInput.categories
    : (["TRAVEL", "STAYS", "FOOD", "RIDES"] as Array<"TRAVEL" | "STAYS" | "FOOD" | "RIDES">);
  const mustHaves = rawInput.mustHaves?.length ? rawInput.mustHaves : nlParsed.mustHaves || [];
  const flexible = rawInput.flexible || ["Meal venue", "Local cab tier", "Departure window"];
  const lockedSlots = rawInput.lockedSlots || {};

  // Pull real catalog entries from PostgreSQL
  const [travelRaw, staysRaw, foodRaw, ridesRaw] = await Promise.all([
    prisma.catalogItem.findMany({
      where: { category: "TRAVEL", isActive: true },
      include: { offers: { include: { provider: true } } },
    }),
    prisma.catalogItem.findMany({
      where: { category: "STAYS", isActive: true },
      include: { offers: { include: { provider: true } } },
    }),
    prisma.catalogItem.findMany({
      where: {
        category: "FOOD",
        isActive: true,
        ...(dietary === "VEG" ? { dietary: { in: ["VEG", "VEGAN"] } } : {}),
        ...(dietary === "VEGAN" ? { dietary: "VEGAN" } : {}),
      },
      include: { offers: { include: { provider: true } } },
    }),
    prisma.catalogItem.findMany({
      where: { category: "RIDES", isActive: true },
      include: { offers: { include: { provider: true } } },
    }),
  ]);

  // Filter destination-relevant stays (fall back to full set if city has fewer items)
  const destStays = staysRaw.filter((s) => s.citySlug === destinationCity);
  const stayPoolRaw = destStays.length >= 2 ? destStays : staysRaw;

  // Prefer matching travel routes (origin -> destination or destination)
  const matchingTravel = travelRaw.filter((t) => {
    const attrs = (t.attributes || {}) as Record<string, unknown>;
    const to = String(attrs.destination || t.citySlug).toLowerCase();
    const from = String(attrs.origin || "").toLowerCase();
    return (to === destinationCity && from === originCity) || to === destinationCity;
  });
  const travelPoolRaw = matchingTravel.length >= 2 ? matchingTravel : travelRaw;

  const destFood = foodRaw.filter((f) => f.citySlug === destinationCity);
  const foodPoolRaw = destFood.length >= 2 ? destFood : foodRaw;

  const destRides = ridesRaw.filter((r) => r.citySlug === destinationCity);
  const ridePoolRaw = destRides.length >= 2 ? destRides : ridesRaw;

  const roomsNeeded = Math.max(1, Math.ceil(travelers / 2));
  const mealsCount = days * travelers;
  const rideTrips = Math.max(2, days * 2);

  const expand = (
    rawList: typeof staysRaw,
    qty: number
  ) =>
    rawList.flatMap((item) =>
      item.offers.map((o) => ({
        itemId: item.id,
        offerId: o.id,
        title: item.title,
        subtitle: item.subtitle,
        providerName: o.provider.name,
        imageUrl: item.imageUrl,
        unitPrice: o.finalPrice,
        totalPrice: Math.round(o.finalPrice * qty),
        rating: item.rating,
        durationMins: o.durationMins ?? o.etaMins ?? null,
        priceStatus: o.priceStatus,
        serviceConditions: o.serviceConditions,
      }))
    );

  // Round-trip multiplier (2x single leg for travel)
  const travelCandidates = expand(travelPoolRaw, travelers * 2);
  const stayCandidates = expand(stayPoolRaw, nights * roomsNeeded);
  const foodCandidates = expand(foodPoolRaw, mealsCount);
  const rideCandidates = expand(ridePoolRaw, rideTrips);

  // Target budget shares before locked deductions
  const computeAllocationsForTier = (tier: "saver" | "balanced" | "comfort"): PlanSlot[] => {
    const shares =
      tier === "saver"
        ? { TRAVEL: 0.36, STAYS: 0.38, FOOD: 0.18, RIDES: 0.08 }
        : tier === "comfort"
        ? { TRAVEL: 0.34, STAYS: 0.44, FOOD: 0.15, RIDES: 0.07 }
        : { TRAVEL: 0.35, STAYS: 0.41, FOOD: 0.16, RIDES: 0.08 };

    const slots: PlanSlot[] = [];

    if (categories.includes("TRAVEL")) {
      const picked = pickBestCandidate(
        travelCandidates,
        totalBudget * shares.TRAVEL,
        tier,
        lockedSlots["slot-travel"]
      );
      if (picked) {
        slots.push({
          slotId: "slot-travel",
          category: "TRAVEL",
          label: `Round-trip travel (${travelers} ${travelers === 1 ? "traveler" : "travelers"})`,
          locked: Boolean(lockedSlots["slot-travel"]),
          quantity: travelers * 2,
          ...picked,
          alternatives: buildAlternatives(travelCandidates, picked.itemId, picked.totalPrice),
        });
      }
    }

    const usedSoFar1 = slots.reduce((s, x) => s + x.totalPrice, 0);
    const remaining1 = Math.max(0, totalBudget - usedSoFar1);

    if (categories.includes("STAYS")) {
      const picked = pickBestCandidate(
        stayCandidates,
        Math.min(totalBudget * shares.STAYS, remaining1 * 0.68),
        tier,
        lockedSlots["slot-stay"]
      );
      if (picked) {
        slots.push({
          slotId: "slot-stay",
          category: "STAYS",
          label: `Stay (${nights} ${nights === 1 ? "night" : "nights"}, ${roomsNeeded} ${roomsNeeded === 1 ? "room" : "rooms"})`,
          locked: Boolean(lockedSlots["slot-stay"]),
          quantity: nights * roomsNeeded,
          ...picked,
          alternatives: buildAlternatives(stayCandidates, picked.itemId, picked.totalPrice),
        });
      }
    }

    const usedSoFar2 = slots.reduce((s, x) => s + x.totalPrice, 0);
    const remaining2 = Math.max(0, totalBudget - usedSoFar2);

    if (categories.includes("FOOD")) {
      const picked = pickBestCandidate(
        foodCandidates,
        Math.min(totalBudget * shares.FOOD, remaining2 * 0.7),
        tier,
        lockedSlots["slot-food"]
      );
      if (picked) {
        slots.push({
          slotId: "slot-food",
          category: "FOOD",
          label: `Meals & dining (${mealsCount} orders)`,
          locked: Boolean(lockedSlots["slot-food"]),
          quantity: mealsCount,
          ...picked,
          alternatives: buildAlternatives(foodCandidates, picked.itemId, picked.totalPrice),
        });
      }
    }

    const usedSoFar3 = slots.reduce((s, x) => s + x.totalPrice, 0);
    const remaining3 = Math.max(0, totalBudget - usedSoFar3);

    if (categories.includes("RIDES")) {
      const picked = pickBestCandidate(
        rideCandidates,
        Math.max(remaining3, totalBudget * shares.RIDES),
        tier,
        lockedSlots["slot-rides"]
      );
      if (picked) {
        slots.push({
          slotId: "slot-rides",
          category: "RIDES",
          label: `Local transport (${rideTrips} city rides)`,
          locked: Boolean(lockedSlots["slot-rides"]),
          quantity: rideTrips,
          ...picked,
          alternatives: buildAlternatives(rideCandidates, picked.itemId, picked.totalPrice),
        });
      }
    }

    // If over budget, iteratively downgrade unlocked slots to cheaper options
    let safety = 0;
    while (slots.reduce((s, x) => s + x.totalPrice, 0) > totalBudget && safety < 6) {
      safety++;
      const over = slots.reduce((s, x) => s + x.totalPrice, 0) - totalBudget;
      const downgrade = slots
        .filter((s) => !s.locked)
        .flatMap((s) =>
          s.alternatives
            .filter((alt) => alt.delta < 0)
            .map((alt) => ({ slot: s, alt }))
        )
        .sort((a, b) => Math.abs(a.alt.delta + over) - Math.abs(b.alt.delta + over))[0];
      if (!downgrade) break;

      const idx = slots.findIndex((s) => s.slotId === downgrade.slot.slotId);
      if (idx >= 0) {
        const current = slots[idx];
        const pool =
          current.category === "TRAVEL"
            ? travelCandidates
            : current.category === "STAYS"
            ? stayCandidates
            : current.category === "FOOD"
            ? foodCandidates
            : rideCandidates;
        const fullMatch = pool.find((c) => c.itemId === downgrade.alt.itemId && c.offerId === downgrade.alt.offerId);
        if (fullMatch) {
          slots[idx] = {
            ...current,
            ...fullMatch,
            alternatives: buildAlternatives(pool, fullMatch.itemId, fullMatch.totalPrice),
          };
        }
      }
    }

    return slots;
  };

  const allocations = computeAllocationsForTier(preferenceTier);
  const totalCost = Math.round(allocations.reduce((s, x) => s + x.totalPrice, 0));
  const remainingBudget = Math.round(totalBudget - totalCost);

  // Build day-by-day itinerary
  const travelSlot = allocations.find((s) => s.category === "TRAVEL");
  const staySlot = allocations.find((s) => s.category === "STAYS");
  const foodSlot = allocations.find((s) => s.category === "FOOD");
  const rideSlot = allocations.find((s) => s.category === "RIDES");

  const itinerary: ItineraryDay[] = Array.from({ length: days }, (_, idx) => {
    const dayItems: ItineraryDay["items"] = [];
    if (idx === 0) {
      if (travelSlot) {
        dayItems.push({
          time: "07:30",
          category: "TRAVEL",
          title: `Depart ${slugToLabel(originCity)} → ${slugToLabel(destinationCity)}`,
          detail: `${travelSlot.title} via ${travelSlot.providerName}${travelSlot.durationMins ? ` (${formatDuration(travelSlot.durationMins)})` : ""}`,
          cost: Math.round(travelSlot.totalPrice / 2),
          slotId: travelSlot.slotId,
        });
      }
      if (rideSlot) {
        dayItems.push({
          time: "11:15",
          category: "RIDES",
          title: "Station/airport transfer to stay",
          detail: `${rideSlot.title} via ${rideSlot.providerName}`,
          cost: Math.round(rideSlot.totalPrice / rideTrips),
          slotId: rideSlot.slotId,
        });
      }
      if (staySlot) {
        dayItems.push({
          time: "13:00",
          category: "STAYS",
          title: `Check in at ${staySlot.title}`,
          detail: `${staySlot.serviceConditions} · booked via ${staySlot.providerName}`,
          cost: Math.round(staySlot.totalPrice / nights),
          slotId: staySlot.slotId,
        });
      }
      if (foodSlot) {
        dayItems.push({
          time: "20:00",
          category: "FOOD",
          title: `Dinner: ${foodSlot.title}`,
          detail: `${travelers} ${travelers === 1 ? "serving" : "servings"} via ${foodSlot.providerName}`,
          cost: Math.round(foodSlot.totalPrice / days),
          slotId: foodSlot.slotId,
        });
      }
    } else if (idx === days - 1) {
      if (foodSlot) {
        dayItems.push({
          time: "09:00",
          category: "FOOD",
          title: `Final day meal: ${foodSlot.title}`,
          detail: `Morning order via ${foodSlot.providerName}`,
          cost: Math.round(foodSlot.totalPrice / days),
          slotId: foodSlot.slotId,
        });
      }
      if (rideSlot) {
        dayItems.push({
          time: "13:30",
          category: "RIDES",
          title: "Transfer to departure hub",
          detail: `${rideSlot.title} via ${rideSlot.providerName}`,
          cost: Math.round(rideSlot.totalPrice / rideTrips),
          slotId: rideSlot.slotId,
        });
      }
      if (travelSlot) {
        dayItems.push({
          time: "16:30",
          category: "TRAVEL",
          title: `Return ${slugToLabel(destinationCity)} → ${slugToLabel(originCity)}`,
          detail: `${travelSlot.title} via ${travelSlot.providerName}`,
          cost: Math.round(travelSlot.totalPrice / 2),
          slotId: travelSlot.slotId,
        });
      }
    } else {
      if (staySlot) {
        dayItems.push({
          time: "08:00",
          category: "STAYS",
          title: `Night ${idx + 1} at ${staySlot.title}`,
          detail: `${roomsNeeded} ${roomsNeeded === 1 ? "room" : "rooms"} via ${staySlot.providerName}`,
          cost: Math.round(staySlot.totalPrice / nights),
          slotId: staySlot.slotId,
        });
      }
      if (rideSlot) {
        dayItems.push({
          time: "10:30",
          category: "RIDES",
          title: "Local sightseeing transfers",
          detail: `2 scheduled rides using ${rideSlot.title}`,
          cost: Math.round((rideSlot.totalPrice / rideTrips) * 2),
          slotId: rideSlot.slotId,
        });
      }
      if (foodSlot) {
        dayItems.push({
          time: "13:15",
          category: "FOOD",
          title: `Local dining: ${foodSlot.title}`,
          detail: `Estimated daily food allocation via ${foodSlot.providerName}`,
          cost: Math.round(foodSlot.totalPrice / days),
          slotId: foodSlot.slotId,
        });
      }
    }

    return {
      day: idx + 1,
      title:
        idx === 0
          ? `Arrival & check-in`
          : idx === days - 1
          ? `Departure & return`
          : `Explore ${slugToLabel(destinationCity)}`,
      dateLabel: formatDayLabel(startDate, idx),
      items: dayItems,
    };
  });

  // Compute alternative full plans
  const tiers: Array<"saver" | "balanced" | "comfort"> = ["saver", "balanced", "comfort"];
  const alternatives = tiers.map((t) => {
    const slots = t === preferenceTier ? allocations : computeAllocationsForTier(t);
    const cost = Math.round(slots.reduce((s, x) => s + x.totalPrice, 0));
    return {
      id: `alt-${t}`,
      tier: t,
      label: t === "saver" ? "Value Saver" : t === "comfort" ? "Comfort Priority" : "Best Balanced",
      totalCost: cost,
      remainingBudget: Math.round(totalBudget - cost),
      summary:
        t === "saver"
          ? "Prioritizes lowest final payable fares across travel and stays."
          : t === "comfort"
          ? "Favors higher guest ratings and flexible cancellation policies."
          : "Optimizes total value-per-rupee while maintaining strong ratings.",
      highlights: slots.map((s) => `${s.category}: ${s.title}`),
    };
  });

  // Honest trade-off explanations
  const tradeOffs: SmartPlanView["tradeOffs"] = [];
  if (remainingBudget >= 0) {
    tradeOffs.push({
      title: "Within target budget",
      detail: `Plan keeps ${formatINR(remainingBudget)} unallocated as a buffer for activities or price movement.`,
      impact: `${Math.round((remainingBudget / totalBudget) * 100)}% headroom`,
      sentiment: "positive",
    });
  } else {
    tradeOffs.push({
      title: "Exceeds target budget",
      detail: `Even with lower-priced available selections, current constraints exceed budget by ${formatINR(Math.abs(remainingBudget))}.`,
      impact: `Increase budget by ${formatINR(Math.abs(remainingBudget))}`,
      sentiment: "caution",
    });
  }

  if (staySlot && staySlot.serviceConditions.toLowerCase().includes("free cancel")) {
    tradeOffs.push({
      title: "Flexible stay cancellation",
      detail: `${staySlot.title} includes flexible cancellation terms via ${staySlot.providerName}.`,
      impact: "Lower booking risk",
      sentiment: "positive",
    });
  } else if (staySlot) {
    tradeOffs.push({
      title: "Strict stay policy selected",
      detail: `Selected rate is lower cost but carries tighter cancellation terms (${staySlot.serviceConditions}).`,
      impact: "Verify dates before booking",
      sentiment: "neutral",
    });
  }

  if (travelSlot?.durationMins && travelSlot.durationMins > 300) {
    tradeOffs.push({
      title: "Longer transit duration",
      detail: `${travelSlot.title} takes ${formatDuration(travelSlot.durationMins)} per leg, freeing budget for stay and dining.`,
      impact: "Time vs cost trade-off",
      sentiment: "neutral",
    });
  }

  const verifiedCount = allocations.filter((s) => s.priceStatus === "VERIFIED").length;
  const verifiedShare = allocations.length ? Math.round((verifiedCount / allocations.length) * 100) : 0;

  const title = `${slugToLabel(originCity)} → ${slugToLabel(destinationCity)} (${nights}N · ${travelers} ${travelers === 1 ? "guest" : "guests"})`;

  const planData = {
    sessionId: rawInput.sessionId,
    userId: rawInput.userId ?? null,
    title,
    originCity,
    destinationCity,
    totalBudget,
    totalCost,
    remainingBudget,
    travelers,
    startDate,
    endDate,
    nights,
    categories,
    naturalQuery: rawInput.naturalQuery || null,
    constraints: {
      mustHaves,
      flexible,
      preferenceTier,
      dietary,
    },
    allocations: allocations as unknown as object,
    itinerary: itinerary as unknown as object,
    tradeOffs: tradeOffs as unknown as object,
    confidence: {
      overallScore: Math.min(96, Math.round(70 + verifiedShare * 0.24)),
      verifiedShare,
      assumptions: [
        `Round-trip fares calculated as 2 × one-way listed fare for ${travelers} ${travelers === 1 ? "traveler" : "travelers"}.`,
        `Hotel room count assumes ${roomsNeeded} ${roomsNeeded === 1 ? "room" : "rooms"} for ${nights} ${nights === 1 ? "night" : "nights"} (double occupancy).`,
        `Local transport estimate covers ${rideTrips} short intra-city trips.`,
        "All listings reflect simulated provider data and representative licensed photography.",
      ],
      freshnessNote: `${verifiedCount} of ${allocations.length} selected provider quotes are marked Verified; remaining quotes are Estimated.`,
    } as unknown as object,
    alternatives: alternatives as unknown as object,
  };

  // Authorize existingPlanId against the active session to prevent cross-session overwrites (IDOR)
  const ownedPlan = rawInput.existingPlanId
    ? await prisma.smartPlan.findFirst({
        where: { id: rawInput.existingPlanId, sessionId: rawInput.sessionId },
        select: { id: true },
      })
    : null;

  const saved = ownedPlan
    ? await prisma.smartPlan.update({
        where: { id: ownedPlan.id },
        data: planData,
      })
    : await prisma.smartPlan.create({
        data: {
          ...planData,
          isSaved: false,
        },
      });

  return {
    id: saved.id,
    title: saved.title,
    originCity: saved.originCity,
    destinationCity: saved.destinationCity,
    totalBudget: saved.totalBudget,
    totalCost: saved.totalCost,
    remainingBudget: saved.remainingBudget,
    travelers: saved.travelers,
    startDate: saved.startDate,
    endDate: saved.endDate,
    nights: saved.nights,
    categories: saved.categories,
    naturalQuery: saved.naturalQuery,
    constraints: saved.constraints as SmartPlanView["constraints"],
    allocations: saved.allocations as unknown as PlanSlot[],
    itinerary: saved.itinerary as unknown as ItineraryDay[],
    tradeOffs: saved.tradeOffs as unknown as SmartPlanView["tradeOffs"],
    confidence: saved.confidence as unknown as SmartPlanView["confidence"],
    alternatives: saved.alternatives as unknown as SmartPlanView["alternatives"],
    isSaved: saved.isSaved,
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  };
}
