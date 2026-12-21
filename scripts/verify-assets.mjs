import fs from "node:fs";
import path from "node:path";

const filesToScan = ["prisma/seed.ts", "components/HeroSearch.tsx", "components/HomeClient.tsx", "components/SmartPlannerClient.tsx"];
const refs = new Set();
for (const f of filesToScan) {
  const txt = fs.readFileSync(f, "utf8");
  for (const m of txt.matchAll(/\/images\/[a-z0-9\-/]+\.(?:jpg|jpeg|png|webp)/gi)) {
    refs.add(m[0]);
  }
}

const missing = [];
for (const r of [...refs].sort()) {
  const p = path.join("public", r);
  if (!fs.existsSync(p) || fs.statSync(p).size < 10000) {
    missing.push(r);
  }
}

console.log(`Total unique /images/* references: ${refs.size}`);
console.log(`Missing or <10KB: ${missing.length}`);
for (const m of missing) console.log("  MISSING:", m);
