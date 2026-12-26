/**
 * Food Provider Adapter Layer
 *
 * Neither Swiggy nor Zomato exposes a free public consumer API for live pricing
 * or checkout. Scraping them violates their Terms of Service and triggers
 * anti-bot protections.
 *
 * This module defines a clean adapter contract so authorized partner feeds
 * (such as ONDC buyer-network endpoints or commercial Swiggy/Zomato API keys)
 * can be plugged in via environment variables without changing UI or ranking code.
 */

export interface FoodDataSourceStatus {
  mode: "simulated" | "hybrid" | "live";
  activeConnectors: Array<{
    provider: "swiggy" | "zomato" | "ondc" | "eatsure";
    status: "live" | "partner_key_required";
    note: string;
  }>;
  disclaimer: string;
}

export function getFoodDataSourceStatus(): FoodDataSourceStatus {
  const hasSwiggy = Boolean(process.env.SWIGGY_PARTNER_API_KEY);
  const hasZomato = Boolean(process.env.ZOMATO_PARTNER_API_KEY);
  const hasOndc = Boolean(process.env.ONDC_BUYER_API_URL);

  const liveCount = [hasSwiggy, hasZomato, hasOndc].filter(Boolean).length;

  return {
    mode: liveCount === 0 ? "simulated" : liveCount === 3 ? "live" : "hybrid",
    activeConnectors: [
      {
        provider: "swiggy",
        status: hasSwiggy ? "live" : "partner_key_required",
        note: hasSwiggy
          ? "Connected via authorized Swiggy partner feed"
          : "No public free API — using PostgreSQL demo catalog",
      },
      {
        provider: "zomato",
        status: hasZomato ? "live" : "partner_key_required",
        note: hasZomato
          ? "Connected via authorized Zomato partner feed"
          : "No public free API — using PostgreSQL demo catalog",
      },
      {
        provider: "ondc",
        status: hasOndc ? "live" : "partner_key_required",
        note: hasOndc
          ? "Connected via ONDC buyer gateway"
          : "Ready to connect via ONDC_BUYER_API_URL env var",
      },
      {
        provider: "eatsure",
        status: "partner_key_required",
        note: "Simulated demo feed stored in PostgreSQL",
      },
    ],
    disclaimer:
      liveCount === 0
        ? "Demo catalog: food prices are simulated in PostgreSQL. Live Swiggy/Zomato pricing requires authorized partner API access (or an ONDC buyer gateway)."
        : "Hybrid feed: live connectors active where configured, demo catalog used as fallback.",
  };
}
