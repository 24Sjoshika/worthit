const BASE = "https://worthit-gae9.onrender.com";

async function probe(label, path, opts = {}) {
  const t0 = Date.now();
  const res = await fetch(BASE + path, opts);
  const ms = Date.now() - t0;
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { label, path, status: res.status, ms, json, text, headers: res.headers };
}

async function main() {
  console.log("=== LIVE RENDER API & SECURITY AUDIT ===\n");

  const health = await probe("Health", "/api/health");
  console.log(`${health.status} (${health.ms}ms) ${health.label}:`, health.text);
  const secHeaders = {};
  for (const h of [
    "x-content-type-options",
    "x-frame-options",
    "strict-transport-security",
    "referrer-policy",
    "content-security-policy",
    "permissions-policy",
    "x-powered-by",
    "access-control-allow-origin",
  ]) {
    secHeaders[h] = health.headers.get(h);
  }
  console.log("  Security headers:", JSON.stringify(secHeaders));

  const endpoints = [
    ["Cities", "/api/cities"],
    ["Food (all)", "/api/catalog?category=FOOD&city=all"],
    ["Food (BLR cheapest+fastest)", "/api/catalog?category=FOOD&city=bengaluru&sort=cheapest,fastest"],
    ["Rides (all)", "/api/catalog?category=RIDES&city=all"],
    ["Stays (all)", "/api/catalog?category=STAYS&city=all"],
    ["Travel (all)", "/api/catalog?category=TRAVEL&city=all"],
    ["Groceries (all)", "/api/catalog?category=GROCERIES&city=all"],
    ["Shopping (all)", "/api/catalog?category=SHOPPING&city=all"],
  ];

  for (const [label, p] of endpoints) {
    const r = await probe(label, p);
    if (r.json?.items) {
      const first = r.json.items[0];
      console.log(
        `${r.status} (${r.ms}ms) ${label}: count=${r.json.total}, sortModes=${JSON.stringify(r.json.sortModes)}, first="${first?.title}" (${first?.bestOffer?.providerName} ₹${first?.bestOffer?.finalPrice}), dataSource=${r.json.dataSource?.mode ?? "n/a"}`
      );
    } else if (r.json?.cities) {
      console.log(`${r.status} (${r.ms}ms) ${label}: cities=${r.json.cities.length}`);
    } else {
      console.log(`${r.status} (${r.ms}ms) ${label}: ${r.text.slice(0, 140)}`);
    }
  }

  console.log("\n=== VALIDATION & ERROR-HANDLING PROBES ===");
  const badAuth = await probe("Bad login", "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "not-an-email", password: "" }),
  });
  console.log(`${badAuth.status} Bad login => ${badAuth.text}`);

  const badReg = await probe("Short pwd register", "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "X", email: "x@x.com", password: "123" }),
  });
  console.log(`${badReg.status} Short pwd register => ${badReg.text}`);

  const badPlan = await probe("Bad planner budget", "/api/planner/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ totalBudget: 100 }),
  });
  console.log(`${badPlan.status} Bad planner budget => ${badPlan.text.slice(0, 160)}`);

  const badCart = await probe("Bad cart patch", "/api/cart", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ catalogItemId: "", quantity: -5 }),
  });
  console.log(`${badCart.status} Bad cart patch => ${badCart.text}`);

  const badSaved = await probe("Missing saved delete param", "/api/saved", { method: "DELETE" });
  console.log(`${badSaved.status} Missing saved delete param => ${badSaved.text}`);

  const badMaxPrice = await probe("Non-numeric maxPrice", "/api/catalog?category=FOOD&maxPrice=abc");
  console.log(`${badMaxPrice.status} Non-numeric maxPrice => total=${badMaxPrice.json?.total}`);

  console.log("\n=== SSR PAGE STATUS CHECK ===");
  for (const page of ["/", "/explore", "/explore?category=FOOD", "/compare", "/planner", "/assistant", "/savings", "/saved", "/profile", "/attribution", "/nonexistent-route-xyz"]) {
    const r = await probe(page, page);
    console.log(`${r.status} (${r.ms}ms) GET ${page} (${r.text.length} bytes)`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
