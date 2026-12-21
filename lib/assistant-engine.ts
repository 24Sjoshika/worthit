import { prisma } from "./db";
import { rankCatalogItems } from "./recommendation";
import type { AssistantStructuredPayload, CategoryKey, SortMode } from "./types";
import { formatDuration, formatINR, slugToLabel } from "./utils";

const CITY_MAP: Record<string, string> = {
  bengaluru: "bengaluru",
  bangalore: "bengaluru",
  blr: "bengaluru",
  mumbai: "mumbai",
  bombay: "mumbai",
  delhi: "delhi",
  "new delhi": "delhi",
  goa: "goa",
  jaipur: "jaipur",
};

const CATEGORY_KEYWORDS: Array<{ category: CategoryKey; words: string[] }> = [
  {
    category: "FOOD",
    words: ["biryani", "pizza", "burger", "dosa", "food", "meal", "dinner", "lunch", "breakfast", "thali", "salad", "dessert", "coffee", "ramen", "eat", "restaurant", "swiggy", "zomato", "butter chicken", "gulab jamun"],
  },
  {
    category: "RIDES",
    words: ["ride", "cab", "taxi", "auto", "scooter", "uber", "ola", "rapido", "airport drop", "sedan", "suv", "ev cab", "commute"],
  },
  {
    category: "STAYS",
    words: ["hotel", "stay", "resort", "room", "suite", "villa", "accommodation", "booking", "check-in", "weekend stay", "night"],
  },
  {
    category: "TRAVEL",
    words: ["flight", "train", "bus", "vande bharat", "coach", "fly", "travel", "trip", "route", "ticket", "sleeper"],
  },
  {
    category: "GROCERIES",
    words: ["grocery", "groceries", "vegetable", "fruit", "milk", "eggs", "bread", "rice", "dal", "blinkit", "zepto", "instamart", "pantry"],
  },
  {
    category: "SHOPPING",
    words: ["headphone", "shoe", "sneaker", "laptop", "watch", "smartwatch", "backpack", "coffee maker", "buy", "shopping", "product", "electronics"],
  },
];

