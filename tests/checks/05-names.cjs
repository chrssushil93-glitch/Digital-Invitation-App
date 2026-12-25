// Fonts for the names: a list for every language, each font able to write that language's alphabet,
// and a change of language keeping the nearest font of the same style. English, Hindi and Marathi
// keep exactly the fonts, stacks and links they have today.
const fs = require("fs");
const path = require("path");
module.exports = ({ eq, ok, load }) => {
  const L = load("lib/langs.ts");
  const { PACKS } = load("lib/lang/index.ts");
  const F = load("lib/fonts.ts");
  const ids = L.LANGS.map((l) => l.id);
  const idsOf = (l) => F.fontsFor(l).map((f) => f.id);

  // English, Hindi and Marathi: the same fonts, in the same order, as before
  const EN = ["great-vibes", "parisienne", "dancing", "playfair", "cormorant", "cinzel", "montserrat", "pacifico"];
  const HI = ["rozha", "amita", "kalam", "yatra", "tiro-hi", "eczar", "gotu", "baloo", "mukta"];
  const MR = ["rozha", "amita", "kalam", "yatra", "tiro-mr", "eczar", "gotu", "baloo", "mukta"];
  eq("English fonts unchanged", idsOf("en"), EN);
  eq("Hindi fonts unchanged", idsOf("hi"), HI);
  eq("Marathi fonts unchanged", idsOf("mr"), MR);
  for (const l of ["es", "es-MX", "de"]) eq(`${l} gets the Latin list`, idsOf(l), EN);

  // every language has fonts, and every font writes its alphabet
  for (const l of ids) ok(`fontsFor(${l}) is not empty`, F.fontsFor(l).length > 0);
  // Google's "latin" subset: every Spanish and German letter of the packs must fall in it
  const LATIN = [[0x0, 0xff], [0x131, 0x131], [0x152, 0x153], [0x2bb, 0x2bc], [0x2c6, 0x2c6], [0x2da, 0x2da], [0x2dc, 0x2dc],
    [0x304, 0x304], [0x308, 0x308], [0x329, 0x329], [0x2000, 0x206f], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2212, 0x2212]];
  const inLatin = (ch) => LATIN.some(([a, b]) => ch.codePointAt(0) >= a && ch.codePointAt(0) <= b);
  const strings = (v) => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);
  for (const l of ["es", "es-MX", "de"]) {
    // (lines a pack keeps in Devanagari, like the Ganesh invocation, are set by the cards' Devanagari faces)
    const outside = [...new Set(strings(PACKS[l]).join(""))].filter((c) => /\p{Script=Latin}/u.test(c) && !inLatin(c));
    eq(`every ${l} letter is in the Latin fonts' subset`, outside, []);
  }
  const SUBSET = { gujr: "gujarati", taml: "tamil", knda: "kannada", telu: "telugu", mlym: "malayalam", beng: "bengali", guru: "gurmukhi" };
  const appFonts = fs.readFileSync(path.join(__dirname, "../../app/fonts.ts"), "utf8");
  const declared = Object.fromEntries([...appFonts.matchAll(/\(\{[^}]*?subsets:\s*\[([^\]]*)\][^}]*?variable:\s*"(--s-[a-z]+-[a-z]+)"/g)].map((m) => [m[2], m[1]]));
  for (const l of ids.filter((x) => SUBSET[L.scriptOf(x)])) {
    const sub = SUBSET[L.scriptOf(l)];
    ok(`${l} has a few fonts`, F.fontsFor(l).length >= 4, String(F.fontsFor(l).length));
    for (const f of F.fontsFor(l)) {
      ok(`${l} ${f.id}: served by the page's own fonts`, typeof f.v === "string" && f.v.startsWith("--s-"));
      ok(`${l} ${f.id}: loaded with the ${sub} letters`, (declared[f.v] ?? "").includes(`"${sub}"`), declared[f.v]);
      ok(`${l} ${f.id}: no other alphabet's font`, !f.langs.some((x) => SUBSET[L.scriptOf(x)] && SUBSET[L.scriptOf(x)] !== sub && !(declared[f.v] ?? "").includes(`"${SUBSET[L.scriptOf(x)]}"`)));
    }
  }
  const all = F.FONTS.map((f) => f.id);
  eq("font ids are unique", all.length, new Set(all).size);
  ok("font ids fit the database's 40 characters", all.every((id) => id.length <= 40));

  // a font that suits the language stays; any other becomes the nearest of the same style
  for (const l of ids) for (const f of F.fontsFor(l)) ok(`fontFor(${l}, ${f.id}) keeps it`, F.fontFor(l, f.id) === f);
  for (const l of ids) for (const f of F.FONTS) {
    const g = F.fontFor(l, f.id);
    ok(`fontFor(${l}, ${f.id}) suits ${l}`, !!g && g.langs.includes(l), g?.id);
  }
  const near = [
    ["ta", "amita", "kavivanar"], ["ml", "amita", "chilanka"], ["gu", "amita", "farsan"], ["bn", "amita", "atma"],
    ["te", "amita", "ramaraja"], ["kn", "amita", "tiro-kannada"], ["pa", "amita", "tiro-gurmukhi"],
    ["ta", "rozha", "noto-serif-tamil"], ["gu", "rozha", "rasa"], ["ml", "yatra", "arima"], ["ta", "yatra", "arima"],
    ["ta", "baloo", "baloo-thambi-2"], ["bn", "mukta", "hind-siliguri"], ["ta", "pacifico", "baloo-thambi-2"],
    ["en", "kavivanar", "great-vibes"], ["de", "rozha", "playfair"], ["es-MX", "yatra", "pacifico"], ["es", "great-vibes", "great-vibes"],
    ["hi", "great-vibes", "amita"], ["hi", "dancing", "kalam"], ["en", "kalam", "dancing"], ["hi", "cinzel", "rozha"],
    ["hi", "tiro-mr", "tiro-hi"], ["mr", "tiro-hi", "tiro-mr"], ["gu", "hind-madurai", "hind-vadodara"], ["xx", "parisienne", "parisienne"],
  ];
  for (const [l, id, want] of near) eq(`fontFor(${l}, ${id})`, F.fontFor(l, id)?.id ?? null, want);
  eq("no font for an unknown, empty or missing choice", [F.fontFor("ta", "nope"), F.fontFor("ta", ""), F.fontFor("ta", null), F.fontFor("de", undefined)], [null, null, null, null]);

  // stacks and links: as before for the old fonts; the page's own faces need no link
  for (const f of F.FONTS.filter((x) => !x.v)) {
    const want = f.langs.includes("en")
      ? `"${f.family}", var(--f-rozha), "Rozha One", Georgia, serif`
      : `"${f.family}", var(--f-rozha), "Rozha One", "Noto Serif Devanagari", serif`;
    eq(`fontStack(${f.id}) unchanged`, F.fontStack(f), want);
    eq(`fontCssUrl(${f.id}) unchanged`, F.fontCssUrl(f), `https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, "+")}:wght@${f.weight}&display=swap`);
  }
  for (const f of F.FONTS.filter((x) => x.v)) {
    ok(`fontStack(${f.id}) starts with its own face`, F.fontStack(f).startsWith(`var(${f.v})`), F.fontStack(f));
    ok(`fontStack(${f.id}) can still draw its alphabet`, F.fontStack(f).includes("var(--indic-serif)"));
    eq(`fontCssUrl(${f.id}) is not needed`, F.fontCssUrl(f), null);
  }
  ok("every font says what style it is", F.FONTS.every((f) => typeof f.kind === "string" && f.kind.length > 0 && f.style));
  eq("SAMPLE_NAMES for every language", Object.keys(F.SAMPLE_NAMES).sort(), [...ids].sort());
};
