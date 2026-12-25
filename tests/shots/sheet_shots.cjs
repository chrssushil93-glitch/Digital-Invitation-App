// node sheet_shots.cjs <outdir> [langs=en,hi,mr] [sets=doc,classic] [texts=usual,long]
// One PNG per card on /design/templates. The sheet's header is hidden so cards sit at the same place
// whatever the header holds; reduced motion keeps every card still.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const [out, langs = "en,hi,mr", sets = "doc,classic", texts = "usual,long"] = process.argv.slice(2);
const BASE = process.env.BASE_URL || "http://localhost:3100";
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  let n = 0;
  for (const lang of langs.split(",")) for (const set of sets.split(",")) for (const text of texts.split(",")) {
    const q = new URLSearchParams({ ...(lang !== "en" ? { lang } : {}), ...(text === "long" ? { text: "long" } : {}), ...(set === "classic" ? { set: "classic" } : {}) });
    await page.goto(`${BASE}/design/templates?${q}`, { waitUntil: "networkidle", timeout: 180000 });
    await page.addStyleTag({ content: "header.dshero{display:none!important}" });
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(400);
    const items = await page.$$("ul.tsheet > li");
    for (let i = 0; i < items.length; i++) {
      const name = (await items[i].$eval("p b", (b) => b.textContent)).replace(/[^A-Za-z0-9]+/g, "_");
      const card = (await items[i].$(".gcard")) || items[i];
      await card.scrollIntoViewIfNeeded();
      await page.evaluate(async () => { await document.fonts.ready; });
      await card.screenshot({ path: path.join(out, `${lang}-${set}-${text}-${String(i).padStart(2, "0")}-${name}.png`) });
      n++;
    }
  }
  await browser.close();
  console.log(`${n} cards`);
})().catch((e) => { console.error(e); process.exit(1); });
