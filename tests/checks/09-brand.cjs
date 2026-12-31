// The Nimantran Studio brand (the Dove logo pack): the app draws the logo from the brand's own artwork, serves
// the pack's own icons, and dresses its interface in the four brand colours and three brand typefaces.
// The reference artwork in tests/fixtures/brand is copied unchanged from the pack ("01 Master SVG").
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.join(__dirname, "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const sha = (rel) => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");

/** The brand pack's files, by fingerprint. */
const PACK = {
  horizontal: "f0b725057120a3f6429e687e8face123697c27c0695e1cf84ca5faaa0ab64ce3", // 01 Master SVG/Maroon/nimantran-dove-horizontal-maroon.svg
  primary: "71be8cd7ba8b43033cae3f7f88f58f92e4a3b39d0dc791d22e6f7263d285497b", //    01 Master SVG/Maroon/nimantran-dove-primary-maroon.svg
  faviconSvg: "6d08483668b9e0453220ea3c67ea61fde403296b68f6bf8f220c34fde1665430", //  04 Website icons/favicon.svg
  faviconIco: "7c110dcfcb4a5f0dd158e602bb0beaaafd90d69483e87fae46622b295ddd728d", //  04 Website icons/favicon.ico
  apple: "080e5ad18688bbbceb4a62cd7ccc3d0ec299ddfd0951a13138f685115ae96008", //       04 Website icons/apple-touch-icon.png
  icon192: "8ba32c5a9578035da1ebb5e604b3430049ab884a4d025240d36957965dd99be3", //     04 Website icons/icon-192.png
  icon512: "3f278a56d6a196bb1cd9da13b6d4dc62f8f737036a7da48c25d99cc9925d1a5c", //     04 Website icons/icon-512.png
  maskable: "c3b7597bd0a5fa7501b7401ff89e1e3dc8a194e49dc9681baa6043e5dea330a7", //    04 Website icons/icon-maskable-512.png
  pattern: "e5347f3fd42c2084eb494df89065bed3c92b8fdfdccce32740da511d231e6cee", //     01 Master SVG/nimantran-pattern-tile.svg
  patternDark: "5aece10d6f8154a37f8dc35cf17da8effe10d98b28798437590b72b9b30fe105", // 01 Master SVG/nimantran-pattern-tile-for-dark.svg
};
const INK = "#171411", IVORY = "#F5F0E6", MAROON = "#8C1F1D", GOLD = "#D4AF72";

