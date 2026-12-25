// The phrase review page (/design/phrases): every phrase of every language pack once, with a cell for each of
// the thirteen languages, none empty, each showing what that language's cards and guest page say.
const fs = require("fs");
const path = require("path");
module.exports = ({ eq, ok, load }) => {
  const L = load("lib/langs.ts");
  const { PACKS } = load("lib/lang/index.ts");
  const D = load("lib/designs.ts");
  const { SAMPLE_NAMES } = load("lib/fonts.ts");
  const { phraseTable } = load("lib/phrases.ts");
  const ids = L.LANGS.map((l) => l.id);
  const table = phraseTable();

  const seen = new Set();
  for (const s of table) {
    ok(`phrases: section ${s.id} has a title and rows`, !!s.title && s.rows.length > 0);
    for (const r of s.rows) {
      const k = `${s.id}:${r.key}`;
      ok(`phrases: ${k} listed once`, !seen.has(k));
      seen.add(k);
      eq(`phrases: ${k} has the thirteen languages in order`, Object.keys(r.values), ids);
      for (const l of ids) ok(`phrases: ${k} ${l} not empty`, typeof r.values[l] === "string" && r.values[l].trim() !== "", JSON.stringify(r.values[l]));
    }
  }
  const rows = (id) => Object.fromEntries((table.find((s) => s.id === id)?.rows ?? []).map((r) => [r.key, r.values]));

  // every key of the packs, showing the pack's own words
  for (const part of ["guest", "occ", "events", "phrases"]) {
    const R = rows(part);
    eq(`phrases: every ${part} key`, Object.keys(R).sort(), Object.keys(PACKS.gu[part]).sort());
    for (const [l, p] of Object.entries(PACKS)) {
      for (const [k, v] of Object.entries(p[part])) {
        const want = part === "occ" && p.occArt ? `${v} · ${p.occArt[k]}` : v;
        eq(`phrases: ${part}.${k} ${l} is the pack's`, R[k]?.[l], want);
      }
    }
  }
  const samples = rows("samples");
  const fields = ["n1", "n2", "time_text", "venue", "msg"];
  const sampleKeys = D.SAMPLE_OCCASIONS.flatMap((o) => fields.filter((f) => D.sampleFor(o, "en")[f]).map((f) => `${o}.${f}`));
  eq("phrases: every sample detail", Object.keys(samples).sort(), [...sampleKeys].sort());
  for (const k of sampleKeys) {
    const [o, f] = k.split(".");
    eq(`phrases: samples ${k}`, samples[k], Object.fromEntries(ids.map((l) => [l, D.sampleFor(o, l)[f]])));
  }
  const long = rows("long");
  eq("phrases: every long detail", Object.keys(long).sort(), [...fields].sort());
  for (const f of fields) eq(`phrases: long ${f}`, long[f], Object.fromEntries(ids.map((l) => [l, D.longSampleFor(l)[f]])));
  eq("phrases: the font picker's names", rows("names").names, SAMPLE_NAMES);
  const when = rows("time");
  ok("phrases: dates and times shown", ["date", "evening", "range"].every((k) => when[k]));
  eq("phrases: a date in Spanish", when.date?.es, "sábado, 6 de febrero de 2027");

  // the page shows the table, and the design page links to it
  const read = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8");
  ok("phrases page renders the table for the thirteen languages", /phraseTable\(\)/.test(read("app/design/phrases/page.tsx")) && /LANGS/.test(read("app/design/phrases/page.tsx")));
  ok("the design page links to the phrase page", /href="\/design\/phrases"/.test(read("app/design/page.tsx")));
  ok("the template sheet takes its long details from lib/designs", /longSampleFor\(/.test(read("app/design/templates/page.tsx")) && !/const LONG\b/.test(read("app/design/templates/page.tsx")));
};
