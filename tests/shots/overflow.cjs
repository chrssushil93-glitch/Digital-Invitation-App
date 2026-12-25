// node tests/shots/overflow.cjs [langs]
// Every line of text on every card of the template sheet stays inside its card: templates with the usual
// and the long details, original designs with the usual ones (their long details are cut short in every
// language, English included). Prints each line that leaves its card.
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3100";
const langs = (process.argv[2] || "gu,ta,kn,te,ml,bn,pa,es,es-MX,de").split(",");
const RUNS = [["doc", "usual"], ["doc", "long"], ["classic", "usual"]];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  let bad = 0, lines = 0;
  for (const lang of langs) {
    const per = [];
    for (const [set, text] of RUNS) {
      const q = new URLSearchParams({ lang, ...(text === "long" ? { text: "long" } : {}), ...(set === "classic" ? { set: "classic" } : {}) });
      await page.goto(`${BASE}/design/templates?${q}`, { waitUntil: "networkidle", timeout: 180000 });
      await page.evaluate(async () => { await document.fonts.ready; });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const out = [];
        let n = 0;
        for (const li of document.querySelectorAll("ul.tsheet > li")) {
          const card = li.querySelector(".gcard");
          if (!card) continue;
          const c = card.getBoundingClientRect();
          const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
          for (let node = walk.nextNode(); node; node = walk.nextNode()) {
            if (!node.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const b of range.getClientRects()) {
              if (b.width < 1 || b.height < 1) continue;
              n++;
              if (b.left < c.left - 1 || b.right > c.right + 1 || b.top < c.top - 1 || b.bottom > c.bottom + 1)
                out.push(`${li.querySelector("p b")?.textContent}: "${node.textContent.trim().slice(0, 40)}" ${[b.left - c.left, c.right - b.right, b.top - c.top, c.bottom - b.bottom].map((v) => Math.round(v)).join("/")}`);
            }
          }
        }
        return { out, n };
      });
      lines += r.n;
      for (const o of r.out) per.push(`${set} ${text} ${o}`);
    }
    bad += per.length;
    console.log(`${lang}: ${per.length} outside`);
    for (const p of per) console.log("  " + p);
  }
  await browser.close();
  console.log(`${lines} lines checked, ${bad} outside their card`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
