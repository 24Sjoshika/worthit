/**
 * Second-pass fetcher using broader 1-3 word Commons queries to fill any remaining missing images.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const IMG_ROOT = path.join(ROOT, "public", "images");
const MANIFEST_PATH = path.join(ROOT, "lib", "image-manifest.json");
const UA = "WorthItConsumerPlatform/1.0 (local asset builder; https://github.com/24Sjoshika/worthit)";

const MISSING_OVERRIDES = [
  { category: "food", slug: "iced-coffee", queries: ["iced coffee", "cold coffee"], label: "Iced Latte Coffee" },
  { category: "rides", slug: "sedan-car", queries: ["Honda Civic sedan", "Toyota Camry sedan"], label: "Compact Sedan" },
  { category: "rides", slug: "motor-scooter", queries: ["Vespa scooter", "Honda Activa"], label: "City Scooter / Bike Taxi" },
  { category: "rides", slug: "city-road-traffic", queries: ["Bangalore road", "city highway night"], label: "Urban City Road" },
  { category: "stays", slug: "resort-pool", queries: ["swimming pool resort", "infinity pool hotel"], label: "Resort Swimming Pool" },
  { category: "stays", slug: "boutique-suite", queries: ["hotel suite", "hotel room sofa"], label: "Executive Suite Living Area" },
  { category: "stays", slug: "hotel-lobby", queries: ["hotel lobby", "hotel reception"], label: "Hotel Lobby & Lounge" },
  { category: "stays", slug: "beach-villa", queries: ["beach resort", "tropical resort"], label: "Coastal Resort Villa" },
  { category: "travel", slug: "airport-terminal", queries: ["airport terminal", "Bangalore airport"], label: "Modern Airport Terminal" },
  { category: "travel", slug: "railway-station", queries: ["train station platform", "railway platform"], label: "Railway Station Platform" },
  { category: "travel", slug: "luxury-coach-bus", queries: ["Volvo bus", "coach bus"], label: "Intercity AC Sleeper Coach" },
  { category: "travel", slug: "mumbai-marine", queries: ["Marine Drive Mumbai", "Mumbai bay"], label: "Mumbai Marine Drive" },
  { category: "travel", slug: "delhi-landmark", queries: ["Humayun Tomb", "India Gate"], label: "New Delhi Architecture" },
  { category: "groceries", slug: "fresh-vegetables", queries: ["vegetables market", "fresh vegetables"], label: "Fresh Farm Vegetables" },
  { category: "groceries", slug: "fresh-fruits", queries: ["fruits market", "fresh fruit"], label: "Seasonal Fresh Fruits" },
  { category: "groceries", slug: "dairy-milk", queries: ["milk bottle", "fresh eggs"], label: "Daily Dairy & Eggs" },
  { category: "groceries", slug: "pantry-grains", queries: ["lentils rice", "basmati rice"], label: "Grains, Rice & Pulses" },
  { category: "groceries", slug: "bakery-bread", queries: ["sourdough bread", "artisan bread"], label: "Artisan Bakery Bread" },
  { category: "shopping", slug: "laptop-workspace", queries: ["MacBook desk", "laptop computer"], label: "Ultrabook Laptop" },
  { category: "shopping", slug: "coffee-maker", queries: ["espresso machine", "coffee maker"], label: "Home Coffee Maker" },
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
  return !["logo", "icon", "map", "flag", "diagram", "chart", "stamp", "coin", "poster", "screenshot", "drawing", "sketch", "painting", "cartoon", "svg", "seal", "plaque", "watermark", "advert", "wiki"].some((w) => l.includes(w));
}

async function fetchJson(url) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      await sleep(7000 * (i + 1));
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }
  throw new Error("429 exhausted");
}

function writeOut(manifest) {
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
  const existing = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) : [];
  const byId = new Map(existing.map((m) => [m.id, m]));
  const used = new Set(existing.map((m) => m.sourceUrl));

  for (const t of MISSING_OVERRIDES) {
    const id = `${t.category}/${t.slug}`;
    const dir = path.join(IMG_ROOT, t.category);
    fs.mkdirSync(dir, { recursive: true });
    if ([".jpg", ".png", ".webp"].some((e) => fs.existsSync(path.join(dir, `${t.slug}${e}`)))) {
      continue;
    }

    let ok = false;
    for (const q of t.queries) {
      try {
        const params = new URLSearchParams({
          action: "query",
          format: "json",
          generator: "search",
          gsrnamespace: "6",
          gsrsearch: `${q} filetype:bitmap`,
          gsrlimit: "15",
          prop: "imageinfo",
          iiprop: "url|size|mime|extmetadata",
          iiurlwidth: "1200",
        });
        const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
        const pages = Object.values(data?.query?.pages || {});
        const cands = [];
        for (const p of pages) {
          const ii = p?.imageinfo?.[0];
          if (!ii || !isGoodTitle(p.title || "")) continue;
          if (!["image/jpeg", "image/png"].includes(ii.mime)) continue;
          if (!ii.width || !ii.height || ii.width < 500 || ii.height < 340) continue;
          const ratio = ii.width / ii.height;
          if (ratio < 0.95 || ratio > 2.3) continue;
          const ext = ii.extmetadata || {};
          const lic = String(ext.LicenseShortName?.value || "").toLowerCase();
          if (!lic.includes("cc") && !lic.includes("public domain") && !lic.includes("pd")) continue;
          cands.push({
            url: ii.thumburl || ii.url,
            pageUrl: ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`,
            artist: stripHtml(ext.Artist?.value || "Wikimedia Commons contributor").slice(0, 100),
            license: ext.LicenseShortName?.value || "CC",
            licenseUrl: ext.LicenseUrl?.value || "",
            score: Math.abs(ratio - 1.5) * -10 + Math.min(ii.width, 2000) / 1000,
          });
        }
        cands.sort((a, b) => b.score - a.score);
        for (const c of cands) {
          if (used.has(c.pageUrl)) continue;
          const res = await fetch(c.url, { headers: { "User-Agent": UA } });
          if (!res.ok) continue;
          const buf = Buffer.from(await res.arrayBuffer());
          const ext = isValidImg(buf);
          if (!ext) continue;
          fs.writeFileSync(path.join(dir, `${t.slug}${ext}`), buf);
          used.add(c.pageUrl);
          byId.set(id, {
            id,
            localPath: `/images/${t.category}/${t.slug}${ext}`,
            label: t.label,
            category: t.category,
            bytes: buf.length,
            artist: c.artist,
            license: c.license,
            licenseUrl: c.licenseUrl,
            sourceUrl: c.pageUrl,
            sourceName: "Wikimedia Commons",
          });
          console.log(`OK [${byId.size}/50]: ${id}${ext} (${Math.round(buf.length / 1024)} KB)`);
          writeOut(Array.from(byId.values()));
          ok = true;
          break;
        }
        if (ok) break;
      } catch (err) {
        console.warn(`WARN ${id} (${q}): ${err.message}`);
      }
      await sleep(1000);
    }
    if (!ok) console.error(`MISS: ${id}`);
    await sleep(1300);
  }
  writeOut(Array.from(byId.values()));
  console.log(`FINAL TOTAL: ${byId.size}/50`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
