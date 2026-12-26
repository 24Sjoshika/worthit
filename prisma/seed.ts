import { PrismaClient, type Category, type DietaryType, type PriceStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const CITIES = [
  {
    slug: "bengaluru",
    name: "Bengaluru",
    state: "Karnataka",
    lat: 12.9716,
    lng: 77.5946,
    tagline: "Tech corridors, cafes, and quick urban transit",
    imageUrl: "/images/hero/hero-travel-city.jpg",
  },
  {
    slug: "mumbai",
    name: "Mumbai",
    state: "Maharashtra",
    lat: 19.076,
    lng: 72.8777,
    tagline: "Coastal skyline, dining, and express connections",
    imageUrl: "/images/travel/mumbai-marine.jpg",
  },
  {
    slug: "delhi",
    name: "New Delhi",
    state: "Delhi NCR",
    lat: 28.6139,
    lng: 77.209,
    tagline: "Heritage landmarks, food hubs, and rail gateways",
    imageUrl: "/images/travel/delhi-landmark.jpg",
  },
  {
    slug: "goa",
    name: "Goa",
    state: "Goa",
    lat: 15.2993,
    lng: 74.124,
    tagline: "Beaches, boutique resorts, and coastal stays",
    imageUrl: "/images/hero/planner-goa-coast.jpg",
  },
  {
    slug: "jaipur",
    name: "Jaipur",
    state: "Rajasthan",
    lat: 26.9124,
    lng: 75.7873,
    tagline: "Palace courtyards, Rajasthani dining, and getaways",
    imageUrl: "/images/hero/planner-jaipur-fort.jpg",
  },
];

const PROVIDERS: Array<{
  slug: string;
  name: string;
  category: Category;
  trustScore: number;
  verifiedPricing: boolean;
  avgFreshnessMin: number;
  serviceNote: string;
}> = [
  // Food
  { slug: "swiggy", name: "Swiggy", category: "FOOD", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 6, serviceNote: "Live menu + packaging fee breakdown" },
  { slug: "zomato", name: "Zomato", category: "FOOD", trustScore: 4.4, verifiedPricing: true, avgFreshnessMin: 8, serviceNote: "Includes platform fee and active promo" },
  { slug: "ondc-food", name: "ONDC Magicpin", category: "FOOD", trustScore: 4.1, verifiedPricing: false, avgFreshnessMin: 18, serviceNote: "Direct restaurant catalog rate" },
  { slug: "eatsure", name: "EatSure", category: "FOOD", trustScore: 4.3, verifiedPricing: true, avgFreshnessMin: 12, serviceNote: "Zero surge pricing on partner kitchens" },

  // Rides
  { slug: "uber", name: "Uber", category: "RIDES", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 2, serviceNote: "Upfront fare estimate with surge indicator" },
  { slug: "ola", name: "Ola", category: "RIDES", trustScore: 4.0, verifiedPricing: false, avgFreshnessMin: 4, serviceNote: "Standard meter + booking fee" },
  { slug: "namma-yatri", name: "Namma Yatri", category: "RIDES", trustScore: 4.6, verifiedPricing: true, avgFreshnessMin: 3, serviceNote: "Zero-commission direct driver fare" },
  { slug: "rapido", name: "Rapido", category: "RIDES", trustScore: 4.2, verifiedPricing: true, avgFreshnessMin: 3, serviceNote: "Best suited for solo urban trips" },
  { slug: "blusmart", name: "BluSmart EV", category: "RIDES", trustScore: 4.7, verifiedPricing: true, avgFreshnessMin: 5, serviceNote: "Scheduled electric rides, no cancellation penalty" },

  // Stays
  { slug: "booking", name: "Booking.com", category: "STAYS", trustScore: 4.6, verifiedPricing: true, avgFreshnessMin: 14, serviceNote: "Includes taxes and property service fee" },
  { slug: "makemytrip", name: "MakeMyTrip", category: "STAYS", trustScore: 4.3, verifiedPricing: true, avgFreshnessMin: 10, serviceNote: "Member discount applied at checkout" },
  { slug: "agoda", name: "Agoda", category: "STAYS", trustScore: 4.2, verifiedPricing: false, avgFreshnessMin: 22, serviceNote: "Pre-paid rate; check cancellation window" },
  { slug: "direct-hotel", name: "Direct Property", category: "STAYS", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 30, serviceNote: "Direct desk rate with flexible check-in" },

  // Travel
  { slug: "indigo", name: "IndiGo", category: "TRAVEL", trustScore: 4.4, verifiedPricing: true, avgFreshnessMin: 9, serviceNote: "Cabin bag 7 kg; check-in 15 kg included" },
  { slug: "air-india-express", name: "Air India Express", category: "TRAVEL", trustScore: 4.1, verifiedPricing: true, avgFreshnessMin: 11, serviceNote: "Value saver fare with seat selection extra" },
  { slug: "irctc", name: "IRCTC", category: "TRAVEL", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 5, serviceNote: "Official rail tariff with reservation fee" },
  { slug: "redbus", name: "redBus", category: "TRAVEL", trustScore: 4.3, verifiedPricing: true, avgFreshnessMin: 12, serviceNote: "Live seat availability and boarding point" },
  { slug: "abhibus", name: "AbhiBus", category: "TRAVEL", trustScore: 4.0, verifiedPricing: false, avgFreshnessMin: 19, serviceNote: "Coupon-adjusted sleeper fare" },

  // Groceries
  { slug: "blinkit", name: "Blinkit", category: "GROCERIES", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 4, serviceNote: "10–15 min hyperlocal delivery" },
  { slug: "zepto", name: "Zepto", category: "GROCERIES", trustScore: 4.4, verifiedPricing: true, avgFreshnessMin: 5, serviceNote: "Handling fee applies below ₹199" },
  { slug: "instamart", name: "Swiggy Instamart", category: "GROCERIES", trustScore: 4.4, verifiedPricing: true, avgFreshnessMin: 6, serviceNote: "Bundled with free delivery pass" },
  { slug: "bigbasket", name: "BigBasket", category: "GROCERIES", trustScore: 4.6, verifiedPricing: true, avgFreshnessMin: 25, serviceNote: "Scheduled slot; lowest bulk pricing" },

  // Shopping
  { slug: "amazon-in", name: "Amazon.in", category: "SHOPPING", trustScore: 4.6, verifiedPricing: true, avgFreshnessMin: 15, serviceNote: "Manufacturer warranty + 7-day replacement" },
  { slug: "flipkart", name: "Flipkart", category: "SHOPPING", trustScore: 4.3, verifiedPricing: true, avgFreshnessMin: 18, serviceNote: "Open-box delivery on select electronics" },
  { slug: "croma", name: "Croma", category: "SHOPPING", trustScore: 4.5, verifiedPricing: true, avgFreshnessMin: 28, serviceNote: "Store pickup and authorized service support" },
  { slug: "myntra", name: "Myntra", category: "SHOPPING", trustScore: 4.4, verifiedPricing: true, avgFreshnessMin: 20, serviceNote: "14-day size exchange window" },
];

interface OfferSeed {
  provider: string;
  base: number;
  fees: number;
  taxes: number;
  discount: number;
  etaMins?: number;
  durationMins?: number;
  availability: string;
  status: PriceStatus;
  conditions: string;
  freshness: string;
}

interface ItemSeed {
  slug: string;
  category: Category;
  citySlug: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  rating: number;
  reviewCount: number;
  dietary: DietaryType;
  tags: string[];
  attributes: Record<string, unknown>;
  offers: OfferSeed[];
}

const ITEMS: ItemSeed[] = [
  // ============ FOOD (12 rich dishes across cities) ============
  {
    slug: "hyderabadi-dum-biryani",
    category: "FOOD",
    citySlug: "bengaluru",
    title: "Hyderabadi Chicken Dum Biryani",
    subtitle: "Meghana Spice Kitchen · Hyderabadi",
    description: "Slow-cooked basmati rice layered with marinated chicken, saffron, fried onions, mirchi ka salan, and raita.",
    imageUrl: "/images/food/hyderabadi-biryani.jpg",
    imageAlt: "Representative photograph of Hyderabadi biryani served with raita and salan",
    rating: 4.6,
    reviewCount: 2840,
    dietary: "NON_VEG",
    tags: ["biryani", "hyderabadi", "dinner", "popular", "spicy"],
    attributes: { restaurant: "Meghana Spice Kitchen", cuisine: "Hyderabadi, North Indian", area: "Indiranagar", serves: "1–2", prepMins: 22 },
    offers: [
      { provider: "swiggy", base: 340, fees: 38, taxes: 18, discount: 40, etaMins: 31, availability: "Delivering now", status: "VERIFIED", conditions: "Free delivery above ₹299", freshness: "Checked 4m ago" },
      { provider: "zomato", base: 349, fees: 45, taxes: 19, discount: 25, etaMins: 36, availability: "Delivering now", status: "VERIFIED", conditions: "₹10 platform fee included", freshness: "Checked 6m ago" },
      { provider: "ondc-food", base: 315, fees: 25, taxes: 16, discount: 30, etaMins: 44, availability: "Delivering now", status: "ESTIMATED", conditions: "Direct kitchen rate; slower courier", freshness: "Checked 18m ago" },
    ],
  },
  {
    slug: "wood-fired-margherita-pizza",
    category: "FOOD",
    citySlug: "bengaluru",
    title: "Wood-Fired Margherita Pizza (12\")",
    subtitle: "Brik & Ember · Italian",
    description: "Naturally fermented sourdough crust topped with San Marzano tomato sauce, fior di latte mozzarella, and fresh basil.",
    imageUrl: "/images/food/margherita-pizza.jpg",
    imageAlt: "Representative photograph of wood-fired Margherita pizza with fresh basil",
    rating: 4.7,
    reviewCount: 1620,
    dietary: "VEG",
    tags: ["pizza", "italian", "veg", "dinner", "sourdough"],
    attributes: { restaurant: "Brik & Ember", cuisine: "Neapolitan Pizza", area: "Koramangala", serves: "2", prepMins: 18 },
    offers: [
      { provider: "swiggy", base: 460, fees: 42, taxes: 24, discount: 50, etaMins: 28, availability: "Delivering now", status: "VERIFIED", conditions: "Insulated box included", freshness: "Checked 5m ago" },
      { provider: "zomato", base: 455, fees: 36, taxes: 23, discount: 70, etaMins: 32, availability: "Delivering now", status: "VERIFIED", conditions: "Flat ₹70 promo applied", freshness: "Checked 7m ago" },
      { provider: "ondc-food", base: 430, fees: 30, taxes: 22, discount: 20, etaMins: 42, availability: "Delivering now", status: "ESTIMATED", conditions: "Estimated packaging fee", freshness: "Checked 19m ago" },
    ],
  },
  {
    slug: "crispy-masala-dosa",
    category: "FOOD",
    citySlug: "bengaluru",
    title: "Ghee Roast Masala Dosa",
    subtitle: "Malgudi Tiffin House · South Indian",
    description: "Crisp fermented crepe roasted in clarified butter, stuffed with spiced potato masala, coconut chutney, and sambar.",
    imageUrl: "/images/food/masala-dosa.jpg",
    imageAlt: "Representative photograph of South Indian masala dosa with chutney and sambar",
    rating: 4.8,
    reviewCount: 4190,
    dietary: "VEG",
    tags: ["dosa", "breakfast", "south indian", "veg", "quick"],
    attributes: { restaurant: "Malgudi Tiffin House", cuisine: "South Indian", area: "Jayanagar", serves: "1", prepMins: 10 },
    offers: [
      { provider: "swiggy", base: 145, fees: 28, taxes: 8, discount: 0, etaMins: 22, availability: "Delivering now", status: "VERIFIED", conditions: "Chutney & sambar sealed separately", freshness: "Checked 3m ago" },
      { provider: "ondc-food", base: 130, fees: 18, taxes: 7, discount: 10, etaMins: 29, availability: "Delivering now", status: "VERIFIED", conditions: "Direct restaurant menu pricing", freshness: "Checked 11m ago" },
      { provider: "zomato", base: 150, fees: 34, taxes: 8, discount: 15, etaMins: 24, availability: "Delivering now", status: "VERIFIED", conditions: "Standard delivery partner fee", freshness: "Checked 6m ago" },
    ],
  },
  {
    slug: "grilled-smoked-cheeseburger",
    category: "FOOD",
    citySlug: "mumbai",
    title: "Chargrilled Cheeseburger & Fries",
    subtitle: "Harbour Grill Co. · American",
    description: "Seared patty, aged cheddar, caramelized onions, house pickles, and brioche bun served with salted skin-on fries.",
    imageUrl: "/images/food/gourmet-burger.jpg",
    imageAlt: "Representative photograph of a grilled cheeseburger with fries",
    rating: 4.4,
    reviewCount: 980,
    dietary: "NON_VEG",
    tags: ["burger", "fries", "dinner", "american", "lunch"],
    attributes: { restaurant: "Harbour Grill Co.", cuisine: "Burgers & Grill", area: "Bandra West", serves: "1", prepMins: 16 },
    offers: [
      { provider: "zomato", base: 365, fees: 38, taxes: 19, discount: 45, etaMins: 29, availability: "Delivering now", status: "VERIFIED", conditions: "Includes crisp paper bag vent", freshness: "Checked 7m ago" },
      { provider: "swiggy", base: 375, fees: 32, taxes: 20, discount: 25, etaMins: 26, availability: "Delivering now", status: "VERIFIED", conditions: "Fastest rider ETA nearby", freshness: "Checked 5m ago" },
      { provider: "eatsure", base: 349, fees: 24, taxes: 18, discount: 30, etaMins: 35, availability: "Delivering now", status: "ESTIMATED", conditions: "No rain/surge surcharge", freshness: "Checked 14m ago" },
    ],
  },
  {
    slug: "butter-chicken-garlic-naan",
    category: "FOOD",
    citySlug: "delhi",
    title: "Old Delhi Butter Chicken & Naan",
    subtitle: "Tandoor Courtyard · Mughlai",
    description: "Tandoor-charred chicken simmered in velvety tomato-cashew gravy with two buttered garlic naans.",
    imageUrl: "/images/food/butter-chicken-naan.jpg",
    imageAlt: "Representative photograph of butter chicken curry served with garlic naan",
    rating: 4.7,
    reviewCount: 3210,
    dietary: "NON_VEG",
    tags: ["butter chicken", "naan", "indian", "dinner", "curry"],
    attributes: { restaurant: "Tandoor Courtyard", cuisine: "North Indian, Mughlai", area: "Connaught Place", serves: "2", prepMins: 24 },
    offers: [
      { provider: "swiggy", base: 495, fees: 40, taxes: 25, discount: 60, etaMins: 33, availability: "Delivering now", status: "VERIFIED", conditions: "2 garlic naans included", freshness: "Checked 4m ago" },
      { provider: "zomato", base: 485, fees: 48, taxes: 25, discount: 35, etaMins: 38, availability: "Delivering now", status: "VERIFIED", conditions: "Peak hour fee applied", freshness: "Checked 9m ago" },
      { provider: "eatsure", base: 465, fees: 25, taxes: 24, discount: 25, etaMins: 40, availability: "Delivering now", status: "ESTIMATED", conditions: "Standard sealed combo tray", freshness: "Checked 15m ago" },
    ],
  },
  {
    slug: "north-indian-veg-thali",
    category: "FOOD",
    citySlug: "jaipur",
    title: "Royal Vegetarian Thali",
    subtitle: "Saffron Bhojanalaya · North Indian",
    description: "Dal makhani, paneer butter masala, seasonal sabzi, jeera rice, 3 phulkas, raita, and sweet.",
    imageUrl: "/images/food/paneer-thali.jpg",
    imageAlt: "Representative photograph of an Indian vegetarian thali meal",
    rating: 4.5,
    reviewCount: 1540,
    dietary: "VEG",
    tags: ["thali", "veg", "indian", "lunch", "dinner", "value"],
    attributes: { restaurant: "Saffron Bhojanalaya", cuisine: "Rajasthani, North Indian", area: "C-Scheme", serves: "1", prepMins: 18 },
    offers: [
      { provider: "ondc-food", base: 240, fees: 20, taxes: 12, discount: 20, etaMins: 34, availability: "Delivering now", status: "VERIFIED", conditions: "Lowest direct restaurant total", freshness: "Checked 12m ago" },
      { provider: "swiggy", base: 269, fees: 32, taxes: 14, discount: 30, etaMins: 27, availability: "Delivering now", status: "VERIFIED", conditions: "Express kitchen dispatch", freshness: "Checked 5m ago" },
      { provider: "zomato", base: 275, fees: 36, taxes: 14, discount: 20, etaMins: 31, availability: "Delivering now", status: "VERIFIED", conditions: "Standard packaging fee", freshness: "Checked 8m ago" },
    ],
  },
  {
    slug: "mediterranean-quinoa-salad",
    category: "FOOD",
    citySlug: "goa",
    title: "Mediterranean Avocado Quinoa Bowl",
    subtitle: "Coastal Greens Kitchen · Healthy",
    description: "Tri-color quinoa, roasted chickpeas, cucumber, cherry tomatoes, avocado, herbs, and lemon tahini dressing.",
    imageUrl: "/images/food/fresh-salad-bowl.jpg",
    imageAlt: "Representative photograph of a fresh healthy salad bowl",
    rating: 4.6,
    reviewCount: 740,
    dietary: "VEGAN",
    tags: ["salad", "healthy", "vegan", "veg", "lunch"],
    attributes: { restaurant: "Coastal Greens Kitchen", cuisine: "Salads & Bowls", area: "Assagao", serves: "1", prepMins: 12 },
    offers: [
      { provider: "swiggy", base: 310, fees: 30, taxes: 16, discount: 20, etaMins: 25, availability: "Delivering now", status: "VERIFIED", conditions: "Dressing packed separately", freshness: "Checked 5m ago" },
      { provider: "zomato", base: 305, fees: 35, taxes: 16, discount: 35, etaMins: 30, availability: "Delivering now", status: "VERIFIED", conditions: "Healthy eats coupon applied", freshness: "Checked 7m ago" },
    ],
  },
  {
    slug: "goan-coastal-thali",
    category: "FOOD",
    citySlug: "goa",
    title: "Goan Coastal Spice Meal",
    subtitle: "Palmside Dining · Goan",
    description: "Kokum-spiced coconut curry, steamed rice, crispy bhaji, solkadhi, and house pickle.",
    imageUrl: "/images/food/restaurant-interior.jpg",
    imageAlt: "Representative photograph of a modern dining interior",
    rating: 4.5,
    reviewCount: 890,
    dietary: "NON_VEG",
    tags: ["goan", "coastal", "lunch", "dinner", "curry"],
    attributes: { restaurant: "Palmside Dining", cuisine: "Goan, Seafood", area: "Calangute", serves: "1", prepMins: 20 },
    offers: [
      { provider: "zomato", base: 390, fees: 32, taxes: 20, discount: 40, etaMins: 34, availability: "Delivering now", status: "VERIFIED", conditions: "Includes solkadhi cup", freshness: "Checked 8m ago" },
      { provider: "swiggy", base: 395, fees: 38, taxes: 20, discount: 20, etaMins: 29, availability: "Delivering now", status: "VERIFIED", conditions: "Fast local rider availability", freshness: "Checked 6m ago" },
    ],
  },
  {
    slug: "artisan-ramen-bowl",
    category: "FOOD",
    citySlug: "bengaluru",
    title: "Shoyu Tonkotsu Ramen Bowl",
    subtitle: "Noodle Theory · Japanese",
    description: "12-hour savory broth with springy wheat noodles, soft-boiled egg, scallions, nori, and bamboo shoots.",
    imageUrl: "/images/food/ramen-bowl.jpg",
    imageAlt: "Representative photograph of a ramen noodle bowl with egg",
    rating: 4.7,
    reviewCount: 1120,
    dietary: "NON_VEG",
    tags: ["ramen", "noodles", "japanese", "dinner", "soup"],
    attributes: { restaurant: "Noodle Theory", cuisine: "Japanese", area: "Lavelle Road", serves: "1", prepMins: 20 },
    offers: [
      { provider: "swiggy", base: 490, fees: 38, taxes: 25, discount: 50, etaMins: 35, availability: "Delivering now", status: "VERIFIED", conditions: "Broth & noodles packed separately", freshness: "Checked 6m ago" },
      { provider: "zomato", base: 510, fees: 42, taxes: 26, discount: 30, etaMins: 39, availability: "Delivering now", status: "ESTIMATED", conditions: "Distance fee may apply", freshness: "Checked 16m ago" },
    ],
  },
  {
    slug: "dark-chocolate-lava-cake",
    category: "FOOD",
    citySlug: "mumbai",
    title: "Warm Dark Chocolate Dessert",
    subtitle: "Patisserie Nine · Bakery",
    description: "70% dark chocolate molten cake balanced with sea salt flakes and toasted almond crunch.",
    imageUrl: "/images/food/chocolate-dessert.jpg",
    imageAlt: "Representative photograph of a chocolate dessert on a plate",
    rating: 4.8,
    reviewCount: 1380,
    dietary: "VEG",
    tags: ["dessert", "chocolate", "cake", "sweet", "veg"],
    attributes: { restaurant: "Patisserie Nine", cuisine: "Desserts & Bakery", area: "Lower Parel", serves: "1", prepMins: 12 },
    offers: [
      { provider: "zomato", base: 245, fees: 28, taxes: 13, discount: 25, etaMins: 26, availability: "Delivering now", status: "VERIFIED", conditions: "Cold gel pack during afternoon", freshness: "Checked 5m ago" },
      { provider: "swiggy", base: 255, fees: 30, taxes: 13, discount: 0, etaMins: 22, availability: "Delivering now", status: "VERIFIED", conditions: "Fast bakery dispatch", freshness: "Checked 4m ago" },
    ],
  },
  {
    slug: "cold-brew-iced-latte",
    category: "FOOD",
    citySlug: "bengaluru",
    title: "Single-Origin Iced Latte",
    subtitle: "Roast & Grain · Coffee",
    description: "Chikmagalur Arabica double espresso poured over cold micro-filtered milk and light cane syrup.",
    imageUrl: "/images/food/iced-coffee.jpg",
    imageAlt: "Representative photograph of an iced latte in a glass",
    rating: 4.6,
    reviewCount: 840,
    dietary: "VEG",
    tags: ["coffee", "beverage", "iced", "breakfast", "veg"],
    attributes: { restaurant: "Roast & Grain", cuisine: "Specialty Coffee", area: "HSR Layout", serves: "1", prepMins: 6 },
    offers: [
      { provider: "swiggy", base: 215, fees: 26, taxes: 11, discount: 20, etaMins: 19, availability: "Delivering now", status: "VERIFIED", conditions: "Spill-proof cup seal", freshness: "Checked 3m ago" },
      { provider: "zomato", base: 225, fees: 30, taxes: 12, discount: 30, etaMins: 23, availability: "Delivering now", status: "VERIFIED", conditions: "Cafe promo applied", freshness: "Checked 7m ago" },
    ],
  },
  {
    slug: "classic-gulab-jamun",
    category: "FOOD",
    citySlug: "jaipur",
    title: "Saffron Gulab Jamun (4 pcs)",
    subtitle: "Heritage Sweet House · Mithai",
    description: "Soft khoya dumplings steeped in warm cardamom-saffron syrup topped with slivered pistachios.",
    imageUrl: "/images/food/gulab-jamun.jpg",
    imageAlt: "Representative photograph of gulab jamun in syrup",
    rating: 4.7,
    reviewCount: 1910,
    dietary: "VEG",
    tags: ["dessert", "sweet", "indian", "veg", "gulab jamun"],
    attributes: { restaurant: "Heritage Sweet House", cuisine: "Indian Sweets", area: "MI Road", serves: "2", prepMins: 8 },
    offers: [
      { provider: "ondc-food", base: 140, fees: 16, taxes: 7, discount: 10, etaMins: 25, availability: "Delivering now", status: "VERIFIED", conditions: "Leak-proof warm container", freshness: "Checked 10m ago" },
      { provider: "swiggy", base: 160, fees: 26, taxes: 8, discount: 15, etaMins: 21, availability: "Delivering now", status: "VERIFIED", conditions: "Express sweet dispatch", freshness: "Checked 4m ago" },
    ],
  },

  // ============ RIDES (6 vehicle categories) ============
  {
    slug: "city-auto-rickshaw",
    category: "RIDES",
    citySlug: "bengaluru",
    title: "City Auto Rickshaw",
    subtitle: "3 passengers · Open-air short commute",
    description: "Practical, quick option for 2–10 km urban rides through dense corridors with easy curbside pickup.",
    imageUrl: "/images/rides/auto-rickshaw.jpg",
    imageAlt: "Representative photograph of an Indian auto rickshaw on a city street",
    rating: 4.3,
    reviewCount: 5210,
    dietary: "NONE",
    tags: ["auto", "cheap", "commute", "short", "city"],
    attributes: { vehicleType: "Auto", capacity: 3, ac: false, distanceKm: 8.4, pickupCoords: [12.9784, 77.6408], dropCoords: [12.9352, 77.6245] },
    offers: [
      { provider: "namma-yatri", base: 148, fees: 0, taxes: 0, discount: 0, etaMins: 4, durationMins: 24, availability: "5 autos nearby", status: "VERIFIED", conditions: "Zero commission; exact meter fare", freshness: "Checked 1m ago" },
      { provider: "rapido", base: 152, fees: 12, taxes: 8, discount: 15, etaMins: 5, durationMins: 25, availability: "4 autos nearby", status: "VERIFIED", conditions: "Coupon auto-applied", freshness: "Checked 2m ago" },
      { provider: "uber", base: 165, fees: 14, taxes: 9, discount: 0, etaMins: 6, durationMins: 24, availability: "3 autos nearby", status: "ESTIMATED", conditions: "Upfront fare subject to wait time", freshness: "Checked 3m ago" },
      { provider: "ola", base: 170, fees: 18, taxes: 9, discount: 0, etaMins: 7, durationMins: 26, availability: "2 autos nearby", status: "ESTIMATED", conditions: "Peak traffic multiplier 1.1x", freshness: "Checked 4m ago" },
    ],
  },
  {
    slug: "compact-ac-sedan",
    category: "RIDES",
    citySlug: "bengaluru",
    title: "Compact AC Sedan",
    subtitle: "4 passengers · Air-conditioned comfort",
    description: "Reliable sedan for work commutes, evening outings, and moderate luggage with full climate control.",
    imageUrl: "/images/rides/sedan-car.jpg",
    imageAlt: "Representative photograph of a modern sedan car on a city road",
    rating: 4.6,
    reviewCount: 3820,
    dietary: "NONE",
    tags: ["sedan", "cab", "ac", "comfort", "airport"],
    attributes: { vehicleType: "Sedan", capacity: 4, ac: true, distanceKm: 8.4, pickupCoords: [12.9784, 77.6408], dropCoords: [12.9352, 77.6245] },
    offers: [
      { provider: "uber", base: 265, fees: 22, taxes: 14, discount: 20, etaMins: 5, durationMins: 22, availability: "4 cabs nearby", status: "VERIFIED", conditions: "Upfront fare locked for 3 mins", freshness: "Checked 1m ago" },
      { provider: "ola", base: 258, fees: 28, taxes: 14, discount: 0, etaMins: 7, durationMins: 23, availability: "3 cabs nearby", status: "ESTIMATED", conditions: "Extra ₹2/min wait after 5 min", freshness: "Checked 3m ago" },
      { provider: "namma-yatri", base: 249, fees: 0, taxes: 12, discount: 0, etaMins: 8, durationMins: 22, availability: "2 cabs nearby", status: "VERIFIED", conditions: "Direct driver payout", freshness: "Checked 2m ago" },
    ],
  },
  {
    slug: "electric-city-cab",
    category: "RIDES",
    citySlug: "bengaluru",
    title: "All-Electric AC Cab",
    subtitle: "4 passengers · Zero-tailpipe scheduled ride",
    description: "Quiet, reliable electric hatchback/SUV ideal for predictable airport drops and city meetings.",
    imageUrl: "/images/rides/electric-cab.jpg",
    imageAlt: "Representative photograph of a modern electric car on a city street",
    rating: 4.8,
    reviewCount: 2140,
    dietary: "NONE",
    tags: ["ev", "electric", "airport", "ac", "reliable"],
    attributes: { vehicleType: "EV Cab", capacity: 4, ac: true, distanceKm: 8.4, pickupCoords: [12.9784, 77.6408], dropCoords: [12.9352, 77.6245] },
    offers: [
      { provider: "blusmart", base: 295, fees: 0, taxes: 15, discount: 25, etaMins: 9, durationMins: 22, availability: "Scheduled pickup", status: "VERIFIED", conditions: "No driver cancellations · zero surge", freshness: "Checked 2m ago" },
      { provider: "uber", base: 310, fees: 20, taxes: 16, discount: 10, etaMins: 6, durationMins: 21, availability: "2 EV cabs nearby", status: "VERIFIED", conditions: "Uber Green electric dispatch", freshness: "Checked 2m ago" },
    ],
  },
  {
    slug: "city-scooter-taxi",
    category: "RIDES",
    citySlug: "bengaluru",
    title: "Quick Scooter / Bike Taxi",
    subtitle: "1 passenger · Fastest through traffic",
    description: "Lowest-cost solo ride that navigates rush-hour junctions with provided safety helmet.",
    imageUrl: "/images/rides/motor-scooter.jpg",
    imageAlt: "Representative photograph of a modern city motor scooter",
    rating: 4.2,
    reviewCount: 4410,
    dietary: "NONE",
    tags: ["bike", "scooter", "solo", "fastest", "cheap"],
    attributes: { vehicleType: "Two-Wheeler", capacity: 1, ac: false, distanceKm: 8.4, pickupCoords: [12.9784, 77.6408], dropCoords: [12.9352, 77.6245] },
    offers: [
      { provider: "rapido", base: 78, fees: 8, taxes: 4, discount: 10, etaMins: 3, durationMins: 17, availability: "9 riders nearby", status: "VERIFIED", conditions: "Helmet included · solo light bag", freshness: "Checked 1m ago" },
      { provider: "uber", base: 86, fees: 10, taxes: 5, discount: 0, etaMins: 4, durationMins: 18, availability: "6 riders nearby", status: "VERIFIED", conditions: "Live trip sharing enabled", freshness: "Checked 2m ago" },
    ],
  },
  {
    slug: "spacious-suv-cab",
    category: "RIDES",
    citySlug: "mumbai",
    title: "XL SUV / Airport Transfer",
    subtitle: "6 passengers · Large luggage boot",
    description: "Comfortable 6-seater SUV suited for group transfers, families, and airport runs with 3–4 suitcases.",
    imageUrl: "/images/rides/suv-car.jpg",
    imageAlt: "Representative photograph of a modern SUV on an urban street",
    rating: 4.6,
    reviewCount: 1860,
    dietary: "NONE",
    tags: ["suv", "xl", "family", "group", "airport"],
    attributes: { vehicleType: "SUV (XL)", capacity: 6, ac: true, distanceKm: 12.2, pickupCoords: [19.0596, 72.8295], dropCoords: [19.0896, 72.8656] },
    offers: [
      { provider: "uber", base: 520, fees: 35, taxes: 28, discount: 40, etaMins: 6, durationMins: 32, availability: "3 SUVs nearby", status: "VERIFIED", conditions: "Tolls billed at actuals", freshness: "Checked 2m ago" },
      { provider: "ola", base: 505, fees: 42, taxes: 27, discount: 0, etaMins: 9, durationMins: 34, availability: "2 SUVs nearby", status: "ESTIMATED", conditions: "Standard SUV AC fare", freshness: "Checked 4m ago" },
    ],
  },
  {
    slug: "goa-coastal-cab",
    category: "RIDES",
    citySlug: "goa",
    title: "Goa Local AC Taxi",
    subtitle: "4 passengers · Beach & town transfer",
    description: "Point-to-point AC cab for transfers between Panaji, North Goa beaches, and railway/airport hubs.",
    imageUrl: "/images/rides/city-road-traffic.jpg",
    imageAlt: "Representative photograph of an urban highway road at dusk",
    rating: 4.4,
    reviewCount: 920,
    dietary: "NONE",
    tags: ["goa", "taxi", "cab", "local", "transfer"],
    attributes: { vehicleType: "Sedan", capacity: 4, ac: true, distanceKm: 11.0, pickupCoords: [15.4909, 73.8278], dropCoords: [15.5439, 73.7553] },
    offers: [
      { provider: "uber", base: 340, fees: 25, taxes: 18, discount: 20, etaMins: 8, durationMins: 26, availability: "Available now", status: "ESTIMATED", conditions: "Regional tariff estimate", freshness: "Checked 9m ago" },
      { provider: "namma-yatri", base: 315, fees: 0, taxes: 16, discount: 0, etaMins: 10, durationMins: 26, availability: "Available now", status: "VERIFIED", conditions: "Fixed transparent fare", freshness: "Checked 5m ago" },
    ],
  },

  // ============ STAYS (7 realistic properties with map coordinates) ============
  {
    slug: "marigold-bay-resort-goa",
    category: "STAYS",
    citySlug: "goa",
    title: "Coastal Palms Boutique Resort",
    subtitle: "Candolim, North Goa · 4-star resort",
    description: "Low-rise coastal resort set around a palm-lined lap pool, a 7-minute walk from the shoreline. Bright rooms with private balconies.",
    imageUrl: "/images/stays/resort-pool.jpg",
    imageAlt: "Representative photograph of a boutique resort swimming pool surrounded by palms",
    rating: 4.7,
    reviewCount: 1420,
    dietary: "NONE",
    tags: ["goa", "resort", "pool", "beach", "breakfast", "free cancellation"],
    attributes: { area: "Candolim, Goa", roomType: "Deluxe Pool-View King", amenities: ["Pool", "Free Wi-Fi", "Breakfast", "AC", "Airport Shuttle"], lat: 15.5186, lng: 73.7626, cancellation: "Free cancellation until 48h prior" },
    offers: [
      { provider: "booking", base: 4200, fees: 350, taxes: 546, discount: 400, availability: "3 rooms left", status: "VERIFIED", conditions: "Free cancellation · Breakfast included", freshness: "Checked 12m ago" },
      { provider: "makemytrip", base: 4050, fees: 380, taxes: 532, discount: 550, availability: "3 rooms left", status: "VERIFIED", conditions: "Refundable up to 72h prior", freshness: "Checked 10m ago" },
      { provider: "agoda", base: 3890, fees: 410, taxes: 516, discount: 200, availability: "2 rooms left", status: "ESTIMATED", conditions: "Non-refundable prepaid rate", freshness: "Checked 22m ago" },
    ],
  },
  {
    slug: "sea-breeze-villa-goa",
    category: "STAYS",
    citySlug: "goa",
    title: "Baga Terrace Coastal Suites",
    subtitle: "Calangute, North Goa · Boutique stay",
    description: "Airy contemporary suites with terrace seating, fast fiber Wi-Fi, and easy access to North Goa cafes.",
    imageUrl: "/images/stays/beach-villa.jpg",
    imageAlt: "Representative photograph of a tropical coastal resort villa",
    rating: 4.4,
    reviewCount: 830,
    dietary: "NONE",
    tags: ["goa", "boutique", "beach", "value", "wifi"],
    attributes: { area: "Calangute, Goa", roomType: "Queen Balcony Suite", amenities: ["Free Wi-Fi", "AC", "Parking", "Breakfast"], lat: 15.5439, lng: 73.7553, cancellation: "Free cancellation until 24h prior" },
    offers: [
      { provider: "direct-hotel", base: 2750, fees: 0, taxes: 330, discount: 150, availability: "4 rooms left", status: "VERIFIED", conditions: "Free cancellation · pay at property", freshness: "Checked 18m ago" },
      { provider: "booking", base: 2890, fees: 190, taxes: 369, discount: 0, availability: "4 rooms left", status: "VERIFIED", conditions: "Free cancellation until 24h prior", freshness: "Checked 14m ago" },
      { provider: "makemytrip", base: 2850, fees: 240, taxes: 371, discount: 300, availability: "3 rooms left", status: "VERIFIED", conditions: "Includes late checkout request", freshness: "Checked 11m ago" },
    ],
  },
  {
    slug: "indiranagar-modern-hotel",
    category: "STAYS",
    citySlug: "bengaluru",
    title: "The Courtyard Urban Hotel",
    subtitle: "Indiranagar, Bengaluru · Business boutique",
    description: "Quiet, sunlit king rooms tailored for work trips and weekend city breaks, walking distance from Metro and cafes.",
    imageUrl: "/images/stays/hotel-bedroom-modern.jpg",
    imageAlt: "Representative photograph of a modern hotel king bedroom",
    rating: 4.6,
    reviewCount: 1190,
    dietary: "NONE",
    tags: ["bengaluru", "business", "wifi", "metro", "free cancellation"],
    attributes: { area: "Indiranagar, Bengaluru", roomType: "Superior King Room", amenities: ["Free Wi-Fi", "Workspace", "Gym", "Breakfast", "AC"], lat: 12.9784, lng: 77.6408, cancellation: "Free cancellation until 6 PM check-in day" },
    offers: [
      { provider: "booking", base: 3600, fees: 250, taxes: 462, discount: 200, availability: "5 rooms left", status: "VERIFIED", conditions: "Free cancellation · breakfast extra", freshness: "Checked 9m ago" },
      { provider: "direct-hotel", base: 3450, fees: 0, taxes: 414, discount: 100, availability: "5 rooms left", status: "VERIFIED", conditions: "Direct rate + complimentary coffee", freshness: "Checked 15m ago" },
      { provider: "agoda", base: 3520, fees: 280, taxes: 456, discount: 250, availability: "2 rooms left", status: "ESTIMATED", conditions: "Non-refundable web rate", freshness: "Checked 24m ago" },
    ],
  },
  {
    slug: "amber-courtyard-heritage-jaipur",
    category: "STAYS",
    citySlug: "jaipur",
    title: "Sandstone Courtyard Haveli",
    subtitle: "Bani Park, Jaipur · Heritage hotel",
    description: "Restored courtyard property with carved sandstone arches, rooftop terrace dining, and quiet garden rooms.",
    imageUrl: "/images/stays/heritage-hotel.jpg",
    imageAlt: "Representative photograph of a heritage courtyard hotel in Rajasthan",
    rating: 4.8,
    reviewCount: 1650,
    dietary: "NONE",
    tags: ["jaipur", "heritage", "courtyard", "breakfast", "free cancellation"],
    attributes: { area: "Bani Park, Jaipur", roomType: "Heritage Courtyard Room", amenities: ["Rooftop Dining", "Free Wi-Fi", "Breakfast", "AC", "Parking"], lat: 26.9255, lng: 75.7924, cancellation: "Free cancellation until 48h prior" },
    offers: [
      { provider: "makemytrip", base: 3900, fees: 290, taxes: 503, discount: 450, availability: "3 rooms left", status: "VERIFIED", conditions: "Free cancellation · breakfast included", freshness: "Checked 10m ago" },
      { provider: "booking", base: 4050, fees: 260, taxes: 517, discount: 250, availability: "3 rooms left", status: "VERIFIED", conditions: "Pay at property option", freshness: "Checked 14m ago" },
      { provider: "direct-hotel", base: 3750, fees: 0, taxes: 450, discount: 0, availability: "2 rooms left", status: "VERIFIED", conditions: "Direct heritage desk booking", freshness: "Checked 28m ago" },
    ],
  },
  {
    slug: "marine-executive-suite-mumbai",
    category: "STAYS",
    citySlug: "mumbai",
    title: "Harbourfront Executive Suites",
    subtitle: "Lower Parel, Mumbai · 5-star business",
    description: "Full-service city tower with spacious living suites, marble bathrooms, fitness studio, and rapid airport highway access.",
    imageUrl: "/images/stays/boutique-suite.jpg",
    imageAlt: "Representative photograph of an executive hotel suite living area",
    rating: 4.7,
    reviewCount: 2080,
    dietary: "NONE",
    tags: ["mumbai", "suite", "business", "luxury", "free cancellation"],
    attributes: { area: "Lower Parel, Mumbai", roomType: "Executive King Suite", amenities: ["Pool", "Spa", "Free Wi-Fi", "Gym", "Breakfast"], lat: 18.9977, lng: 72.8305, cancellation: "Free cancellation until 24h prior" },
    offers: [
      { provider: "booking", base: 6800, fees: 520, taxes: 1318, discount: 600, availability: "2 suites left", status: "VERIFIED", conditions: "Free cancellation · lounge access", freshness: "Checked 11m ago" },
      { provider: "makemytrip", base: 6650, fees: 580, taxes: 1301, discount: 700, availability: "2 suites left", status: "VERIFIED", conditions: "Corporate discount eligible", freshness: "Checked 9m ago" },
      { provider: "agoda", base: 6500, fees: 610, taxes: 1280, discount: 250, availability: "1 suite left", status: "ESTIMATED", conditions: "Strict 7-day cancellation", freshness: "Checked 25m ago" },
    ],
  },
  {
    slug: "connaught-design-stay-delhi",
    category: "STAYS",
    citySlug: "delhi",
    title: "Central Pavilion Hotel",
    subtitle: "Connaught Place, New Delhi · 4-star",
    description: "Clean modern architecture minutes from central metro lines, featuring a calm lounge lobby and soundproofed rooms.",
    imageUrl: "/images/stays/hotel-lobby.jpg",
    imageAlt: "Representative photograph of a minimalist hotel lobby and lounge",
    rating: 4.5,
    reviewCount: 1340,
    dietary: "NONE",
    tags: ["delhi", "metro", "central", "wifi", "value"],
    attributes: { area: "Connaught Place, Delhi", roomType: "Premier Double Room", amenities: ["Free Wi-Fi", "Metro Nearby", "Breakfast", "AC"], lat: 28.6315, lng: 77.2167, cancellation: "Free cancellation until 48h prior" },
    offers: [
      { provider: "direct-hotel", base: 3800, fees: 0, taxes: 456, discount: 250, availability: "4 rooms left", status: "VERIFIED", conditions: "Flexible early check-in subject to room", freshness: "Checked 20m ago" },
      { provider: "booking", base: 3950, fees: 240, taxes: 503, discount: 200, availability: "4 rooms left", status: "VERIFIED", conditions: "Free cancellation until 48h prior", freshness: "Checked 12m ago" },
    ],
  },
  {
    slug: "north-goa-marble-retreat",
    category: "STAYS",
    citySlug: "goa",
    title: "Anjuna Limestone Hotel",
    subtitle: "Anjuna, North Goa · Design stay",
    description: "Contemporary coastal hotel with minimalist stone interiors, rain-shower marble bathrooms, and quiet work corners.",
    imageUrl: "/images/stays/hotel-bathroom.jpg",
    imageAlt: "Representative photograph of a modern marble hotel bathroom",
    rating: 4.6,
    reviewCount: 640,
    dietary: "NONE",
    tags: ["goa", "design", "luxury", "wifi", "free cancellation"],
    attributes: { area: "Anjuna, Goa", roomType: "Garden Terrace Room", amenities: ["Pool", "Free Wi-Fi", "AC", "Parking"], lat: 15.5736, lng: 73.7413, cancellation: "Free cancellation until 72h prior" },
    offers: [
      { provider: "booking", base: 4650, fees: 310, taxes: 595, discount: 300, availability: "3 rooms left", status: "VERIFIED", conditions: "Free cancellation · pool access", freshness: "Checked 14m ago" },
      { provider: "direct-hotel", base: 4500, fees: 0, taxes: 540, discount: 200, availability: "3 rooms left", status: "VERIFIED", conditions: "Pay 50% now, balance at check-in", freshness: "Checked 26m ago" },
    ],
  },

  // ============ TRAVEL (Flights, Trains, Intercity Coaches) ============
  {
    slug: "blr-goi-indigo-flight",
    category: "TRAVEL",
    citySlug: "goa",
    title: "Bengaluru (BLR) → Goa (GOI) · Nonstop",
    subtitle: "Flight · 6E-427 · Morning departure",
    description: "Direct Airbus A320 flight to Dabolim Airport with 7 kg cabin and 15 kg check-in baggage allowance.",
    imageUrl: "/images/travel/commercial-flight.jpg",
    imageAlt: "Representative photograph of a commercial passenger airplane taking off",
    rating: 4.5,
    reviewCount: 3120,
    dietary: "NONE",
    tags: ["flight", "goa", "bengaluru", "nonstop", "fastest"],
    attributes: { mode: "FLIGHT", origin: "bengaluru", destination: "goa", departureTime: "07:15", arrivalTime: "08:30", transfers: 0, baggage: "15 kg check-in + 7 kg cabin" },
    offers: [
      { provider: "indigo", base: 2680, fees: 390, taxes: 312, discount: 180, durationMins: 75, availability: "9 seats left", status: "VERIFIED", conditions: "Date change ₹2,999; 15 kg bag", freshness: "Checked 7m ago" },
      { provider: "makemytrip", base: 2740, fees: 420, taxes: 320, discount: 350, durationMins: 75, availability: "9 seats left", status: "VERIFIED", conditions: "Bank coupon applied at checkout", freshness: "Checked 9m ago" },
    ],
  },
  {
    slug: "blr-goi-aix-flight",
    category: "TRAVEL",
    citySlug: "goa",
    title: "Bengaluru (BLR) → Goa (GOX) · Nonstop",
    subtitle: "Flight · IX-1128 · Midday departure",
    description: "Direct flight into Manohar International Airport (Mopa), closer to North Goa beaches.",
    imageUrl: "/images/travel/airport-terminal.jpg",
    imageAlt: "Representative photograph of a modern airport terminal concourse",
    rating: 4.2,
    reviewCount: 1580,
    dietary: "NONE",
    tags: ["flight", "goa", "bengaluru", "nonstop", "mopa"],
    attributes: { mode: "FLIGHT", origin: "bengaluru", destination: "goa", departureTime: "11:40", arrivalTime: "12:55", transfers: 0, baggage: "15 kg check-in + 7 kg cabin" },
    offers: [
      { provider: "air-india-express", base: 2450, fees: 360, taxes: 288, discount: 120, durationMins: 75, availability: "6 seats left", status: "VERIFIED", conditions: "Value saver fare · seat extra", freshness: "Checked 11m ago" },
      { provider: "indigo", base: 2820, fees: 390, taxes: 325, discount: 150, durationMins: 75, availability: "11 seats left", status: "VERIFIED", conditions: "Flexible change add-on available", freshness: "Checked 8m ago" },
    ],
  },
  {
    slug: "blr-goa-sleeper-coach",
    category: "TRAVEL",
    citySlug: "goa",
    title: "Bengaluru → Panaji · AC Multi-Axle Sleeper",
    subtitle: "Bus · Overnight Volvo 9600",
    description: "Comfortable overnight AC sleeper coach with USB charging, clean linen, and central Panaji drop-off.",
    imageUrl: "/images/travel/luxury-coach-bus.jpg",
    imageAlt: "Representative photograph of a modern intercity AC coach bus",
    rating: 4.3,
    reviewCount: 2240,
    dietary: "NONE",
    tags: ["bus", "goa", "bengaluru", "sleeper", "overnight", "cheap"],
    attributes: { mode: "BUS", origin: "bengaluru", destination: "goa", departureTime: "21:30", arrivalTime: "07:45", transfers: 0, boarding: "Majestic / Yeshwantpur" },
    offers: [
      { provider: "redbus", base: 1180, fees: 60, taxes: 62, discount: 100, durationMins: 615, availability: "7 berths left", status: "VERIFIED", conditions: "Free cancellation up to 12h prior", freshness: "Checked 12m ago" },
      { provider: "abhibus", base: 1150, fees: 55, taxes: 60, discount: 120, durationMins: 625, availability: "5 berths left", status: "ESTIMATED", conditions: "Coupon subject to first booking", freshness: "Checked 19m ago" },
    ],
  },
  {
    slug: "blr-goa-express-train",
    category: "TRAVEL",
    citySlug: "goa",
    title: "Yeshwantpur → Madgaon Express (3A)",
    subtitle: "Train · 17316 · Overnight AC 3-Tier",
    description: "Reliable scenic rail route through the Western Ghats arriving directly at Madgaon Junction.",
    imageUrl: "/images/travel/express-train.jpg",
    imageAlt: "Representative photograph of a modern intercity express passenger train",
    rating: 4.6,
    reviewCount: 4180,
    dietary: "NONE",
    tags: ["train", "goa", "bengaluru", "rail", "cheap", "scenic"],
    attributes: { mode: "TRAIN", origin: "bengaluru", destination: "goa", departureTime: "20:00", arrivalTime: "09:10", transfers: 0, class: "AC 3-Tier (3A)" },
    offers: [
      { provider: "irctc", base: 985, fees: 35, taxes: 51, discount: 0, durationMins: 790, availability: "RAC / Available 14", status: "VERIFIED", conditions: "Official tariff · low cancel fee", freshness: "Checked 5m ago" },
    ],
  },
  {
    slug: "del-jpr-vande-bharat",
    category: "TRAVEL",
    citySlug: "jaipur",
    title: "Delhi → Jaipur · Express Chair Car",
    subtitle: "Train · 20978 · High-speed morning link",
    description: "Fast, comfortable rail journey linking New Delhi and Jaipur Junction in under 4 hours with onboard catering.",
    imageUrl: "/images/travel/railway-station.jpg",
    imageAlt: "Representative photograph of a modern railway station platform",
    rating: 4.8,
    reviewCount: 5340,
    dietary: "NONE",
    tags: ["train", "jaipur", "delhi", "express", "morning"],
    attributes: { mode: "TRAIN", origin: "delhi", destination: "jaipur", departureTime: "06:10", arrivalTime: "10:05", transfers: 0, class: "AC Chair Car (CC)" },
    offers: [
      { provider: "irctc", base: 860, fees: 30, taxes: 45, discount: 0, durationMins: 235, availability: "Available 42 seats", status: "VERIFIED", conditions: "Catering optional; easy refund", freshness: "Checked 4m ago" },
    ],
  },
  {
    slug: "bom-goi-morning-flight",
    category: "TRAVEL",
    citySlug: "goa",
    title: "Mumbai (BOM) → Goa (GOI) · Nonstop",
    subtitle: "Flight · 6E-5312 · Quick coastal hop",
    description: "Frequent 1h 15m morning flight connecting Mumbai Terminal 2 to Goa with full check-in allowance.",
    imageUrl: "/images/travel/goa-beach.jpg",
    imageAlt: "Representative photograph of Goa coastline and ocean",
    rating: 4.5,
    reviewCount: 2890,
    dietary: "NONE",
    tags: ["flight", "goa", "mumbai", "nonstop"],
    attributes: { mode: "FLIGHT", origin: "mumbai", destination: "goa", departureTime: "08:05", arrivalTime: "09:20", transfers: 0, baggage: "15 kg check-in + 7 kg cabin" },
    offers: [
      { provider: "indigo", base: 2350, fees: 360, taxes: 278, discount: 150, durationMins: 75, availability: "8 seats left", status: "VERIFIED", conditions: "Standard cabin + 15 kg bag", freshness: "Checked 6m ago" },
      { provider: "air-india-express", base: 2190, fees: 350, taxes: 262, discount: 100, durationMins: 75, availability: "4 seats left", status: "VERIFIED", conditions: "Saver fare; seat selection extra", freshness: "Checked 10m ago" },
    ],
  },

  // ============ GROCERIES (6 staple bundles) ============
  {
    slug: "fresh-organic-vegetable-basket",
    category: "GROCERIES",
    citySlug: "bengaluru",
    title: "Daily Fresh Vegetables Basket (3 kg)",
    subtitle: "Tomatoes, onions, potatoes, capsicum & spinach",
    description: "Farm-sourced everyday cooking essentials handpicked each morning and delivered chilled.",
    imageUrl: "/images/groceries/fresh-vegetables.jpg",
    imageAlt: "Representative photograph of assorted fresh vegetables in a market basket",
    rating: 4.6,
    reviewCount: 2450,
    dietary: "VEGAN",
    tags: ["vegetables", "fresh", "daily", "vegan", "groceries"],
    attributes: { unit: "3 kg combo", shelfLife: "4–6 days", categoryGroup: "Produce" },
    offers: [
      { provider: "bigbasket", base: 185, fees: 0, taxes: 0, discount: 25, etaMins: 180, availability: "Next morning slot", status: "VERIFIED", conditions: "Free delivery above ₹500", freshness: "Checked 15m ago" },
      { provider: "blinkit", base: 205, fees: 15, taxes: 0, discount: 15, etaMins: 12, availability: "In stock", status: "VERIFIED", conditions: "12-minute express doorstep drop", freshness: "Checked 3m ago" },
      { provider: "zepto", base: 200, fees: 19, taxes: 0, discount: 20, etaMins: 14, availability: "In stock", status: "VERIFIED", conditions: "Small handling fee applied", freshness: "Checked 4m ago" },
    ],
  },
  {
    slug: "seasonal-fruits-pack",
    category: "GROCERIES",
    citySlug: "bengaluru",
    title: "Seasonal Fruit Assortment (2 kg)",
    subtitle: "Apples, bananas, sweet lime & papaya",
    description: "Naturally ripened daily fruit mix packed in breathable recycled crates.",
    imageUrl: "/images/groceries/fresh-fruits.jpg",
    imageAlt: "Representative photograph of fresh fruits displayed at a market",
    rating: 4.5,
    reviewCount: 1620,
    dietary: "VEGAN",
    tags: ["fruits", "fresh", "healthy", "breakfast", "groceries"],
    attributes: { unit: "2 kg pack", shelfLife: "5 days", categoryGroup: "Produce" },
    offers: [
      { provider: "bigbasket", base: 240, fees: 0, taxes: 0, discount: 30, etaMins: 180, availability: "Slot available", status: "VERIFIED", conditions: "Freshness replacement guarantee", freshness: "Checked 18m ago" },
      { provider: "instamart", base: 265, fees: 16, taxes: 0, discount: 20, etaMins: 15, availability: "In stock", status: "VERIFIED", conditions: "Express chilled delivery", freshness: "Checked 5m ago" },
      { provider: "blinkit", base: 270, fees: 15, taxes: 0, discount: 15, etaMins: 11, availability: "In stock", status: "VERIFIED", conditions: "11-minute delivery", freshness: "Checked 3m ago" },
    ],
  },
  {
    slug: "daily-milk-eggs-pack",
    category: "GROCERIES",
    citySlug: "mumbai",
    title: "A2 Toned Milk (1L) & Free-Range Eggs (12)",
    subtitle: "Morning breakfast dairy bundle",
    description: "Chilled pasteurized milk paired with farm-fresh brown eggs in cushioned cartons.",
    imageUrl: "/images/groceries/dairy-milk.jpg",
    imageAlt: "Representative photograph of fresh dairy milk and breakfast table",
    rating: 4.7,
    reviewCount: 3120,
    dietary: "NONE",
    tags: ["milk", "eggs", "dairy", "breakfast", "daily"],
    attributes: { unit: "1L + 12 eggs", shelfLife: "48h milk / 14d eggs", categoryGroup: "Dairy & Eggs" },
    offers: [
      { provider: "zepto", base: 192, fees: 12, taxes: 0, discount: 15, etaMins: 11, availability: "In stock", status: "VERIFIED", conditions: "Chilled insulated pouch", freshness: "Checked 3m ago" },
      { provider: "blinkit", base: 195, fees: 14, taxes: 0, discount: 10, etaMins: 13, availability: "In stock", status: "VERIFIED", conditions: "Instant replacement for cracked eggs", freshness: "Checked 4m ago" },
      { provider: "bigbasket", base: 180, fees: 0, taxes: 0, discount: 10, etaMins: 240, availability: "Morning slot", status: "VERIFIED", conditions: "Subscription saves extra 5%", freshness: "Checked 22m ago" },
    ],
  },
  {
    slug: "aged-basmati-dal-combo",
    category: "GROCERIES",
    citySlug: "delhi",
    title: "Aged Basmati Rice (5 kg) & Toor Dal (1 kg)",
    subtitle: "Monthly kitchen pantry staple combo",
    description: "Long-grain aged basmati paired with unpolished protein-rich toor dal.",
    imageUrl: "/images/groceries/pantry-grains.jpg",
    imageAlt: "Representative photograph of bowls of rice, lentils, and pantry grains",
    rating: 4.6,
    reviewCount: 2890,
    dietary: "VEGAN",
    tags: ["rice", "dal", "pantry", "grains", "bulk"],
    attributes: { unit: "6 kg pantry combo", shelfLife: "12 months", categoryGroup: "Staples" },
    offers: [
      { provider: "bigbasket", base: 740, fees: 0, taxes: 0, discount: 95, etaMins: 240, availability: "In stock", status: "VERIFIED", conditions: "Best bulk price per kg", freshness: "Checked 14m ago" },
      { provider: "instamart", base: 790, fees: 20, taxes: 0, discount: 60, etaMins: 16, availability: "In stock", status: "VERIFIED", conditions: "Heavy bag doorstep delivery", freshness: "Checked 6m ago" },
      { provider: "blinkit", base: 810, fees: 22, taxes: 0, discount: 55, etaMins: 13, availability: "In stock", status: "ESTIMATED", conditions: "Fastest instant restock", freshness: "Checked 8m ago" },
    ],
  },
  {
    slug: "sourdough-artisan-loaf",
    category: "GROCERIES",
    citySlug: "bengaluru",
    title: "Whole-Wheat Sourdough Loaf (400g)",
    subtitle: "Stone-baked daily bakery bread",
    description: "Long-fermented crusted loaf with zero added preservatives, sliced fresh on dispatch.",
    imageUrl: "/images/groceries/bakery-bread.jpg",
    imageAlt: "Representative photograph of a fresh artisan sourdough bread loaf",
    rating: 4.7,
    reviewCount: 940,
    dietary: "VEGAN",
    tags: ["bread", "bakery", "sourdough", "breakfast"],
    attributes: { unit: "400g loaf", shelfLife: "3 days", categoryGroup: "Bakery" },
    offers: [
      { provider: "zepto", base: 145, fees: 14, taxes: 0, discount: 10, etaMins: 12, availability: "Fresh batch", status: "VERIFIED", conditions: "Baked this morning", freshness: "Checked 4m ago" },
      { provider: "instamart", base: 150, fees: 15, taxes: 0, discount: 20, etaMins: 15, availability: "Fresh batch", status: "VERIFIED", conditions: "Paper kraft sleeve", freshness: "Checked 5m ago" },
    ],
  },
  {
    slug: "household-pantry-refill",
    category: "GROCERIES",
    citySlug: "mumbai",
    title: "Essential Cooking Oil & Spice Refill Pack",
    subtitle: "Cold-pressed groundnut oil 1L + whole spices",
    description: "Balanced monthly refill combining everyday cooking oil and sealed kitchen spices.",
    imageUrl: "/images/groceries/packaged-grocery.jpg",
    imageAlt: "Representative photograph of grocery store shelves and essentials",
    rating: 4.5,
    reviewCount: 1180,
    dietary: "VEGAN",
    tags: ["oil", "spices", "packaged", "grocery", "staples"],
    attributes: { unit: "1L oil + 400g spices", shelfLife: "9 months", categoryGroup: "Pantry" },
    offers: [
      { provider: "bigbasket", base: 520, fees: 0, taxes: 26, discount: 65, etaMins: 210, availability: "In stock", status: "VERIFIED", conditions: "Lowest monthly refill total", freshness: "Checked 19m ago" },
      { provider: "blinkit", base: 545, fees: 18, taxes: 27, discount: 40, etaMins: 14, availability: "In stock", status: "VERIFIED", conditions: "Express delivery", freshness: "Checked 5m ago" },
    ],
  },

  // ============ SHOPPING (6 realistic product categories) ============
  {
    slug: "anc-wireless-headphones",
    category: "SHOPPING",
    citySlug: "bengaluru",
    title: "Wireless Over-Ear ANC Headphones",
    subtitle: "35h battery · Multipoint Bluetooth 5.3",
    description: "Adaptive active noise cancellation, plush memory-foam earcups, and USB-C fast charge built for travel and deep work.",
    imageUrl: "/images/shopping/wireless-headphones.jpg",
    imageAlt: "Representative photograph of black wireless over-ear headphones on a desk",
    rating: 4.6,
    reviewCount: 4120,
    dietary: "NONE",
    tags: ["headphones", "audio", "wireless", "anc", "electronics"],
    attributes: { brand: "SoundCraft Pro", warranty: "1-year manufacturer warranty", weight: "252 g" },
    offers: [
      { provider: "amazon-in", base: 14990, fees: 0, taxes: 0, discount: 1500, etaMins: 1440, availability: "Prime 1-day", status: "VERIFIED", conditions: "GST included · 7-day replacement", freshness: "Checked 11m ago" },
      { provider: "flipkart", base: 14790, fees: 49, taxes: 0, discount: 1100, etaMins: 2880, availability: "In stock", status: "VERIFIED", conditions: "Open-box delivery verification", freshness: "Checked 15m ago" },
      { provider: "croma", base: 15490, fees: 0, taxes: 0, discount: 1000, etaMins: 180, availability: "Store pickup today", status: "VERIFIED", conditions: "Authorized retail invoice", freshness: "Checked 24m ago" },
    ],
  },
  {
    slug: "performance-running-shoes",
    category: "SHOPPING",
    citySlug: "mumbai",
    title: "Cushioned Road Running Shoes",
    subtitle: "Breathable knit · Neutral arch support",
    description: "Lightweight responsive foam midsole with durable high-grip rubber outsole designed for daily 5K–10K runs.",
    imageUrl: "/images/shopping/running-shoes.jpg",
    imageAlt: "Representative photograph of modern athletic running shoes",
    rating: 4.5,
    reviewCount: 2860,
    dietary: "NONE",
    tags: ["shoes", "running", "sneakers", "fitness", "apparel"],
    attributes: { brand: "StrideLab", warranty: "6-month sole warranty", drop: "8 mm" },
    offers: [
      { provider: "myntra", base: 5495, fees: 29, taxes: 0, discount: 850, etaMins: 2880, availability: "All sizes UK 6–11", status: "VERIFIED", conditions: "14-day hassle-free size exchange", freshness: "Checked 14m ago" },
      { provider: "amazon-in", base: 5299, fees: 0, taxes: 0, discount: 550, etaMins: 1440, availability: "In stock", status: "VERIFIED", conditions: "10-day return window", freshness: "Checked 10m ago" },
      { provider: "flipkart", base: 5199, fees: 40, taxes: 0, discount: 400, etaMins: 4320, availability: "Limited sizes", status: "ESTIMATED", conditions: "Check size availability at checkout", freshness: "Checked 26m ago" },
    ],
  },
  {
    slug: "ultrabook-laptop-14",
    category: "SHOPPING",
    citySlug: "bengaluru",
    title: "14\" Aluminum Ultrabook (16GB / 512GB)",
    subtitle: "2.8K matte display · 14h battery life",
    description: "Thin-and-light productivity laptop engineered for coding, travel, and bright indoor/outdoor readability.",
    imageUrl: "/images/shopping/laptop-workspace.jpg",
    imageAlt: "Representative photograph of a modern aluminum laptop on a wooden desk",
    rating: 4.7,
    reviewCount: 1740,
    dietary: "NONE",
    tags: ["laptop", "ultrabook", "work", "electronics", "computer"],
    attributes: { brand: "WorkCore", warranty: "1-year onsite warranty", weight: "1.28 kg" },
    offers: [
      { provider: "amazon-in", base: 74990, fees: 0, taxes: 0, discount: 4500, etaMins: 1440, availability: "In stock", status: "VERIFIED", conditions: "GST invoice + bank cashback", freshness: "Checked 9m ago" },
      { provider: "croma", base: 75490, fees: 0, taxes: 0, discount: 4000, etaMins: 240, availability: "Same-day pickup", status: "VERIFIED", conditions: "In-store setup assistance", freshness: "Checked 21m ago" },
      { provider: "flipkart", base: 74490, fees: 99, taxes: 0, discount: 3500, etaMins: 2880, availability: "In stock", status: "VERIFIED", conditions: "Open-box doorstep check", freshness: "Checked 16m ago" },
    ],
  },
  {
    slug: "smart-fitness-watch",
    category: "SHOPPING",
    citySlug: "delhi",
    title: "GPS Smart Fitness Watch (44mm)",
    subtitle: "AMOLED display · 10-day battery",
    description: "Dual-band GPS tracking, continuous heart-rate monitoring, sleep recovery scores, and 5 ATM water resistance.",
    imageUrl: "/images/shopping/smartwatch.jpg",
    imageAlt: "Representative photograph of a modern black smartwatch",
    rating: 4.5,
    reviewCount: 2180,
    dietary: "NONE",
    tags: ["smartwatch", "watch", "fitness", "gps", "electronics"],
    attributes: { brand: "PulseTrack", warranty: "1-year warranty", waterResistance: "5 ATM" },
    offers: [
      { provider: "amazon-in", base: 11999, fees: 0, taxes: 0, discount: 1200, etaMins: 1440, availability: "In stock", status: "VERIFIED", conditions: "7-day replacement", freshness: "Checked 12m ago" },
      { provider: "croma", base: 12299, fees: 0, taxes: 0, discount: 1400, etaMins: 180, availability: "Store stock ready", status: "VERIFIED", conditions: "Instant pickup + strap fit", freshness: "Checked 20m ago" },
    ],
  },
  {
    slug: "minimalist-travel-daypack",
    category: "SHOPPING",
    citySlug: "jaipur",
    title: "Weatherproof 28L Travel Daypack",
    subtitle: "Padded 16\" laptop sleeve · Cabin friendly",
    description: "Structured commuter and weekend backpack with clamshell opening, hidden passport pocket, and luggage pass-through.",
    imageUrl: "/images/shopping/travel-backpack.jpg",
    imageAlt: "Representative photograph of a minimalist travel backpack",
    rating: 4.6,
    reviewCount: 1450,
    dietary: "NONE",
    tags: ["backpack", "travel", "bag", "laptop", "daypack"],
    attributes: { brand: "NomadGear", warranty: "3-year zipper & seam warranty", volume: "28 L" },
    offers: [
      { provider: "myntra", base: 3499, fees: 29, taxes: 0, discount: 550, etaMins: 2880, availability: "In stock", status: "VERIFIED", conditions: "14-day easy return", freshness: "Checked 14m ago" },
      { provider: "amazon-in", base: 3399, fees: 0, taxes: 0, discount: 350, etaMins: 1440, availability: "In stock", status: "VERIFIED", conditions: "Prime next-day delivery", freshness: "Checked 11m ago" },
    ],
  },
  {
    slug: "home-espresso-coffee-maker",
    category: "SHOPPING",
    citySlug: "bengaluru",
    title: "Compact Espresso & Frother Machine",
    subtitle: "15-bar pump · Stainless steel body",
    description: "Precision thermal block heating for cafe-style espresso shots and micro-foam lattes on compact kitchen counters.",
    imageUrl: "/images/shopping/coffee-maker.jpg",
    imageAlt: "Representative photograph of a home espresso coffee machine on a kitchen counter",
    rating: 4.6,
    reviewCount: 890,
    dietary: "NONE",
    tags: ["coffee maker", "espresso", "kitchen", "appliance"],
    attributes: { brand: "BrewLine", warranty: "2-year motor warranty", pressure: "15 bar" },
    offers: [
      { provider: "amazon-in", base: 12990, fees: 0, taxes: 0, discount: 1500, etaMins: 2880, availability: "In stock", status: "VERIFIED", conditions: "Free demo setup call", freshness: "Checked 13m ago" },
      { provider: "croma", base: 13490, fees: 0, taxes: 0, discount: 1200, etaMins: 240, availability: "Store pickup", status: "VERIFIED", conditions: "Extended care optional", freshness: "Checked 24m ago" },
    ],
  },
];

async function main() {
  const ifEmpty = process.argv.includes("--if-empty");
  if (ifEmpty) {
    const existingCount = await prisma.catalogItem.count();
    if (existingCount > 0) {
      console.log(`Seed skipped (--if-empty): ${existingCount} catalog items already exist.`);
      return;
    }
  }

  console.log("Seeding WorthIt PostgreSQL database...");

  for (const city of CITIES) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      update: city,
      create: city,
    });
  }

  const providerMap = new Map<string, string>();
  for (const p of PROVIDERS) {
    const saved = await prisma.provider.upsert({
      where: { slug: p.slug },
      update: p,
      create: p,
    });
    providerMap.set(p.slug, saved.id);
  }

  for (const item of ITEMS) {
    const savedItem = await prisma.catalogItem.upsert({
      where: { slug: item.slug },
      update: {
        category: item.category,
        citySlug: item.citySlug,
        title: item.title,
        subtitle: item.subtitle,
        description: item.description,
        imageUrl: item.imageUrl,
        imageAlt: item.imageAlt,
        isRepresentativeImage: true,
        rating: item.rating,
        reviewCount: item.reviewCount,
        dietary: item.dietary,
        tags: item.tags,
        attributes: item.attributes as unknown as object,
        isActive: true,
      },
      create: {
        slug: item.slug,
        category: item.category,
        citySlug: item.citySlug,
        title: item.title,
        subtitle: item.subtitle,
        description: item.description,
        imageUrl: item.imageUrl,
        imageAlt: item.imageAlt,
        isRepresentativeImage: true,
        rating: item.rating,
        reviewCount: item.reviewCount,
        dietary: item.dietary,
        tags: item.tags,
        attributes: item.attributes as unknown as object,
        isActive: true,
      },
    });

    // Replace offers cleanly per seeded item so seed is idempotent
    await prisma.offer.deleteMany({ where: { catalogItemId: savedItem.id } });
    for (const o of item.offers) {
      const providerId = providerMap.get(o.provider);
      if (!providerId) continue;
      const finalPrice = Math.max(0, Math.round(o.base + o.fees + o.taxes - o.discount));
      await prisma.offer.create({
        data: {
          catalogItemId: savedItem.id,
          providerId,
          basePrice: o.base,
          fees: o.fees,
          taxes: o.taxes,
          discount: o.discount,
          finalPrice,
          currency: "INR",
          etaMins: o.etaMins ?? null,
          durationMins: o.durationMins ?? null,
          availability: o.availability,
          priceStatus: o.status,
          serviceConditions: o.conditions,
          freshnessLabel: o.freshness,
          lastVerifiedAt: new Date(),
        },
      });
    }
  }

  // Create one clearly documented demo user (no fake savings/testimonials attached!)
  const demoHash = await bcrypt.hash("WorthItDemo123!", 10);
  await prisma.user.upsert({
    where: { email: "demo@worthit.app" },
    update: {},
    create: {
      email: "demo@worthit.app",
      name: "Demo Member",
      passwordHash: demoHash,
      defaultCity: "bengaluru",
      currency: "INR",
      preferences: { price: 38, speed: 20, rating: 27, convenience: 15 },
    },
  });

  console.log(`Seeded ${CITIES.length} cities, ${PROVIDERS.length} providers, ${ITEMS.length} listings.`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
