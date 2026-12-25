// Typesetting by alphabet: each Indian alphabet set in its own faces, width estimates close to what the
// browser draws, and English, Hindi and Marathi set exactly as before.
module.exports = ({ eq, ok, load }) => {
  const fs = require("fs"), path = require("path");
  const DF = load("lib/docfonts.ts");
  const D = load("lib/doc.ts");
  const { langOf } = load("components/CardItems.tsx");
  const { namesFit } = load("components/InviteCard.tsx");
  const before = JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/type-before.json"), "utf8"));

  // English, Hindi and Marathi: the same stacks, styles and fitting as before
  for (const [k, v] of Object.entries(before.stacks)) { const [l, id, o] = k.split(" "); eq(`stack ${k} unchanged`, DF.stackFor(id, l, o), v); }
  const t = { display: "cinzel", body: "cormorant", script: "greatvibes", ink: "#222", accent: "#a00", soft: "#ccc", bg: "#fff" };
  const sts = [{ f: "display", s: 64, caps: true, ls: 0.2 }, { f: "body", s: 30, lh: 1.6, wt: 500 }, { f: "script", s: 90, dvs: 0.8 }, { f: "tiro", s: 40, deva: "rozha" }, { f: "baloo", s: 52, it: true }];
  for (const l of ["en", "hi", "mr"]) sts.forEach((s, i) => eq(`style ${l} ${i} unchanged`, D.setStyle(s, t, l), before.styles[`${l} ${i}`]));
  const texts = ["Meera & Kabir", "The Grand Ballroom, Leela Palace, Old Airport Road", "मीरा & कबीर", "शुभ विवाह समारोह में आपका स्वागत है", "॥ Shree ॥"];
  for (const id of DF.FONT_IDS) texts.forEach((x, i) => { for (const l of ["en", "hi"]) eq(`fit ${id} ${i} ${l} unchanged`, [D.fitFactor(x, 60, 700, id, { lines: 2, lang: l }), D.fitFactor(x, 40, 500, id, { caps: true, ls: 0.1, lines: 1, lang: l, wt: 600 }), D.linesOf(x, 50, 400, id, {})], before.fits[`${id} ${i} ${l}`]); });

  // Spanish and German are set like English
  for (const id of DF.FONT_IDS) for (const l of ["es", "es-MX", "de"]) eq(`stack ${l} ${id} is the English one`, DF.stackFor(id, l), DF.stackFor(id, "en"));
  sts.forEach((s, i) => eq(`style de ${i} is the English one`, D.setStyle(s, t, "de"), D.setStyle(s, t, "en")));

  // each Indian alphabet in its own faces, chosen by the role of the template's Devanagari face
  eq("roles", DF.ROLE, { tiro: "serif", rozha: "strong", eczar: "strong", yatra: "festive", amita: "calligraphy", baloo: "rounded", hind: "sans" });
  const INDIC = { gu: "gujr", ta: "taml", kn: "knda", te: "telu", ml: "mlym", bn: "beng", pa: "guru" };
  const NOTO = { gujr: "Gujarati", taml: "Tamil", knda: "Kannada", telu: "Telugu", mlym: "Malayalam", beng: "Bengali", guru: "Gurmukhi" };
  for (const [l, sc] of Object.entries(INDIC)) for (const id of DF.FONT_IDS) {
    const s = DF.stackFor(id, l);
    const p = DF.partnerOf(id, sc);
    const at = s.indexOf(p.css);
    const noto = s.search(new RegExp(`"Noto (Serif|Sans) ${NOTO[sc]}"`));
    ok(`stack ${l} ${id}: its alphabet's face before the Noto fallback`, at > 0 && noto > at, s);
    ok(`stack ${l} ${id}: the face is ${l}'s`, p.css.includes(`var(--s-${l}-`) || (l === "ml" && p.css.includes("var(--s-ta-festive)")), p.css);
    ok(`stack ${l} ${id}: the template face first, then Devanagari, then the alphabet`, s.startsWith(DF.stackFor(id, "en").split(",")[0]) && s.indexOf(DF.stackFor(DF.devaOf(id), "en").split(",")[0]) < at, s);
  }
  ok("Gujarati has no strong face: the serif stands in", DF.partnerOf("rozha", "gujr").css.includes("--s-gu-serif"));
  ok("Kannada has no festive face: the rounded one stands in", DF.partnerOf("yatra", "knda").css.includes("--s-kn-rounded"));
  ok("Kannada has no calligraphic face: the serif stands in", DF.partnerOf("amita", "knda").css.includes("--s-kn-serif"));
  ok("Malayalam's festive face is Arima, as Tamil's", DF.partnerOf("yatra", "mlym").css.includes("--s-ta-festive"));
  ok("a chosen Devanagari face picks the partner", DF.partnerOf("cormorant", "taml", "baloo").css.includes("--s-ta-rounded"));
  for (const sc of Object.values(INDIC)) for (const f of Object.keys(DF.ROLE)) {
    const p = DF.partnerOf(f, sc);
    ok(`${sc} ${f}: scale and width`, p.scale >= 0.6 && p.scale <= 1.2 && p.w >= 0.4 && p.w <= 1.4, JSON.stringify({ scale: p.scale, w: p.w }));
    eq(`${sc} ${f}: measured table`, (p.t || "").length, 256);
  }

  // one undefined variable voids a whole font list, so every --s-* a stack names must be declared
  const declared = new Set([...fs.readFileSync(path.join(__dirname, "../../app/fonts.ts"), "utf8").matchAll(/variable: "(--s-[a-z]+-[a-z]+)"/g)].map((m) => m[1]));
  eq("34 faces declared", declared.size, 34);
  for (const f of ["lib/docfonts.ts", "app/styles/tokens.css", "app/styles/invite.css"]) {
    const used = [...fs.readFileSync(path.join(__dirname, "../..", f), "utf8").matchAll(/var\((--s-[a-z]+-[a-z]+)\)/g)].map((m) => m[1]);
    for (const v of new Set(used)) ok(`${f}: ${v} is declared`, declared.has(v));
  }
  ok("the site's stacks reach every alphabet", ["gu", "ta", "kn", "te", "ml", "bn", "pa"].every((l) => fs.readFileSync(path.join(__dirname, "../../app/styles/tokens.css"), "utf8").includes(`var(--s-${l}-serif)`)));

  // widths: the estimate within 0.85–1.25 of the browser's, for twenty measured words in each face
  const words = JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/indic-words.json"), "utf8"));
  eq("twenty words measured", new Set(words.map((w) => w.word)).size, 20);
  eq("every alphabet measured", [...new Set(words.map((w) => w.script))].sort(), Object.values(INDIC).sort());
  const FACE = { serif: "tiro", strong: "rozha", festive: "yatra", calligraphy: "amita", rounded: "baloo", sans: "hind" };
  for (const w of words) {
    const r = D.widthEm(w.word, FACE[w.role]) / w.em;
    ok(`width ${w.script} ${w.role} ${w.word}`, r >= 0.85 && r <= 1.25, r.toFixed(3));
  }
  const ka = (sc, c) => DF.indicAdvance("tiro", sc, c);
  ok("a vowel sign below its letter adds nothing", ka("gujr", "\u0AC1") < 0.05, ka("gujr", "\u0AC1"));
  ok("a Kannada letter after a virama sits below (small)", DF.indicAdvance("tiro", "knda", "ಕ", "\u0CCD") < 0.5 * ka("knda", "ಕ"));
  eq("Tamil letters after a pulli stay whole", DF.indicAdvance("tiro", "taml", "க", "\u0BCD"), ka("taml", "க"));
  eq("joiners take no room", D.widthEm("ಕ\u200Cಕ\u200D", "tiro"), D.widthEm("ಕಕ", "tiro"));

  // styles in the Indian alphabets: no capitals or letter spacing, the partner's size, room for marks
  const ta = D.setStyle(sts[0], t, "ta");
  eq("Tamil: no capitals, no spacing", [ta.caps, ta.ls, ta.it], [false, 0, false]);
  ok("Tamil: sized by the partner", Math.abs(ta.size - 64 * (DF.partnerOf("cinzel", "taml").scale / DF.scaleOf("cinzel"))) < 1e-9, ta.size);
  eq("Kannada small text has room for marks above and below", D.setStyle(sts[1], t, "kn").lh, 1.6);
  eq("Kannada line height at least 1.55", D.setStyle({ f: "body", s: 30 }, t, "kn").lh, 1.55);
  eq("Malayalam large text", D.setStyle({ f: "body", s: 80 }, t, "ml").lh, 1.35);

  // which rules a piece of text is set by
  eq("Tamil text in an English card", langOf("en", "கபீர்"), "ta");
  eq("Latin text in a Tamil card", langOf("ta", "Kabir"), "en");
  eq("Devanagari in English", langOf("en", "मीरा"), "hi");
  eq("Devanagari in Marathi stays Marathi", langOf("mr", "मीरा"), "mr");
  eq("Devanagari in a Tamil card", langOf("ta", "मीरा"), "hi");
  eq("Gujarati in a Hindi card", langOf("hi", "ગણપતિ"), "gu");
  eq("dandas alone still count as Devanagari", langOf("en", "॥ Shree ॥"), "hi");
  eq("Spanish", langOf("es-MX", "Valeria & Diego"), "en");
  eq("the first Indian text decides", langOf("bn", "Arijit", "ঐন্দ্রিলা"), "bn");

  // original designs shrink long names in the newer Indian alphabets only
  eq("English names keep their size", namesFit(["Aishwarya Lakshmi", "Venkataraghavan"], "en", true), 1);
  eq("Hindi names keep their size", namesFit(["ऐश्वर्या लक्ष्मी", "वेंकटराघवन"], "hi", true), 1);
  ok("a long Tamil name shrinks", namesFit(["மீனாட்சிசுந்தரம்"], "ta", true) < 1);
  eq("a short Tamil name fits", namesFit(["மீனா"], "ta", false), 1);
};
