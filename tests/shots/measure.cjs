// node tests/shots/measure.cjs
// Measures each Indian-alphabet face (lib/docfonts.ts INDIC_LIST) in the browser and writes
// lib/indicwidths.ts: every code point of the alphabet's block, in hundredths of an em (a vowel sign or
// mark counts what it adds to the letter ka), and the average width of a letter. Also measures twenty
// words in every face of their alphabet for the width check (tests/fixtures/indic-words.json).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const load = require("../load.cjs");
const ROOT = path.resolve(__dirname, "../..");
const BASE = process.env.BASE_URL || "http://localhost:3100";
const { INDIC_LIST } = load("lib/docfonts.ts");
const BLOCK = { beng: 0x980, guru: 0xa00, gujr: 0xa80, taml: 0xb80, telu: 0xc00, knda: 0xc80, mlym: 0xd00 };
const WORDS = {
  gujr: ["ધ્રુવી", "પાર્થ", "આમંત્રણ"],
  taml: ["மீனாட்சி", "கார்த்திக்", "திருமணம்"],
  knda: ["ಅನನ್ಯಾ", "ಸುಹಾಸ್", "ಮದುವೆ"],
  telu: ["శ్రావ్య", "కార్తీక్", "వివాహం"],
  mlym: ["അനുപമ", "അർജുൻ", "ക്ഷണം"],
  beng: ["ঐন্দ্রিলা", "অরিজিৎ", "বিবাহ"],
  guru: ["ਸਿਮਰਨ", "ਜਸਕਰਨ"],
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle", timeout: 180000 });
  const res = await page.evaluate(async ({ faces, BLOCK, WORDS }) => {
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;white-space:pre;line-height:1";
    document.body.appendChild(host);
    const span = document.createElement("span");
    host.appendChild(span);
    const root = getComputedStyle(document.documentElement);
    const tables = {}, words = [];
    for (const f of faces) {
      const fam = root.getPropertyValue(f.v).trim();
      if (!fam) throw new Error(`${f.v} is not defined`);
      const block = BLOCK[f.script];
      const all = Array.from({ length: 128 }, (_, i) => String.fromCodePoint(block + i)).join("");
      await document.fonts.load(`400 100px ${fam}`, all);
      span.style.font = `400 100px ${fam}`;
      const width = (s) => { span.textContent = s; return span.getBoundingClientRect().width / 100; };
      const ka = String.fromCodePoint(block + 0x15);
      const kw = width(ka);
      const adv = [];
      for (let i = 0; i < 128; i++) {
        const ch = String.fromCodePoint(block + i);
        if (/\p{Cn}/u.test(ch)) { adv.push(0); continue; }
        adv.push(Math.max(0, /\p{M}/u.test(ch) ? width(ka + ch) - kw : width(ch)));
      }
      const letters = adv.filter((w, i) => i >= 0x15 && i <= 0x39 && w > 0);
      const avg = letters.reduce((a, b) => a + b, 0) / letters.length;
      tables[f.key] = { w: Math.round(avg * 1000) / 1000, adv };
      for (const word of WORDS[f.script]) words.push({ script: f.script, role: f.role, word, em: Math.round(width(word) * 10000) / 10000 });
    }
    return { tables, words };
  }, { faces: INDIC_LIST, BLOCK, WORDS });
  await browser.close();
  const enc = (w) => Math.min(1295, Math.round(w * 100)).toString(36).padStart(2, "0");
  const lines = INDIC_LIST.map((f) => `  "${f.key}": { w: ${res.tables[f.key].w}, t: "${res.tables[f.key].adv.map(enc).join("")}" },`);
  fs.writeFileSync(path.join(ROOT, "lib/indicwidths.ts"), [
    "// Written by tests/shots/measure.cjs from the browser's own measurements. Do not edit by hand.",
    "/** Each Indian-alphabet face's widths: w the average letter, t two base-36 digits (hundredths of an em) per code point of its block. */",
    "export const INDIC_W: Record<string, { w: number; t: string }> = {",
    ...lines,
    "};",
    "",
  ].join("\n"));
  fs.writeFileSync(path.join(ROOT, "tests/fixtures/indic-words.json"), JSON.stringify(res.words, null, 1) + "\n");
  for (const f of INDIC_LIST) console.log(f.key.padEnd(18), "w", res.tables[f.key].w);
  console.log(`${INDIC_LIST.length} faces, ${res.words.length} word widths`);
})().catch((e) => { console.error(e); process.exit(1); });
