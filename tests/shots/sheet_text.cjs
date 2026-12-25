// node tests/shots/sheet_text.cjs [langs]
// The template sheet in each newer language: no "{…}" slot is left unfilled on any card, and the
// occasion line reads with its article in Spanish and German ("La boda de", "Zur Hochzeit von").
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3100";
const langs = (process.argv[2] || "gu,ta,kn,te,ml,bn,pa,es,es-MX,de").split(",");
const WANT = { es: "La boda de", "es-MX": "La boda de", de: "Zur Hochzeit von" };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const bad = [];
  let cards = 0;
  for (const lang of langs) for (const set of ["doc", "classic"]) for (const text of ["usual", "long"]) {
    const q = new URLSearchParams({ lang, ...(text === "long" ? { text: "long" } : {}), ...(set === "classic" ? { set: "classic" } : {}) });
    await page.goto(`${BASE}/design/templates?${q}`, { waitUntil: "networkidle", timeout: 180000 });
    const got = await page.$$eval("ul.tsheet > li", (lis) => lis.map((li) => ({ n: li.querySelector("p b")?.textContent ?? "?", t: (li.querySelector(".gcard") || li).textContent || "" })));
    cards += got.length;
    if (!got.length) bad.push(`${lang} ${set} ${text}: no cards`);
    for (const c of got) {
      const slot = c.t.match(/\{[^}]*\}/);
      if (slot) bad.push(`${lang} ${set} ${text} ${c.n}: unfilled ${slot[0]}`);
    }
    if (WANT[lang] && set === "doc" && text === "usual") {
      const hits = got.filter((c) => c.t.includes(WANT[lang])).map((c) => c.n);
      if (!hits.length) bad.push(`${lang}: no card says "${WANT[lang]}"`);
      else console.log(`${lang}: "${WANT[lang]}" on ${hits.join(", ")}`);
    }
  }
  await browser.close();
  console.log(`${cards} cards read in ${langs.length} languages`);
  if (bad.length) { console.log(bad.join("\n")); console.log(`FAILED (${bad.length})`); process.exit(1); }
  console.log("SHEET TEXT OK");
})().catch((e) => { console.error(e); process.exit(1); });
