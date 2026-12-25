/**
 * The languages an invitation can be written in. The language belongs to each invitation (invites.lang):
 * the card, the guest page, the reply form and the shared message follow it; the host's own pages stay
 * in English. English, Hindi and Marathi keep their wording where it has always been; the other ten come
 * from the language packs in lib/lang.
 */
export type Lang = "en" | "hi" | "mr" | "gu" | "ta" | "kn" | "te" | "ml" | "bn" | "pa" | "es" | "es-MX" | "de";

/** Writing systems: Latin, Devanagari and the seven other Indian alphabets (ISO 15924 codes, lower case). */
export type Script = "latn" | "deva" | "gujr" | "taml" | "knda" | "telu" | "mlym" | "beng" | "guru";

/** id the stored code, name in English (for the host's pages), own the name in itself, locale for dates. */
export type LangInfo = { id: Lang; name: string; own: string; script: Script; locale: string; group: "indian" | "intl" };

export const LANGS: LangInfo[] = [
  { id: "en", name: "English", own: "English", script: "latn", locale: "en-IN", group: "indian" },
  { id: "hi", name: "Hindi", own: "हिंदी", script: "deva", locale: "hi-IN", group: "indian" },
  { id: "mr", name: "Marathi", own: "मराठी", script: "deva", locale: "mr-IN", group: "indian" },
  { id: "gu", name: "Gujarati", own: "ગુજરાતી", script: "gujr", locale: "gu-IN", group: "indian" },
  { id: "ta", name: "Tamil", own: "தமிழ்", script: "taml", locale: "ta-IN", group: "indian" },
  { id: "kn", name: "Kannada", own: "ಕನ್ನಡ", script: "knda", locale: "kn-IN", group: "indian" },
  { id: "te", name: "Telugu", own: "తెలుగు", script: "telu", locale: "te-IN", group: "indian" },
  { id: "ml", name: "Malayalam", own: "മലയാളം", script: "mlym", locale: "ml-IN", group: "indian" },
  { id: "bn", name: "Bengali", own: "বাংলা", script: "beng", locale: "bn-IN", group: "indian" },
  { id: "pa", name: "Punjabi", own: "ਪੰਜਾਬੀ", script: "guru", locale: "pa-IN", group: "indian" },
  { id: "es", name: "Spanish", own: "Español", script: "latn", locale: "es-ES", group: "intl" },
  { id: "es-MX", name: "Spanish (Mexico)", own: "Español (México)", script: "latn", locale: "es-MX", group: "intl" },
  { id: "de", name: "German", own: "Deutsch", script: "latn", locale: "de-DE", group: "intl" },
];

const BY_ID = new Map<string, LangInfo>(LANGS.map((l) => [l.id, l]));

export const isLang = (v: unknown): v is Lang => typeof v === "string" && BY_ID.has(v);

/** A stored or typed code as a language; anything unknown or missing reads as English, as it always has. */
export const asLang = (v: string | null | undefined): Lang => (isLang(v) ? v : "en");

export const langInfo = (l: Lang): LangInfo => BY_ID.get(l) ?? LANGS[0];
export const scriptOf = (l: Lang): Script => langInfo(l).script;
/** The language's name in itself, as a guest or host who reads it would look for it. */
export const langLabel = (l: Lang): string => langInfo(l).own;

/** The languages added after English, Hindi and Marathi: their words come from lib/lang. */
export type NewLang = Exclude<Lang, "en" | "hi" | "mr">;
export const isNewLang = (l: Lang): l is NewLang => l !== "en" && l !== "hi" && l !== "mr";

/** The language a text in an Indian alphabet most likely belongs to (Devanagari: Hindi). */
export const SCRIPT_LANG: Record<Exclude<Script, "latn">, Lang> = {
  deva: "hi", gujr: "gu", taml: "ta", knda: "kn", telu: "te", mlym: "ml", beng: "bn", guru: "pa",
};

const SCRIPT_RE: [Exclude<Script, "latn">, RegExp][] = [
  ["deva", /\p{Script=Devanagari}/u],
  ["gujr", /\p{Script=Gujarati}/u],
  ["taml", /\p{Script=Tamil}/u],
  ["knda", /\p{Script=Kannada}/u],
  ["telu", /\p{Script=Telugu}/u],
  ["mlym", /\p{Script=Malayalam}/u],
  ["beng", /\p{Script=Bengali}/u],
  ["guru", /\p{Script=Gurmukhi}/u],
];
const ANY_INDIC = new RegExp(SCRIPT_RE.map(([, re]) => re.source).join("|"), "u");

/**
 * The alphabet of the first Indian letter in a text, or "latn" when there is none. Signs every alphabet
 * shares (dandas, digits, punctuation) do not count.
 */
export function scriptOfText(text: string): Script {
  const m = ANY_INDIC.exec(text);
  if (!m) return "latn";
  return SCRIPT_RE.find(([, re]) => re.test(m[0]))?.[0] ?? "latn";
}
