// The language registry: the thirteen codes, what unknown codes become, and which alphabet a text is in.
module.exports = ({ eq, ok, load }) => {
  const L = load("lib/langs.ts");
  eq("ids in order", L.LANGS.map((l) => l.id), ["en", "hi", "mr", "gu", "ta", "kn", "te", "ml", "bn", "pa", "es", "es-MX", "de"]);
  eq("asLang keeps a known code", ["es-MX", "pa", "hi"].map(L.asLang), ["es-MX", "pa", "hi"]);
  eq("asLang: unknown, empty and missing read as English", ["xx", "", "es-mx", undefined, null].map(L.asLang), ["en", "en", "en", "en", "en"]);
  eq("isLang", [L.isLang("de"), L.isLang("DE"), L.isLang(""), L.isLang(5), L.isLang(undefined)], [true, false, false, false, false]);
  eq("isNewLang", ["en", "hi", "mr", "gu", "es-MX"].map(L.isNewLang), [false, false, false, true, true]);
  eq("scriptOf", ["en", "mr", "gu", "ta", "kn", "te", "ml", "bn", "pa", "es-MX"].map(L.scriptOf), ["latn", "deva", "gujr", "taml", "knda", "telu", "mlym", "beng", "guru", "latn"]);
  eq("SCRIPT_LANG", L.SCRIPT_LANG, { deva: "hi", gujr: "gu", taml: "ta", knda: "kn", telu: "te", mlym: "ml", beng: "bn", guru: "pa" });
  eq("scriptOfText: the first Indian letter decides", ["Meera & கபீர்", "मीरा", "Ana", "Ravi ರವಿ और", "ਸਿਮਰਨ", "৭ ফেব্রুয়ারি", "റോസ്"].map(L.scriptOfText), ["taml", "deva", "latn", "knda", "guru", "beng", "mlym"]);
  eq("scriptOfText: dandas and digits alone are not an alphabet", ["॥ ॥", "14.02.2027", ""].map(L.scriptOfText), ["latn", "latn", "latn"]);
  eq("own names", ["gu", "es-MX", "de", "bn"].map(L.langLabel), ["ગુજરાતી", "Español (México)", "Deutsch", "বাংলা"]);
  for (const l of L.LANGS) {
    ok(`${l.id}: locale`, typeof l.locale === "string" && new Intl.DateTimeFormat(l.locale).resolvedOptions().locale.startsWith(l.id.slice(0, 2)), l.locale);
    ok(`${l.id}: own name and English name`, !!l.own && !!l.name);
    eq(`${l.id}: langInfo`, L.langInfo(l.id), l);
  }
  eq("groups", L.LANGS.filter((l) => l.group === "intl").map((l) => l.id), ["es", "es-MX", "de"]);
};
