// node guest_shots.cjs <outdir> slug...: full guest page at 390 and 1280 wide, reduced motion (no opening).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const [out, ...slugs] = process.argv.slice(2);
const BASE = process.env.BASE_URL || "http://localhost:3100";
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const w of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    for (const s of slugs) {
      await page.goto(`${BASE}/i/${s}`, { waitUntil: "networkidle", timeout: 180000 });
      await page.evaluate(async () => { await document.fonts.ready; });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(out, `${s}-${w}.png`), fullPage: true });
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`${slugs.length * 2} pages`);
})().catch((e) => { console.error(e); process.exit(1); });
