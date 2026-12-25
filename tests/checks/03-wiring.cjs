// The packs in use: wherever a guest reads a word, it comes from the invitation's language,
// and English, Hindi and Marathi read exactly as before.
module.exports = ({ eq, ok, load }) => {
  const L = load("lib/langs.ts");
  const { PACKS } = load("lib/lang/index.ts");
  const { G, asLang } = load("lib/i18n.ts");
  const D = load("lib/designs.ts");
  const T = load("lib/details.ts");
  const { tr } = load("lib/doc.ts");
  const { textOf } = load("lib/cardart.ts");
  const { SAMPLE_NAMES } = load("lib/fonts.ts");
  const S = load("lib/share.ts");
  const ids = L.LANGS.map((l) => l.id);
  const NB = "\u00a0";

  // the guest page
  eq("G has all 13 languages", Object.keys(G).sort(), [...ids].sort());
  for (const id of ids) eq(`G.${id} has every key`, Object.keys(G[id]).sort(), Object.keys(G.en).sort());
  eq("G.ta is the Tamil pack", G.ta.inv, PACKS.ta.guest.inv);
  eq("G.en unchanged", G.en.inv, "You are invited");
  eq("G.hi unchanged", G.hi.h, "क्या आप आएँगे?");
  eq("asLang keeps every language", ids.map(asLang), ids);
  eq("asLang: unknown, empty and missing read as English", [asLang("xx"), asLang(""), asLang(null), asLang(undefined), asLang("ES-mx")], ["en", "en", "en", "en", "en"]);

  // occasions
  eq("catLabel from the pack", D.catLabel("wedding", "gu"), "લગ્ન");
  eq("catLabel es-MX", D.catLabel("christmas", "es-MX"), "Navidad");
  eq("catLabel en/hi/mr unchanged", ["en", "hi", "mr"].map((l) => D.catLabel("anniversary", l)), ["Anniversary", "सालगिरह", "वर्धापनदिन"]);
  eq("catLabel unknown occasion", D.catLabel("nope", "de"), "");
  for (const l of ["es", "es-MX", "de"]) for (const c of D.cats) eq(`occArticle ${l} ${c.id}`, D.occArticle(c.id, l), PACKS[l].occArt[c.id]);
  eq("occArticle: languages without articles use the plain name", [D.occArticle("wedding", "ta"), D.occArticle("wedding", "en"), D.occArticle("wedding", "hi")], ["திருமணம்", "Wedding", "विवाह"]);
  // the card's occasion line
  eq("occLine es", D.occLine("{occ+} de", "wedding", "es"), "La boda de");
  eq("occLine es party", D.occLine("{occ+} de", "party", "es-MX"), "La fiesta de");
  eq("occLine de", D.occLine("{occ+} von", "birthday", "de"), "Zum Geburtstag von");
  eq("occLine de festival", D.occLine("{occ+} von", "diwali", "de"), "Zu Diwali von");
  eq("occLine en unchanged", D.occLine("The {occ} of", "wedding", "en"), "The Wedding of");
  eq("occLine hi unchanged", D.occLine("शुभ {occ}", "wedding", "hi"), "शुभ विवाह");
  eq("occLine gu", D.occLine("શુભ {occ}", "baby", "gu"), "શુભ સીમંત");
  eq("occLine without a slot", D.occLine("Celebrate", "wedding", "de"), "Celebrate");

  // samples
  eq("sampleFor ta", D.sampleFor("wedding", "ta").n1, "மீனாட்சி");
  eq("sampleFor: a festival without its own sample uses the festival one", D.sampleFor("puja", "bn"), PACKS.bn.samples.festival);
  eq("sampleFor: an occasion without its own sample uses its category's", D.sampleFor("engagement", "de"), PACKS.de.samples.wedding);
  eq("sampleFor es-MX is Mexican", D.sampleFor("wedding", "es-MX").venue, "Hacienda San Gabriel, Puebla");
  eq("sampleFor hi unchanged", D.sampleFor("wedding", "hi").n1, "मीरा");
  eq("sampleFor en unchanged", D.sampleFor("birthday", "en").n1, "Aarav");
  const now = Date.UTC(2027, 0, 1);
  const sd = D.sampleDates(now);
  eq("sampleDates: all 13", Object.keys(sd).sort(), [...ids].sort());
  const sat = new Date(Date.UTC(2027, 1, 13, 6, 30));
  const o = { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" };
  eq("sampleDates en/hi/mr unchanged", ["en", "hi", "mr"].map((l) => sd[l]), ["en-IN", "hi-IN", "mr-IN"].map((loc) => sat.toLocaleDateString(loc, o)));
  eq("sampleDates de", sd.de, "Samstag, 13. Februar 2027");
  eq("sampleDates es", sd.es, "sábado, 13 de febrero de 2027");

  // dates and times
  eq("formatDate de", T.formatDate("2027-02-14", "de"), "Sonntag, 14. Februar 2027");
  eq("formatDate es-MX", T.formatDate("2027-02-14", "es-MX"), "domingo, 14 de febrero de 2027");
  ok("formatDate gu in Gujarati", L.scriptOfText(T.formatDate("2027-02-14", "gu")) === "gujr", T.formatDate("2027-02-14", "gu"));
  eq("formatDate en unchanged", T.formatDate("2027-02-14", "en"), new Date(Date.UTC(2027, 1, 14, 6, 30)).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
  ok("formatShortDate de", T.formatShortDate("2027-02-14", "de").includes("14."), T.formatShortDate("2027-02-14", "de"));
  const ft = (s, l, e) => T.formatTime(s, l, e);
  eq("formatTime ta", ft("19:30", "ta"), "மாலை 7:30 மணி முதல்");
  eq("formatTime ta whole hour", ft("19:00", "ta"), "மாலை 7 மணி முதல்");
  eq("formatTime ta range", ft("19:30", "ta", "23:00"), "மாலை 7:30 முதல் இரவு 11 மணி வரை");
  eq("formatTime gu after midnight is night", ft("02:00", "gu"), "રાત્રે 2 વાગ્યાથી");
  eq("formatTime te one o'clock", ft("13:00", "te"), "మధ్యాహ్నం 1 నుండి");
  eq("formatTime bn afternoon and whole hours", ft("17:00", "bn"), "বিকেল 5টা থেকে");
  eq("formatTime bn range", ft("19:30", "bn", "23:00"), "সন্ধ্যা 7:30 থেকে রাত 11টা পর্যন্ত");
  eq("formatTime es", ft("19:30", "es"), "a partir de las 19:30 h");
  eq("formatTime es one o'clock", ft("01:00", "es"), "a partir de la 1:00 h");
  eq("formatTime es range", ft("19:30", "es", "23:00"), "de las 19:30 a las 23:00 h");
  eq("formatTime es-MX one p.m.", ft("13:00", "es-MX"), `a partir de la 1:00 p.${NB}m.`);
  eq("formatTime es-MX range", ft("19:30", "es-MX", "23:00"), `de las 7:30 p.${NB}m. a las 11:00 p.${NB}m.`);
  eq("formatTime es-MX morning", ft("11:00", "es-MX"), `a partir de las 11:00 a.${NB}m.`);
  eq("formatTime de", ft("19:00", "de"), "ab 19 Uhr");
  eq("formatTime de range", ft("19:30", "de", "23:00"), "19:30 bis 23 Uhr");
  eq("formatTime en unchanged", [ft("19:30", "en"), ft("19:30", "en", "23:00")], ["7:30 PM onwards", "7:30 PM to 11:00 PM"]);
  eq("formatTime hi unchanged", ft("19:00", "hi"), "शाम 7 बजे से");
  eq("formatTime mr unchanged", ft("19:30", "mr", "23:00"), "सायंकाळी 7:30 ते रात्री 11 पर्यंत");
  eq("formatTime: a bad time is empty", ft("25:00", "de"), "");
  eq("formatClock de", T.formatClock("09:05", "de"), "9:05");

  // functions
  eq("kindName de", T.kindName("wedding", "de"), "Trauung");
  eq("kindName hi unchanged", T.kindName("wedding", "hi"), "विवाह समारोह");
  eq("kindName unknown", T.kindName("nope", "ta"), "");
  eq("cleanEvents names a function in the invitation's language", T.cleanEvents([{ kind: "reception", date: "2027-02-14", start: "19:00" }], "kn")[0].name, "ಆರತಕ್ಷತೆ");

  // the cards' own lines
  const OCC = { en: "The {occ} of", hi: "शुभ {occ}", mr: "शुभ {occ}" };
  eq("tr es", tr(OCC, "es"), "{occ+} de");
  eq("tr de", tr(OCC, "de"), "{occ+} von");
  eq("tr gu", tr(OCC, "gu"), "શુભ {occ}");
  eq("tr hi/en unchanged", [tr(OCC, "hi"), tr(OCC, "en")], ["शुभ {occ}", "The {occ} of"]);
  eq("tr: Marathi without its own line still falls back to English", tr({ en: "॥ गणपती बाप्पा मोरया ॥", hi: "॥ गणपति बप्पा मोरया ॥" }, "mr"), "॥ गणपती बाप्पा मोरया ॥");
  eq("tr: a line no pack knows stays English", tr({ en: "A brand new line" }, "ta"), "A brand new line");
  eq("tr: plain text stays", tr("&", "de"), "&");
  eq("textOf es-MX", textOf({ en: "Save the date", hi: "तिथि याद रखें", mr: "तारीख लक्षात ठेवा" }, "es-MX"), "Aparta la fecha");
  eq("textOf es", textOf({ en: "Save the date" }, "es"), "Reserva la fecha");
  eq("SAMPLE_NAMES: all 13", Object.keys(SAMPLE_NAMES).sort(), [...ids].sort());
  eq("SAMPLE_NAMES ta", SAMPLE_NAMES.ta, PACKS.ta.names);
  eq("SAMPLE_NAMES en unchanged", SAMPLE_NAMES.en, "Meera & Kabir");

  // link previews
  const inv = { slug: "x", n1: "Anna", n2: "Lukas", occ: "birthday", lang: "de", date_text: "", time_text: "", venue: "Köln", design: "Ivory", details: { date: "2027-02-14", time: "19:00" } };
  const w = S.shareWords(inv);
  eq("share words de", [w.lang, w.occasion, w.date, w.time], ["de", "Geburtstag", "Sonntag, 14. Februar 2027", "ab 19 Uhr"]);
  eq("share preview with nothing to say falls back to the language's invitation line", S.sharePreview({ ...inv, n1: "", n2: "", occ: "", venue: "", details: {} }).title, G.de.inv);
  eq("share words: an unknown language is English", S.shareWords({ ...inv, lang: "xx" }).occasion, "Birthday");
};
