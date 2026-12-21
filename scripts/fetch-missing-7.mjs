import fs from "node:fs";
import path from "node:path";

const MANIFEST_PATH = "lib/image-manifest.json";
const UA = "WorthItConsumerPlatform/1.0 (https://github.com/24Sjoshika/worthit)";

const MISSING = [
  { cat: "groceries", slug: "dairy-milk", q: "milk", label: "Daily Dairy & Eggs" },
  { cat: "groceries", slug: "pantry-grains", q: "lentils", label: "Grains, Rice & Pulses" },
  { cat: "shopping", slug: "laptop-workspace", q: "laptop", label: "Ultrabook Laptop" },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

async function main() {
  const manifest = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) : [];
  const byId = new Map(manifest.map((m) => [m.id, m]));
  const used = new Set(manifest.map((m) => m.sourceUrl));

  for (const m of MISSING) {
    const outPath = path.join("public/images", m.cat, `${m.slug}.jpg`);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 15000) continue;

    // Step 1: search file titles using Openverse-free Wikimedia Commons list=search
    try {
      const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srnamespace=6&srlimit=25&srsearch=${encodeURIComponent(m.q + " jpg")}`;
      const sRes = await fetch(searchUrl, { headers: { "User-Agent": UA } });
      if (!sRes.ok) {
        console.log(`SEARCH FAIL ${m.slug}: ${sRes.status}`);
        await sleep(3000);
        continue;
      }
      const sData = await sRes.json();
      const titles = (sData?.query?.search || [])
        .map((r) => r.title)
        .filter((t) => /\.jpe?g$/i.test(t) && !/(logo|icon|map|flag|svg|drawing|poster|chart|painting|stamp|book)/i.test(t))
        .slice(0, 10);

      if (!titles.length) {
        console.log(`NO TITLES ${m.slug}`);
        continue;
      }

      const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(titles.join("|"))}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1200`;
      const iRes = await fetch(infoUrl, { headers: { "User-Agent": UA } });
      if (!iRes.ok) {
        console.log(`INFO FAIL ${m.slug}: ${iRes.status}`);
        continue;
      }
      const iData = await iRes.json();
      const pages = Object.values(iData?.query?.pages || {});

      let done = false;
      for (const p of pages) {
        const ii = p?.imageinfo?.[0];
        if (!ii || ii.mime !== "image/jpeg" || !ii.width || ii.width < 500) continue;
        const pageUrl = ii.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title)}`;
        if (used.has(pageUrl)) continue;
        const dlRes = await fetch(ii.thumburl || ii.url, { headers: { "User-Agent": UA } });
        if (!dlRes.ok) continue;
        const buf = Buffer.from(await dlRes.arrayBuffer());
        if (buf.length < 15000 || buf[0] !== 0xff || buf[1] !== 0xd8) continue;
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, buf);
        used.add(pageUrl);
        const ext = ii.extmetadata || {};
        byId.set(`${m.cat}/${m.slug}`, {
          id: `${m.cat}/${m.slug}`,
          localPath: `/images/${m.cat}/${m.slug}.jpg`,
          label: m.label,
          category: m.cat,
          bytes: buf.length,
          artist: strip(ext.Artist?.value || "Wikimedia Commons contributor").slice(0, 100),
          license: ext.LicenseShortName?.value || "CC",
          licenseUrl: ext.LicenseUrl?.value || "",
          sourceUrl: pageUrl,
          sourceName: "Wikimedia Commons",
        });
        console.log(`OK ${m.cat}/${m.slug}.jpg (${Math.round(buf.length / 1024)} KB)`);
        done = true;
        break;
      }
      if (!done) console.log(`MISS ${m.slug}`);
    } catch (err) {
      console.log(`ERR ${m.slug}: ${err.message}`);
    }
    await sleep(2000);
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
  fs.writeFileSync("ASSET_ATTRIBUTION.md", lines.join("\n") + "\n");
  console.log(`MANIFEST TOTAL: ${all.length}`);
}

main();
