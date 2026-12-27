import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseSortModes, combinePriorityWeights } from "../lib/types";
import { rankCatalogItems, type RawCatalogItem } from "../lib/recommendation";
import { parsePlannerNaturalQuery } from "../lib/planner-engine";
import { checkRateLimit } from "../lib/rate-limit";
import { formatDuration, formatINR, slugToLabel } from "../lib/utils";
import { getFoodDataSourceStatus } from "../lib/providers/food-adapter";

function makeItem(
  id: string,
  title: string,
  rating: number,
  offers: Array<{ id: string; provider: string; price: number; eta: number; trust?: number; status?: "VERIFIED" | "ESTIMATED" }>
): RawCatalogItem {
  return {
    id,
    slug: id,
    category: "FOOD",
    citySlug: "bengaluru",
    title,
    subtitle: "Test Kitchen",
    description: "Test description",
    imageUrl: "/images/food/hyderabadi-biryani.jpg",
    imageAlt: title,
    isRepresentativeImage: true,
    rating,
    reviewCount: 500,
    dietary: "VEG",
    tags: ["test"],
    attributes: {},
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    offers: offers.map((o) => ({
      id: o.id,
      catalogItemId: id,
      providerId: o.provider,
      basePrice: o.price,
      fees: 0,
      taxes: 0,
      discount: 0,
      finalPrice: o.price,
      currency: "INR",
      etaMins: o.eta,
      durationMins: null,
      availability: "Available",
      priceStatus: o.status ?? "VERIFIED",
      serviceConditions: "Free cancellation",
      freshnessLabel: "Checked 2m ago",
      lastVerifiedAt: new Date(),
      deepLink: null,
      provider: {
        id: o.provider,
        slug: o.provider,
        name: o.provider.toUpperCase(),
        category: "FOOD",
        trustScore: o.trust ?? 4.5,
        verifiedPricing: true,
        avgFreshnessMin: 5,
        serviceNote: "",
      },
    })),
  };
}

describe("Priority mode parsing & combination", () => {
  it("defaults empty or invalid strings to ['best']", () => {
    assert.deepEqual(parseSortModes(""), ["best"]);
    assert.deepEqual(parseSortModes("bogus,invalid"), ["best"]);
  });

  it("supports multi-select combinations like cheapest,fastest", () => {
    assert.deepEqual(parseSortModes("cheapest,fastest"), ["cheapest", "fastest"]);
    assert.deepEqual(parseSortModes("best,cheapest,fastest"), ["cheapest", "fastest"]);
    assert.deepEqual(parseSortModes("cheapest,cheapest"), ["cheapest"]);
  });

  it("gives custom priority precedence when selected", () => {
    assert.deepEqual(parseSortModes("cheapest,custom"), ["custom"]);
  });

  it("computes balanced combined weights for cheapest + fastest", () => {
    const w = combinePriorityWeights(["cheapest", "fastest"]);
    assert.ok(w.price > 40 && w.price < 55, `Expected ~48% price, got ${w.price}`);
    assert.ok(w.speed > 30 && w.speed < 45, `Expected ~38% speed, got ${w.speed}`);
    assert.ok(Math.abs(w.price + w.speed + w.rating + w.convenience - 100) <= 2);
  });

  it("normalizes custom weights to 100 and falls back cleanly on all-zero", () => {
    assert.deepEqual(combinePriorityWeights(["custom"], { price: 0, speed: 0, rating: 0, convenience: 0 }), {
      price: 38,
      speed: 20,
      rating: 27,
      convenience: 15,
    });
    const w = combinePriorityWeights(["custom"], { price: 50, speed: 50, rating: 0, convenience: 0 });
    assert.equal(w.price, 50);
    assert.equal(w.speed, 50);
  });
});

describe("Recommendation ranking engine", () => {
  const sampleItems = [
    makeItem("cheap-slow", "Cheap Slow Dish", 4.1, [{ id: "o1", provider: "ondc", price: 120, eta: 55 }]),
    makeItem("fast-pricey", "Fast Pricey Dish", 4.2, [{ id: "o2", provider: "swiggy", price: 420, eta: 15 }]),
    makeItem("balanced-fast", "Cheap & Fast Dish", 4.5, [{ id: "o3", provider: "zomato", price: 145, eta: 19 }]),
    makeItem("premium-top", "Top Rated Dish", 4.9, [{ id: "o4", provider: "eatsure", price: 360, eta: 35 }]),
  ];

  it("ranks cheapest first when sortModes=['cheapest']", () => {
    const ranked = rankCatalogItems(sampleItems, { sortModes: ["cheapest"] });
    assert.equal(ranked[0].id, "cheap-slow");
  });

  it("ranks fastest first when sortModes=['fastest']", () => {
    const ranked = rankCatalogItems(sampleItems, { sortModes: ["fastest"] });
    assert.equal(ranked[0].id, "fast-pricey");
  });

  it("ranks highest rated first when sortModes=['highest_rated']", () => {
    const ranked = rankCatalogItems(sampleItems, { sortModes: ["highest_rated"] });
    assert.equal(ranked[0].id, "premium-top");
  });

  it("ranks cheap+fast option first when combining cheapest + fastest", () => {
    const ranked = rankCatalogItems(sampleItems, { sortModes: ["cheapest", "fastest"] });
    assert.equal(ranked[0].id, "balanced-fast");
    assert.match(ranked[0].matchReason, /cheapest \+ fastest/i);
  });

  it("returns empty array cleanly for empty catalog", () => {
    assert.deepEqual(rankCatalogItems([]), []);
  });
});

describe("Smart Planner natural-language parser", () => {
  it("extracts origin, destination, budget, travelers, nights, and dietary", () => {
    const parsed = parsePlannerNaturalQuery(
      "3 nights vegetarian trip from Bengaluru to Goa for 2 people under ₹24,000 with free cancellation"
    );
    assert.equal(parsed.originCity, "bengaluru");
    assert.equal(parsed.destinationCity, "goa");
    assert.equal(parsed.totalBudget, 24000);
    assert.equal(parsed.travelers, 2);
    assert.equal(parsed.dietary, "VEG");
    assert.ok(parsed.mustHaves?.includes("Free cancellation"));
  });

  it("supports shorthand k budgets like 18k and ignores traveler counts", () => {
    const parsed = parsePlannerNaturalQuery("trip to Jaipur for 18k");
    assert.equal(parsed.destinationCity, "jaipur");
    assert.equal(parsed.totalBudget, 18000);

    const parsed2 = parsePlannerNaturalQuery("weekend trip to Goa for 2 people for ₹22,500");
    assert.equal(parsed2.travelers, 2);
    assert.equal(parsed2.totalBudget, 22500);
  });
});

describe("Utilities, rate limiter, and food provider adapter", () => {
  it("formats INR, duration, and slugs cleanly", () => {
    assert.match(formatINR(24000), /24,000/);
    assert.equal(formatDuration(45), "45 min");
    assert.equal(formatDuration(135), "2h 15m");
    assert.equal(formatDuration(null), "—");
    assert.equal(slugToLabel("new-delhi"), "New Delhi");
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
    const blocked = checkRateLimit(key, 2, 10_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1);
  });

  it("reports honest simulated mode when no partner API keys are set", () => {
    const status = getFoodDataSourceStatus();
    assert.equal(status.mode, "simulated");
    assert.ok(status.disclaimer.toLowerCase().includes("demo"));
  });
});
