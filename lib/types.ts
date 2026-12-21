export type CategoryKey = "FOOD" | "RIDES" | "STAYS" | "TRAVEL" | "GROCERIES" | "SHOPPING";

export type SortMode = "best" | "cheapest" | "fastest" | "highest_rated" | "custom";

export interface PriorityWeights {
  price: number;
  speed: number;
  rating: number;
  convenience: number;
}

export const PRIORITY_PRESETS: Record<Exclude<SortMode, "custom">, PriorityWeights> = {
  best: { price: 38, speed: 20, rating: 27, convenience: 15 },
  cheapest: { price: 80, speed: 5, rating: 10, convenience: 5 },
  fastest: { price: 15, speed: 70, rating: 10, convenience: 5 },
  highest_rated: { price: 15, speed: 10, rating: 65, convenience: 10 },
};

export interface OfferView {
  id: string;
  providerId: string;
  providerSlug: string;
  providerName: string;
  trustScore: number;
  basePrice: number;
  fees: number;
  taxes: number;
  discount: number;
  finalPrice: number;
  currency: string;
  etaMins: number | null;
  durationMins: number | null;
  availability: string;
  priceStatus: "VERIFIED" | "ESTIMATED";
  serviceConditions: string;
  freshnessLabel: string;
  lastVerifiedAt: string;
  deepLink: string | null;
  score?: number;
  scoreBreakdown?: {
    price: number;
    speed: number;
    rating: number;
    convenience: number;
  };
  isBestMatch?: boolean;
  isLowestPrice?: boolean;
}

export interface CatalogItemView {
  id: string;
  slug: string;
  category: CategoryKey;
  citySlug: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  isRepresentativeImage: boolean;
  rating: number;
  reviewCount: number;
  dietary: "VEG" | "NON_VEG" | "VEGAN" | "NONE";
  tags: string[];
  attributes: Record<string, unknown>;
  offers: OfferView[];
  bestOffer: OfferView | null;
  lowestOffer: OfferView | null;
  highestOffer: OfferView | null;
  maxSpread: number;
  rankingScore: number;
  isBestMatch: boolean;
  matchReason: string;
  isSaved?: boolean;
}

export interface PlanSlot {
  slotId: string;
  category: "TRAVEL" | "STAYS" | "FOOD" | "RIDES";
  label: string;
  locked: boolean;
  itemId: string;
  offerId: string;
  title: string;
  subtitle: string;
  providerName: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  rating: number;
  durationMins: number | null;
  priceStatus: "VERIFIED" | "ESTIMATED";
  serviceConditions: string;
  alternatives: Array<{
    itemId: string;
    offerId: string;
    title: string;
    providerName: string;
    imageUrl: string;
    unitPrice: number;
    totalPrice: number;
    rating: number;
    delta: number;
    reason: string;
  }>;
}

export interface ItineraryDay {
  day: number;
  title: string;
  dateLabel: string;
  items: Array<{
    time: string;
    category: "TRAVEL" | "STAYS" | "FOOD" | "RIDES";
    title: string;
    detail: string;
    cost: number;
    slotId?: string;
  }>;
}

export interface SmartPlanView {
  id: string;
  title: string;
  originCity: string;
  destinationCity: string;
  totalBudget: number;
  totalCost: number;
  remainingBudget: number;
  travelers: number;
  startDate: string;
  endDate: string;
  nights: number;
  categories: string[];
  naturalQuery: string | null;
  constraints: {
    mustHaves: string[];
    flexible: string[];
    preferenceTier: "balanced" | "saver" | "comfort";
    dietary?: string;
  };
  allocations: PlanSlot[];
  itinerary: ItineraryDay[];
  tradeOffs: Array<{
    title: string;
    detail: string;
    impact: string;
    sentiment: "positive" | "neutral" | "caution";
  }>;
  confidence: {
    overallScore: number;
    verifiedShare: number;
    assumptions: string[];
    freshnessNote: string;
  };
  alternatives: Array<{
    id: string;
    tier: "saver" | "balanced" | "comfort";
    label: string;
    totalCost: number;
    remainingBudget: number;
    summary: string;
    highlights: string[];
  }>;
  isSaved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantStructuredPayload {
  intent: "search" | "compare" | "plan" | "savings" | "general";
  category?: CategoryKey;
  extractedPreferences: {
    budget?: number | null;
    city?: string | null;
    origin?: string | null;
    destination?: string | null;
    dietary?: string | null;
    travelers?: number | null;
    nights?: number | null;
    sortMode?: SortMode;
    keywords?: string[];
  };
  recommendations: CatalogItemView[];
  comparisonRows: Array<{
    itemId: string;
    title: string;
    provider: string;
    finalPrice: number;
    etaOrDuration: string;
    rating: number;
    status: "VERIFIED" | "ESTIMATED";
    badge?: string;
  }>;
  budgetSummary?: {
    totalRecommended: number;
    highestAlternative: number;
    potentialSavings: number;
    targetBudget?: number | null;
    withinBudget?: boolean;
  };
  followUps: string[];
}

export interface SessionState {
  sessionId: string;
  selectedCity: string;
  priorityPreset: SortMode;
  weights: PriorityWeights;
  dietaryFilter: string;
  user: {
    id: string;
    email: string;
    name: string;
    defaultCity: string;
    preferences: PriorityWeights;
  } | null;
  savedCount: number;
  cartCount: number;
  hasSavings: boolean;
}