export async function runAssistantQuery(params: {
  query: string;
  defaultCity: string;
  sessionId: string;
  overridePreferences?: Partial<AssistantStructuredPayload["extractedPreferences"]>;
}): Promise<{ text: string; payload: AssistantStructuredPayload }> {
  const q = params.query.trim();
  const lower = q.toLowerCase();

  // 1. Detect category
  let detectedCategory: CategoryKey = "FOOD";
  let matchedAnyCategory = false;
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.words.some((w) => lower.includes(w))) {
      detectedCategory = entry.category;
      matchedAnyCategory = true;
      break;
    }
  }

  // 2. Detect intent
  let intent: AssistantStructuredPayload["intent"] = "search";
  if (lower.includes("compare") || lower.includes("vs") || lower.includes("cheaper") || lower.includes("difference")) {
    intent = "compare";
  } else if (lower.includes("plan") || lower.includes("itinerary") || (lower.includes("trip") && lower.includes("budget"))) {
    intent = "plan";
  } else if (lower.includes("saving") || lower.includes("how much saved")) {
    intent = "savings";
  }

  // 3. Extract structured preferences
  const budgetMatch =
    lower.match(/(?:under|below|max|within|budget|less than|around)\s*₹?\s*([\d,]+)\s*(k)?/i) ||
    lower.match(/₹\s*([\d,]+)\s*(k)?/i);
  let budget = budgetMatch
    ? Number(budgetMatch[1].replace(/,/g, "")) * (budgetMatch[2] ? 1000 : 1)
    : null;
  if (params.overridePreferences?.budget !== undefined) {
    budget = params.overridePreferences.budget ?? null;
  }

  let city = params.defaultCity;
  for (const [alias, slug] of Object.entries(CITY_MAP)) {
    if (lower.includes(alias)) {
      city = slug;
      break;
    }
  }
  if (params.overridePreferences?.city) {
    city = params.overridePreferences.city;
  }

  let dietary: string | null = null;
  if (lower.includes("vegan")) dietary = "VEGAN";
  else if (/\bveg\b/.test(lower) || lower.includes("vegetarian")) dietary = "VEG";
  if (params.overridePreferences?.dietary !== undefined) {
    dietary = params.overridePreferences.dietary ?? null;
  }

  let sortMode: SortMode = "best";
  if (lower.includes("cheapest") || lower.includes("lowest price") || lower.includes("budget")) {
    sortMode = "cheapest";
  } else if (lower.includes("fastest") || lower.includes("quick") || lower.includes("soonest")) {
    sortMode = "fastest";
  } else if (lower.includes("best rated") || lower.includes("highest rated") || lower.includes("top rated")) {
    sortMode = "highest_rated";
  }
  if (params.overridePreferences?.sortMode) {
    sortMode = params.overridePreferences.sortMode;
  }

  const travelersMatch = lower.match(/(\d+)\s*(?:people|persons|guests|travelers|friends)/);
  const travelers = params.overridePreferences?.travelers ?? (travelersMatch ? Number(travelersMatch[1]) : null);

  const nightsMatch = lower.match(/(\d+)\s*nights?/);
  const nights = params.overridePreferences?.nights ?? (nightsMatch ? Number(nightsMatch[1]) : null);

  const stopWords = new Set(["find", "me", "the", "best", "under", "for", "with", "compare", "show", "get", "a", "an", "in", "to", "from", "and", "or", "cheap", "cheapest", "fastest", "top", "rated", "near", "is", "what", "should", "i", "order", "book", "buy", "rs", "inr"]);
  const keywords = q
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w) && !CITY_MAP[w]);

  // 4. Query grounded PostgreSQL records
  if (intent === "savings") {
    const records = await prisma.savingsRecord.findMany({
      where: { sessionId: params.sessionId },
      orderBy: { recordedAt: "desc" },
      take: 10,
    });
    const totalSaved = records.reduce((s, r) => s + r.savedAmount, 0);
    return {
      text:
        records.length === 0
          ? "You have no recorded savings yet. Compare options in Food, Rides, Stays, Travel, Groceries, or Shopping and click 'Record choice' to track real savings."
          : `Across ${records.length} recorded ${records.length === 1 ? "comparison" : "comparisons"}, you saved ${formatINR(totalSaved)} compared to the highest listed provider quotes.`,
      payload: {
        intent,
        extractedPreferences: { budget, city, dietary, travelers, nights, sortMode, keywords },
        recommendations: [],
        comparisonRows: [],
        budgetSummary: {
          totalRecommended: 0,
          highestAlternative: 0,
          potentialSavings: totalSaved,
        },
        followUps: [
          "Compare biryani delivery prices under ₹400",
          "Find the fastest ride to the airport",
          "Plan a weekend trip to Goa under ₹25,000",
        ],
      },
    };
  }

  const rawItems = await prisma.catalogItem.findMany({
    where: {
      isActive: true,
      ...(matchedAnyCategory ? { category: detectedCategory } : {}),
      ...(dietary === "VEG" && detectedCategory === "FOOD" ? { dietary: { in: ["VEG", "VEGAN"] } } : {}),
      ...(dietary === "VEGAN" && detectedCategory === "FOOD" ? { dietary: "VEGAN" } : {}),
    },
    include: { offers: { include: { provider: true } } },
  });

  // Score keyword relevance + city preference
  const scored = rawItems.map((item) => {
    const haystack = `${item.title} ${item.subtitle} ${item.description} ${item.tags.join(" ")}`.toLowerCase();
    let hits = 0;
    for (const kw of keywords) {
      if (haystack.includes(kw)) hits += 2;
    }
    if (item.citySlug === city) hits += 1.5;
    return { item, hits };
  });

  const maxHits = scored.reduce((m, s) => Math.max(m, s.hits), 0);
  const filteredPool =
    maxHits >= 2
      ? scored.filter((s) => s.hits >= 2).map((s) => s.item)
      : scored
          .sort((a, b) => b.hits - a.hits)
          .slice(0, 8)
          .map((s) => s.item);

  const savedRows = await prisma.savedItem.findMany({
    where: { sessionId: params.sessionId },
    select: { catalogItemId: true },
  });
  const savedSet = new Set(savedRows.map((r) => r.catalogItemId));

  let ranked = rankCatalogItems(filteredPool, {
    sortMode,
    savedItemIds: savedSet,
    maxPrice: budget ?? undefined,
  });

  if (budget && ranked.some((i) => (i.lowestOffer?.finalPrice ?? Infinity) <= budget)) {
    ranked = ranked.filter((i) => (i.lowestOffer?.finalPrice ?? Infinity) <= budget);
  }

  const topItems = ranked.slice(0, 4);

  const comparisonRows = topItems.map((item, idx) => {
    const offer = item.bestOffer;
    const t = offer?.etaMins ?? offer?.durationMins;
    return {
      itemId: item.id,
      title: item.title,
      provider: offer?.providerName ?? "—",
      finalPrice: offer?.finalPrice ?? 0,
      etaOrDuration: t ? formatDuration(t) : item.subtitle,
      rating: item.rating,
      status: offer?.priceStatus ?? "ESTIMATED",
      badge: idx === 0 ? "Best match" : offer?.isLowestPrice ? "Lowest" : undefined,
    };
  });

  const totalRecommended = topItems[0]?.bestOffer?.finalPrice ?? 0;
  const highestAlternative = topItems[0]?.highestOffer?.finalPrice ?? totalRecommended;
  const potentialSavings = Math.max(0, highestAlternative - totalRecommended);

  const text =
    topItems.length === 0
      ? `I couldn't find matching ${detectedCategory.toLowerCase()} listings for those exact filters in ${slugToLabel(city)}. Try widening your budget or clearing a dietary restriction.`
      : `Found ${topItems.length} grounded ${detectedCategory.toLowerCase()} ${topItems.length === 1 ? "option" : "options"}${budget ? ` under ${formatINR(budget)}` : ""} ranked by **${sortMode.replace("_", " ")}**. Top recommendation: **${topItems[0].title}** via ${topItems[0].bestOffer?.providerName ?? "provider"} at **${formatINR(totalRecommended)}** final payable${potentialSavings > 0 ? ` (saving ${formatINR(potentialSavings)} vs the highest listed provider for the same item)` : ""}.`;

  const followUps =
    detectedCategory === "FOOD"
      ? ["Show only vegetarian options", "Sort by fastest delivery", "Compare total cart across providers"]
      : detectedCategory === "RIDES"
      ? ["Show cheapest ride right now", "Prefer AC sedan or SUV", "Compare travel time vs fare"]
      : detectedCategory === "STAYS"
      ? ["Filter free cancellation stays", "Compare resorts under ₹6,000", "Open Smart Planner for full trip"]
      : detectedCategory === "TRAVEL"
      ? ["Compare trains vs flights", "Show fastest departure option", "Build a trip plan with stay & food"]
      : ["Sort by lowest final price", "Show highest-rated options", "Check verified quotes only"];

  return {
    text,
    payload: {
      intent,
      category: detectedCategory,
      extractedPreferences: {
        budget,
        city,
        dietary,
        travelers,
        nights,
        sortMode,
        keywords,
      },
      recommendations: topItems,
      comparisonRows,
      budgetSummary: {
        totalRecommended,
        highestAlternative,
        potentialSavings,
        targetBudget: budget,
        withinBudget: budget ? totalRecommended <= budget : true,
      },
      followUps,
    },
  };
}