/** Path data by id in an SVG file. */
function paths(rel) {
  const out = {};
  for (const m of read(rel).matchAll(/<path\b[^>]*?\bid="([^"]+)"[^>]*?\sd="([^"]+)"/g)) out[m[1]] = m[2];
  return out;
}
/** The box around a path's points and control points (every command in the brand files is absolute). */
function cpBox(ds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, cx = 0, cy = 0;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); cx = x; cy = y; };
  for (const d of ds) {
    for (const [, c, args] of d.matchAll(/([MLCHVZ])([^MLCHVZ]*)/g)) {
      const n = (args.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
      if (c === "H") n.forEach((x) => add(x, cy));
      else if (c === "V") n.forEach((y) => add(cx, y));
      else for (let i = 0; i + 1 < n.length; i += 2) add(n[i], n[i + 1]);
    }
  }
  return { x0, y0, x1, y1 };
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** WCAG contrast of two hex colours. */
function lum(hex) {
  const v = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };

/** The declarations of every block whose selector is exactly `sel`, in order (later ones win). */
function tokens(css, sel) {
  const out = {};
  let i = 0;
  while ((i = css.indexOf(sel + "{", i)) !== -1) {
    let depth = 0, j = i + sel.length;
    for (; j < css.length; j++) { if (css[j] === "{") depth++; else if (css[j] === "}" && --depth === 0) break; }
    for (const m of css.slice(i + sel.length + 1, j).matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) out[m[1]] = m[2].trim();
    i = j;
  }
  return out;
}

/** Width, height and colour type of a PNG. */
function png(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  return { png: b.slice(1, 4).toString() === "PNG", w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: b[25] };
}

module.exports = ({ eq, ok, load }) => {
  // ---- the reference artwork is the pack's own
  eq("reference horizontal logo is the pack's", sha("tests/fixtures/brand/horizontal-maroon.svg"), PACK.horizontal);
  eq("reference primary logo is the pack's", sha("tests/fixtures/brand/primary-maroon.svg"), PACK.primary);

  // ---- icons and static brand files: the pack's own files
  const served = [
    ["app/icon.svg", PACK.faviconSvg], ["app/favicon.ico", PACK.faviconIco], ["app/apple-icon.png", PACK.apple],
    ["public/icons/icon-192.png", PACK.icon192], ["public/icons/icon-512.png", PACK.icon512], ["public/icons/maskable-512.png", PACK.maskable],
    ["public/brand/logo.svg", PACK.horizontal], ["public/brand/monogram.svg", PACK.faviconSvg],
    ["public/brand/pattern.svg", PACK.pattern], ["public/brand/pattern-dark.svg", PACK.patternDark],
  ];
  for (const [rel, want] of served) ok(`${rel} is the brand pack's file`, exists(rel) && sha(rel) === want);
  for (const [rel, w] of [["app/apple-icon.png", 180], ["public/icons/icon-192.png", 192], ["public/icons/icon-512.png", 512], ["public/icons/maskable-512.png", 512]]) {
    const p = exists(rel) && png(rel);
    ok(`${rel} is a ${w}px square PNG`, p && p.png && p.w === w && p.h === w, JSON.stringify(p));
  }
  ok("the maskable icon has no transparency (the phone cuts its own shape)", exists("public/icons/maskable-512.png") && png("public/icons/maskable-512.png").type === 2);

  // ---- the watermark on previews is the new logo, in one colour
  const wm = exists("public/brand/watermark.svg") ? read("public/brand/watermark.svg") : "";
  const H = paths("tests/fixtures/brand/horizontal-maroon.svg");
  ok("watermark draws the dove symbol", wm.includes(H["symbol-n-right"]));
  ok("watermark draws the wordmark", wm.includes(H["wordmark-letter-N"]) && wm.includes(H["studio-studio-1-S"]));
  ok("watermark is maroon", wm.includes(MAROON) && !/#5e202b|#c19651/i.test(wm));

  // ---- the logo in the app is the brand's artwork, path for path
  const brand = load("lib/brand.ts");
  eq("brand colours", brand.BRAND && [brand.BRAND.ink, brand.BRAND.ivory, brand.BRAND.maroon, brand.BRAND.gold], [INK, IVORY, MAROON, GOLD]);
  const parts = [["SYMBOL", "symbol-"], ["WORD", "wordmark-"], ["STUDIO", "studio-"]];
  for (const [name, prefix] of parts) {
    const list = brand[name] || [];
    const want = Object.keys(H).filter((id) => id.startsWith(prefix));
    eq(`${name}: every part of the artwork, in order`, list.map((p) => prefix + p.id), want);
    for (const p of list) ok(`${name} ${p.id} is the artwork's path`, H[prefix + p.id] === p.d);
  }
  const F = paths("app/icon.svg");
  eq("ICON: the favicon's parts", (brand.ICON?.paths || []).map((p) => p.id), Object.keys(F));
  for (const p of brand.ICON?.paths || []) ok(`ICON ${p.id} is the favicon's path`, F[p.id] === p.d);
  eq("horizontal viewBox", brand.VIEWBOX?.full, "0 0 5408 1169");
  eq("stacked viewBox (with the tagline)", brand.VIEWBOX?.stacked, "0 0 3703 2748");
  eq("tagline", brand.TAGLINE, "An invitation to something meaningful.");

  // The stacked logo (footer, intro) is the horizontal one's parts moved and scaled to the primary logo's layout.
  const P = paths("tests/fixtures/brand/primary-maroon.svg");
  const group = (src, prefix) => cpBox(Object.entries(src).filter(([id]) => id.startsWith(prefix)).map(([, d]) => d));
  for (const [key, prefix] of [["symbol", "symbol-"], ["word", "wordmark-"], ["studio", "studio-"]]) {
    const m = brand.STACK?.[key];
    if (!Array.isArray(m)) { ok(`STACK.${key} is a matrix`, false); continue; }
    const [a, , , d, e, f] = m, h = group(H, prefix), p = group(P, prefix);
    ok(`STACK.${key} puts the part where the primary logo has it`,
      near(a * h.x0 + e, p.x0, 1) && near(a * h.x1 + e, p.x1, 1) && near(d * h.y0 + f, p.y0, 1) && near(d * h.y1 + f, p.y1, 1),
      JSON.stringify({ got: [a * h.x0 + e, d * h.y0 + f, a * h.x1 + e, d * h.y1 + f], want: p }));
  }
  const tg = group(P, "tagline-"), T = brand.STACK?.tagline || {};
  ok("tagline sits where the artwork's does", near(T.x, (tg.x0 + tg.x1) / 2, 3) && near(T.length, tg.x1 - tg.x0, 6) && T.y > tg.y0 && T.y < tg.y1, JSON.stringify({ T, tg }));

  // ---- the marks render from one sprite per page
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const marks = load("components/BrandMarks.tsx");
  const html = (el) => renderToStaticMarkup(React.createElement(el));
  const sprite = marks.BrandSprite ? html(marks.BrandSprite) : "";
  ok("sprite holds the symbol, wordmark, STUDIO and icon", ["nm-symbol", "nm-word", "nm-studio", "nm-icon"].every((id) => sprite.includes(`id="${id}"`)));
  ok("sprite paths are the artwork's", sprite.includes(H["symbol-seal"]) && sprite.includes(H["wordmark-letter-a-2"]) && sprite.includes(F["envelope"]));
  const full = marks.FullLogo ? html(marks.FullLogo) : "";
  ok("header logo is the horizontal lockup in the text colour", full.includes('viewBox="0 0 5408 1169"') && ["#nm-symbol", "#nm-word", "#nm-studio"].every((h) => full.includes(h)) && full.includes("currentColor"));
  const stacked = marks.StackedLogo ? html(marks.StackedLogo) : "";
  ok("stacked logo carries the tagline as text", stacked.includes('viewBox="0 0 3703 2748"') && stacked.includes("An invitation to something meaningful.") && stacked.includes("matrix("));
  // Under 280px the tagline goes (the sheet's smallest size with it); without it the logo may be as small as 140px.
  const bare = marks.StackedLogo ? renderToStaticMarkup(React.createElement(marks.StackedLogo, { tagline: false })) : "";
  ok("stacked logo without the tagline", bare.includes(`viewBox="${brand.VIEWBOX?.stackedBare}"`) && !bare.includes("An invitation to something meaningful."));
  eq("its box ends under STUDIO", brand.VIEWBOX?.stackedBare, "0 0 3703 2392");
  const shell = read("app/styles/shell.css");
  ok("the footer shows the logo without its tagline where 280px does not fit", /BrandLogo/.test(read("components/SiteFooter.tsx")) &&
    /<StackedLogo className="withtag" \/>\s*<StackedLogo tagline=\{false\} className="bare" \/>/.test(read("components/BrandLogo.tsx")) &&
    /@media \(max-width:359px\)\{\.stackedlogo\.withtag\{display:none\}\.stackedlogo\.bare\{display:block\}\}/.test(shell) && /\.stackedlogo\.bare\{display:none;/.test(shell));
  const icon = marks.BrandIcon ? html(marks.BrandIcon) : "";
  ok("small icon is the favicon artwork", icon.includes("#nm-icon"));
  ok("the old न monogram is gone", !("GLYPH" in brand) && !("PLATE" in brand) && !("LETTERS" in brand) && !("Monogram" in marks));

  // ---- the interface wears the brand colours, readable in both themes
  const css = read("app/styles/tokens.css");
  const light = tokens(css, ":root");
  const dark = tokens(css, ':root[data-theme="dark"]');
  const media = tokens(css, ':root:not([data-theme="light"])');
  const want = (name, t, pairs) => { for (const [k, v] of Object.entries(pairs)) eq(`${name} ${k}`, (t[k] || "").toUpperCase(), v.toUpperCase()); };
  want("light", light, { "--bg": IVORY, "--fg": INK, "--brand": MAROON, "--on-brand": IVORY, "--action": MAROON, "--accent": GOLD, "--dark": INK, "--on-dark": IVORY, "--brand-word": MAROON });
  want("dark", dark, { "--bg": INK, "--fg": IVORY, "--on-brand": IVORY, "--action": GOLD, "--accent": GOLD, "--brand-word": GOLD });
  eq("dark theme by device setting matches the switch", JSON.stringify(media), JSON.stringify(dark));
  const text = [["--fg", "--bg"], ["--fg-2", "--bg"], ["--muted", "--bg"], ["--muted", "--bg-2"], ["--muted", "--surface"], ["--action", "--bg"], ["--action", "--surface"],
    ["--accent-text", "--bg"], ["--accent-text", "--surface"], ["--on-brand", "--brand"], ["--on-brand", "--brand-hover"], ["--on-dark", "--dark"], ["--on-dark-muted", "--dark"],
    ["--ok", "--bg"], ["--warn", "--bg"], ["--bad", "--bg"], ["--info", "--bg"]];
  for (const [name, t] of [["light", light], ["dark", { ...light, ...dark }]]) {
    for (const [fg, bg] of text) {
      const r = /^#[0-9a-f]{6}$/i.test(t[fg] || "") && /^#[0-9a-f]{6}$/i.test(t[bg] || "") ? contrast(t[fg], t[bg]) : 0;
      ok(`${name}: ${fg} on ${bg} reads (AA)`, r >= 4.5, r.toFixed(2));
    }
    const r = contrast(t["--faint"], t["--bg"]);
    ok(`${name}: --faint on --bg for icons and large text`, r >= 3, r.toFixed(2));
  }
  ok("gold type on ink reads", contrast(GOLD, INK) >= 4.5);

  // No old brand colours left anywhere in the app's own frame (invitation designs keep their own palettes).
  const OLD = /#(5e202b|4c1922|3f141c|dfbd7f|c19651|b79a70|7d6239|e3c48e|e8c98c|6b2532|191817|151110|faf9f6|f0eee9|242321|c9ae85|d4b98f|241b19|0d0a09|fbf6f1)\b/i;
  const chrome = ["app/styles/tokens.css", "app/styles/shell.css", "app/styles/host.css", "app/styles/components.css", "app/styles/intro.css", "app/styles/marketing.css",
    "app/styles/studio.css", "app/styles/admin.css", "app/styles/base.css", "app/styles/invite.css", "app/layout.tsx", "app/manifest.ts", "app/global-error.tsx", "app/error.tsx",
    "public/offline.html", "lib/brand.ts", "components/AppIntro.tsx", "components/BrandMarks.tsx", "components/BrandLogo.tsx", "app/design/page.tsx", "app/design/design.css"];
  for (const rel of chrome) { const m = exists(rel) && read(rel).match(OLD); ok(`${rel} has no old brand colour`, !m, m && m[0]); }

  // ---- type: Montserrat for text, Playfair Display for headings, Poppins for Hindi and Marathi
  const layout = read("app/layout.tsx");
  ok("Montserrat and Poppins come from next/font", /import\s*\{[^}]*\bMontserrat\b[^}]*\bPoppins\b[^}]*\}\s*from\s*"next\/font\/google"/.test(layout) || /import\s*\{[^}]*\bPoppins\b[^}]*\bMontserrat\b[^}]*\}\s*from\s*"next\/font\/google"/.test(layout));
  ok("Montserrat is the preloaded text face", /Montserrat\(\{[^)]*variable:\s*"--f-montserrat"/.test(layout) && !/Montserrat\(\{[^)]*preload:\s*false/.test(layout));
  // Next 14's font list knows only Poppins' Latin subsets, but it keeps every subset Google serves (Devanagari
  // included); Poppins is never preloaded, and it comes after the Latin faces, so only its Devanagari file is used.
  ok("Poppins loads on demand, for Devanagari", /Poppins\(\{[^)]*weight:\s*\["400",\s*"500",\s*"600"\][^)]*variable:\s*"--f-poppins"[^)]*preload:\s*false/.test(layout) && !/Poppins\(\{[^)]*subsets/.test(layout));
  for (const v of ["--f-dmsans", "--f-playfair", "--f-tiro", "--f-hind", "--f-rozha"]) ok(`${v} stays loaded for the invitation designs`, layout.includes(`variable: "${v}"`));
  ok("DM Sans is no longer preloaded on every page", /DM_Sans\(\{[^)]*preload:\s*false/.test(layout));
  ok("text stack: Montserrat, then Poppins for Devanagari", /^var\(--f-montserrat\),"Montserrat",var\(--f-poppins\),"Poppins"/.test(light["--font-sans"] || ""), light["--font-sans"]);
  ok("heading stack: Playfair Display, then Poppins for Devanagari", /^var\(--f-playfair\),"Playfair Display",var\(--f-poppins\),"Poppins"/.test(light["--font-serif"] || ""), light["--font-serif"]);

  // ---- browser bars, installed app, offline page
  ok("browser bar colours", layout.includes(`color: "${IVORY}"`) && layout.includes(`color: "${INK}"`));
  ok("head script colours", layout.includes(`"${INK}":t==="dark"?"${INK}":t==="light"?"${IVORY}"`));
  const manifest = read("app/manifest.ts");
  ok("installed app splash and bar are ink", manifest.includes(`background_color: "${INK}"`) && manifest.includes(`theme_color: "${INK}"`));
  for (const m of manifest.matchAll(/src:\s*"([^"]+)"/g)) ok(`manifest icon ${m[1]} exists`, exists("public" + m[1]));
  ok("service worker refreshes its offline copy", /const CACHE = "nm-offline-v3"/.test(read("public/sw.js")));
  const off = read("public/offline.html");
  ok("offline page wears the brand", [IVORY, INK, MAROON].every((c) => off.toUpperCase().includes(c)) && off.includes("Montserrat") && off.includes("Playfair Display"));

  // ---- the footer shows the stacked logo with the tagline; the design page documents the brand
  ok("footer uses the stacked logo", /StackedLogo/.test(read("components/BrandLogo.tsx")));
  const ds = read("app/design/page.tsx");
  ok("design page has a logo section", ds.includes('id="logo"'));
  ok("design page names the brand faces", ["Montserrat", "Playfair Display", "Poppins"].every((f) => ds.includes(f)));
  ok("design page lists the four brand colours", [INK, IVORY, MAROON, GOLD].every((c) => ds.toUpperCase().includes(c)));
};
