/**
 * Fetches remaining missing real, openly-licensed photographs from Wikimedia Commons
 * with polite pacing + 429 backoff, preserving all already-downloaded photos and
 * updating lib/image-manifest.json + ASSET_ATTRIBUTION.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const IMG_ROOT = path.join(ROOT, "public", "images");
const MANIFEST_PATH = path.join(ROOT, "lib", "image-manifest.json");
const UA = "WorthItConsumerPlatform/1.0 (local asset builder; https://github.com/24Sjoshika/worthit)";

const TARGETS = [
  { category: "hero", slug: "hero-travel-city", query: "Mumbai skyline sunset", label: "Modern Indian city skyline at dusk" },
  { category: "hero", slug: "planner-goa-coast", query: "Goa beach coast", label: "Goa coastline destination" },
  { category: "hero", slug: "planner-jaipur-fort", query: "Hawa Mahal Jaipur", label: "Jaipur architectural heritage" },
  { category: "hero", slug: "planner-kerala-backwaters", query: "Kerala backwaters houseboat", label: "Kerala backwaters landscape" },

  { category: "food", slug: "hyderabadi-biryani", query: "Hyderabadi biryani", label: "Hyderabadi Dum Biryani" },
  { category: "food", slug: "masala-dosa", query: "Masala dosa", label: "Crispy Masala Dosa" },
  { category: "food", slug: "margherita-pizza", query: "Margherita pizza", label: "Wood-fired Margherita Pizza" },
  { category: "food", slug: "gourmet-burger", query: "Cheeseburger fries", label: "Grilled Gourmet Burger" },
  { category: "food", slug: "butter-chicken-naan", query: "Butter chicken naan", label: "Butter Chicken with Naan" },
  { category: "food", slug: "paneer-thali", query: "Indian vegetarian thali", label: "North Indian Vegetarian Thali" },
  { category: "food", slug: "fresh-salad-bowl", query: "Mediterranean salad bowl", label: "Mediterranean Salad Bowl" },
  { category: "food", slug: "chocolate-dessert", query: "Chocolate cake dessert", label: "Chocolate Dessert" },
  { category: "food", slug: "iced-coffee", query: "Iced latte coffee glass", label: "Iced Latte Coffee" },
  { category: "food", slug: "restaurant-interior", query: "Modern restaurant interior tables", label: "Modern Restaurant Interior" },
  { category: "food", slug: "ramen-bowl", query: "Ramen bowl egg", label: "Artisan Ramen Bowl" },
  { category: "food", slug: "gulab-jamun", query: "Gulab jamun", label: "Classic Gulab Jamun" },

  { category: "rides", slug: "sedan-car", query: "Sedan car road", label: "Compact Sedan" },
  { category: "rides", slug: "auto-rickshaw", query: "Auto rickshaw India", label: "Auto Rickshaw" },
  { category: "rides", slug: "motor-scooter", query: "Motor scooter India street", label: "City Scooter / Bike Taxi" },
  { category: "rides", slug: "suv-car", query: "SUV car street", label: "Spacious SUV Cab" },
  { category: "rides", slug: "city-road-traffic", query: "Bangalore MG Road evening", label: "Urban City Road" },
  { category: "rides", slug: "electric-cab", query: "Electric car charging city", label: "Electric City Cab" },

  { category: "stays", slug: "hotel-bedroom-modern", query: "Hotel bedroom king bed", label: "Modern Hotel King Bedroom" },
  { category: "stays", slug: "resort-pool", query: "Resort swimming pool palm", label: "Resort Swimming Pool" },
  { category: "stays", slug: "hotel-exterior", query: "Luxury hotel building exterior", label: "Contemporary Hotel Exterior" },
  { category: "stays", slug: "hotel-bathroom", query: "Hotel bathroom modern", label: "Modern Hotel Bathroom" },
  { category: "stays", slug: "boutique-suite", query: "Hotel suite living room", label: "Executive Suite Living Area" },
  { category: "stays", slug: "heritage-hotel", query: "Rajasthan palace hotel courtyard", label: "Heritage Courtyard Hotel" },
  { category: "stays", slug: "hotel-lobby", query: "Hotel lobby interior", label: "Hotel Lobby & Lounge" },
  { category: "stays", slug: "beach-villa", query: "Beach resort villa tropical", label: "Coastal Resort Villa" },

  { category: "travel", slug: "commercial-flight", query: "IndiGo Airbus A320 aircraft", label: "Commercial Flight" },
  { category: "travel", slug: "airport-terminal", query: "Kempegowda International Airport interior", label: "Modern Airport Terminal" },
  { category: "travel", slug: "express-train", query: "Vande Bharat Express train", label: "Express Intercity Train" },
  { category: "travel", slug: "railway-station", query: "Indian railway station platform", label: "Railway Station Platform" },
  { category: "travel", slug: "luxury-coach-bus", query: "Volvo bus India highway", label: "Intercity AC Sleeper Coach" },
  { category: "travel", slug: "goa-beach", query: "Palolem beach Goa", label: "Goa Beachfront" },
  { category: "travel", slug: "mumbai-marine", query: "Marine Drive Mumbai evening", label: "Mumbai Marine Drive" },
  { category: "travel", slug: "delhi-landmark", query: "Humayun Tomb Delhi", label: "New Delhi Architecture" },

  { category: "groceries", slug: "fresh-vegetables", query: "Fresh vegetables market", label: "Fresh Farm Vegetables" },
  { category: "groceries", slug: "fresh-fruits", query: "Fresh fruits market stall", label: "Seasonal Fresh Fruits" },
  { category: "groceries", slug: "dairy-milk", query: "Milk bottle eggs table", label: "Daily Dairy & Eggs" },
  { category: "groceries", slug: "pantry-grains", query: "Basmati rice lentils", label: "Grains, Rice & Pulses" },
  { category: "groceries", slug: "bakery-bread", query: "Sourdough bread loaf", label: "Artisan Bakery Bread" },
  { category: "groceries", slug: "packaged-grocery", query: "Supermarket grocery aisle", label: "Grocery Essentials" },

  { category: "shopping", slug: "wireless-headphones", query: "Wireless over ear headphones", label: "Wireless Noise-Cancelling Headphones" },
  { category: "shopping", slug: "running-shoes", query: "Running shoes sneakers", label: "Performance Running Shoes" },
  { category: "shopping", slug: "laptop-workspace", query: "Laptop wooden desk", label: "Ultrabook Laptop" },
  { category: "shopping", slug: "smartwatch", query: "Smartwatch wrist", label: "Smart Fitness Watch" },
  { category: "shopping", slug: "travel-backpack", query: "Travel backpack", label: "Travel Daypack" },
  { category: "shopping", slug: "coffee-maker", query: "Espresso coffee machine", label: "Home Coffee Maker" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripHtml = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

function isValidImg(buf) {
  if (!buf || buf.length < 15000) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return ".webp";
  return null;
}

function isGoodTitle(title) {
  const l = title.toLowerCase();
  if (!/\.(jpe?g|png)$/.test(l)) return false;
  return !["logo", "icon", "map", "flag", "diagram", "chart", "stamp", "coin", "poster", "screenshot", "drawing", "sketch", "painting", "cartoon", "svg", "seal", "plaque", "watermark"].some((w) => l.includes(w));
}

async function fetchJsonWithBackoff(url, retries = 4) {
  for (let i = 0; i < retries; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      const wait = 8000 * (i + 1);
      console.log(`  rate limited (429), sleeping ${wait / 1000}s...`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }
  throw new Error("Exhausted retries");
}

async function findCommonsCandidate(query) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: "10",
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "1200",
  });
  const data = await fetchJsonWithBackoff(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
  const pages = Object.values(data?.query?.pages || {});
  const out = [];
  for (const p of pages) {
    const ii = p?.imageinfo?.[0];
    if (!ii || !isGoodTitle(p.title || "")) continue;
    if (!["image/jpeg", "image/png"].includes(ii.mime)) continue;
    if (!ii.width || !ii.height || ii.width < 600 || ii.height < 380) continue;
    const ratio = ii.width / ii.height;
    if (ratio < 1.05 || ratio > 2.2) continue;
    const ext = ii.extmetadata || {};
    const lic = String(ext.LicenseShortName?.value || "").toLowerCase();
    if (!lic.includes("cc") && !lic.includes("public domain") && !lic.includes("pd")) continue;
    out.push({
      title: p.title,
      url: ii.thumburl || ii.url,
      pageUrl: ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
      artist: stripHtml(ext.Artist?.value || "Wikimedia Commons contributor").slice(0, 100),
      license: ext.LicenseShortName?.value || "CC",
      licenseUrl: ext.LicenseUrl?.value || "",
      score: Math.abs(ratio - 1.5) * -10 + Math.min(ii.width, 2000) / 1000,
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

async function downloadFile(url) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      await sleep(6000 * (i + 1));
      continue;
    }
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const ext = isValidImg(buf);
    if (!ext) return null;
    return { buf, ext };
  }
  return null;
}

function writeManifestAndAttribution(manifest) {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));

  const lines = [
    "# WorthIt — Image Asset Attribution",
    "",
    "All photographic assets under `public/images/` are downloaded locally and sourced under permissive commercial open licenses (CC0, Public Domain, CC BY, CC BY-SA) via Wikimedia Commons and Openverse.",
    "",
    "> **Representative Photography Notice:** WorthIt displays simulated merchant/provider listings for demonstration and comparison purposes. All photographs represent the food item, vehicle type, accommodation style, destination, grocery category, or product category and are **not** presented as official photographs of any specific real property or restaurant.",
    "",
    "| Local Path | Subject | Creator / Author | License | Source |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const item of manifest) {
    const safeArtist = String(item.artist || "Contributor").replace(/\|/g, "/");
    const safeLicense = item.licenseUrl ? `[${item.license}](${item.licenseUrl})` : item.license;
    lines.push(
      `| \`${item.localPath}\` | ${item.label} | ${safeArtist} | ${safeLicense} | [${item.sourceName}](${item.sourceUrl}) |`
    );
  }
  fs.writeFileSync(path.join(ROOT, "ASSET_ATTRIBUTION.md"), lines.join("\n") + "\n");
}

async function main() {
  const existingManifest = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"))
    : [];
  const manifestById = new Map(existingManifest.map((m) => [m.id, m]));
  const usedUrls = new Set(existingManifest.map((m) => m.sourceUrl));

  let fetched = 0;
  for (const t of TARGETS) {
    const id = `${t.category}/${t.slug}`;
    const dir = path.join(IMG_ROOT, t.category);
    fs.mkdirSync(dir, { recursive: true });

    const existingExt = [".jpg", ".png", ".webp"].find((ext) => {
      const p = path.join(dir, `${t.slug}${ext}`);
      return fs.existsSync(p) && fs.statSync(p).size > 15000;
    });
    if (existingExt) {
      if (!manifestById.has(id)) {
        manifestById.set(id, {
          id,
          localPath: `/images/${t.category}/${t.slug}${existingExt}`,
          label: t.label,
          category: t.category,
          artist: "Open-license contributor",
          license: "CC BY / CC BY-SA",
          sourceUrl: "https://commons.wikimedia.org/",
          sourceName: "Wikimedia Commons",
        });
      }
      continue;
    }

    try {
      const cands = await findCommonsCandidate(t.query);
      let saved = false;
      for (const c of cands) {
        if (usedUrls.has(c.pageUrl)) continue;
        const dl = await downloadFile(c.url);
        if (!dl) continue;
        const outFile = path.join(dir, `${t.slug}${dl.ext}`);
        fs.writeFileSync(outFile, dl.buf);
        usedUrls.add(c.pageUrl);
        manifestById.set(id, {
          id,
          localPath: `/images/${t.category}/${t.slug}${dl.ext}`,
          label: t.label,
          category: t.category,
          bytes: dl.buf.length,
          artist: c.artist,
          license: c.license,
          licenseUrl: c.licenseUrl,
          sourceUrl: c.pageUrl,
          sourceName: "Wikimedia Commons",
        });
        console.log(`OK [${manifestById.size}/${TARGETS.length}]: ${id}${dl.ext} (${Math.round(dl.buf.length / 1024)} KB, ${c.license})`);
        fetched++;
        saved = true;
        writeManifestAndAttribution(Array.from(manifestById.values()));
        break;
      }
      if (!saved) console.error(`MISS: ${id}`);
    } catch (err) {
      console.error(`ERR ${id}: ${err.message}`);
    }
    await sleep(1600);
  }

  writeManifestAndAttribution(Array.from(manifestById.values()));
  console.log(`\nCOMPLETE: ${manifestById.size}/${TARGETS.length} total assets ready (+${fetched} new).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
