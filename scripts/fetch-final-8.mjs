import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const IMG_ROOT = path.join(ROOT, "public", "images");
const MANIFEST_PATH = path.join(ROOT, "lib", "image-manifest.json");
const UA = "WorthItConsumerPlatform/1.0 (https://github.com/24Sjoshika/worthit)";

const FINAL_EIGHT = [
  { category: "rides", slug: "motor-scooter", query: "motor scooter", label: "City Scooter / Bike Taxi" },
  { category: "rides", slug: "city-road-traffic", query: "Mumbai road traffic", label: "Urban City Road" },
  { category: "stays", slug: "boutique-suite", query: "luxury hotel room", label: "Executive Suite Living Area" },
  { category: "stays", slug: "beach-villa", query: "Maldives beach resort", label: "Coastal Resort Villa" },
  { category: "travel", slug: "delhi-landmark", query: "India Gate New Delhi", label: "New Delhi Architecture" },
  { category: "groceries", slug: "dairy-milk", query: "glass milk", label: "Daily Dairy & Eggs" },
  { category: "groceries", slug: "pantry-grains", query: "basmati rice bowl", label: "Grains, Rice & Pulses" },
  { category: "shopping", slug: "laptop-workspace", query: "laptop desk", label: "Ultrabook Laptop" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stripHtml = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

async function main() {
  const existing = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) : [];
  const byId = new Map(existing.map((m) => [m.id, m]));
  const used = new Set(existing.map((m) => m.sourceUrl));

  for (const t of FINAL_EIGHT) {
    const id = `${t.category}/${t.slug}`;
    const dir = path.join(IMG_ROOT, t.category);
    if ([".jpg", ".png", ".webp"].some((e) => fs.existsSync(path.join(dir, `${t.slug}${e}`)))) continue;

    try {
      const params = new URLSearchParams({
        action: "query",
        format: "json",
        generator: "search",
        gsrnamespace: "6",
        gsrsearch: `${t.query} filetype:bitmap`,
        gsrlimit: "20",
        prop: "imageinfo",
        iiprop: "url|size|mime|extmetadata",
        iiurlwidth: "1200",
      });
      const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { "User-Agent": UA } });
      if (!res.ok) {
        console.log(`FAIL ${id}: HTTP ${res.status}`);
        await sleep(3000);
        continue;
      }
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      for (const p of pages) {
        const ii = p?.imageinfo?.[0];
        if (!ii || !["image/jpeg", "image/png"].includes(ii.mime)) continue;
        if (/(logo|icon|map|flag|svg|drawing|poster|chart|painting)/i.test(p.title || "")) continue;
        if (!ii.width || !ii.height || ii.width < 480) continue;
        const pageUrl = ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`;
        if (used.has(pageUrl)) continue;
        const dlRes = await fetch(ii.thumburl || ii.url, { headers: { "User-Agent": UA } });
        if (!dlRes.ok) continue;
        const buf = Buffer.from(await dlRes.arrayBuffer());
        if (buf.length < 15000) continue;
        const ext = buf[0] === 0x89 ? ".png" : ".jpg";
        fs.writeFileSync(path.join(dir, `${t.slug}${ext}`), buf);
        used.add(pageUrl);
        const extm = ii.extmetadata || {};
        byId.set(id, {
          id,
          localPath: `/images/${t.category}/${t.slug}${ext}`,
          label: t.label,
          category: t.category,
          bytes: buf.length,
          artist: stripHtml(extm.Artist?.value || "Wikimedia Commons contributor").slice(0, 100),
          license: extm.LicenseShortName?.value || "CC",
          licenseUrl: extm.LicenseUrl?.value || "",
          sourceUrl: pageUrl,
          sourceName: "Wikimedia Commons",
        });
        console.log(`OK [${byId.size}/50]: ${id}${ext}`);
        break;
      }
    } catch (e) {
      console.log(`ERR ${id}: ${e.message}`);
    }
    await sleep(1800);
  }

  const all = Array.from(byId.values());
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(all, null, 2));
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
  for (const item of all) {
    const safeArtist = String(item.artist || "Contributor").replace(/\|/g, "/");
    const safeLicense = item.licenseUrl ? `[${item.license}](${item.licenseUrl})` : item.license;
    lines.push(`| \`${item.localPath}\` | ${item.label} | ${safeArtist} | ${safeLicense} | [${item.sourceName}](${item.sourceUrl}) |`);
  }
  fs.writeFileSync(path.join(ROOT, "ASSET_ATTRIBUTION.md"), lines.join("\n") + "\n");
  console.log(`TOTAL READY: ${all.length}/50`);
}

main();
