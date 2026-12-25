// Pages that never show the newer languages carry none of their wording. The Midnight Club's entry pass (a
// page guests open, in English) reaches the date and time functions (lib/details.ts), so those may read only
// the small table of time words and function names (lib/lang/clock.ts), never the language packs
// (lib/lang/index.ts and lib/lang/<code>.ts, some 27 kB once compressed).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");

/** The files a file imports, type-only imports aside, as paths from the repository root (packages and CSS left out). */
function imports(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const specs = [
    ...[...src.matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[\s\S]*?\sfrom\s+)?["']([^"']+)["']/gm)].map((m) => m[1]),
    ...[...src.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]),
  ];
  const out = [];
  for (const s of specs) {
    if (!s.startsWith(".") && !s.startsWith("@/")) continue;
    if (/\.(css|svg|png|jpe?g|webp|glb)$/.test(s)) continue;
    const base = s.startsWith("@/") ? path.join(ROOT, s.slice(2)) : path.join(ROOT, path.dirname(rel), s);
    const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((e) => base + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
    if (hit) out.push(path.relative(ROOT, hit));
  }
  return out;
}

/** Every file a start file reaches through its imports. */
function reach(start) {
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length) for (const f of imports(todo.pop())) if (!seen.has(f)) (seen.add(f), todo.push(f));
  return seen;
}

module.exports = ({ eq, ok }) => {
  // the walker itself: lib/doc.ts does reach the packs (cards are drawn in every language)
  ok("the import walker finds the packs from lib/doc.ts", reach("lib/doc.ts").has("lib/lang/index.ts"));
  for (const start of ["lib/details.ts", "lib/club.ts", "components/club/PassView.tsx", "app/i/[slug]/pass/[code]/page.tsx"]) {
    const packs = [...reach(start)].filter((f) => f.startsWith("lib/lang/") && !/^lib\/lang\/(clock|pack)\.ts$/.test(f));
    eq(`${start} reaches no language pack`, packs, []);
  }
  ok("lib/lang/clock.ts holds the time words", fs.existsSync(path.join(ROOT, "lib/lang/clock.ts")));
};
