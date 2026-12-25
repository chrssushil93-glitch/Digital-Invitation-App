import type { NewLang } from "../langs";
import type { TimeWords } from "./pack";

/** How a language writes a time, and its names for the functions in a programme. */
export type Clock = { time: TimeWords; events: Record<string, string> };

/** Keeps "a. m." and "p. m." on one line. */
const NBSP = "\u00a0";

/** Spain and Mexico name the functions alike. */
const SPANISH_EVENTS = {
  engagement: "Compromiso", mehendi: "Mehndi", haldi: "Haldi", sangeet: "Sangeet", wedding: "Ceremonia de boda",
  reception: "Recepción", puja: "Puja", dinner: "Cena", party: "Fiesta", other: "Otro",
};

/**
 * The newer languages' time words and function names, kept apart from the rest of their wording
 * (lib/lang/<code>.ts) so that the date and time functions (lib/details.ts), which pages in any language use,
 * carry these few words into a page and not every language's whole wording. The packs point here.
 */
export const CLOCK: Record<NewLang, Clock> = {
  gu: {
    events: {
      engagement: "સગાઈ", mehendi: "મહેંદી", haldi: "પીઠી", sangeet: "સંગીત સંધ્યા", wedding: "લગ્નવિધિ",
      reception: "સ્વાગત સમારંભ", puja: "પૂજા", dinner: "ભોજન સમારંભ", party: "પાર્ટી", other: "અન્ય",
    },
    time: {
      clock: "period", periods: [[4, "સવારે"], [12, "બપોરે"], [16, "સાંજે"], [20, "રાત્રે"]], dropZero: true,
      from: "{t} વાગ્યાથી", range: "{a} થી {b} વાગ્યા સુધી",
    },
  },
  ta: {
    events: {
      engagement: "நிச்சயதார்த்தம்", mehendi: "மெஹந்தி", haldi: "நலங்கு", sangeet: "சங்கீத்", wedding: "முகூர்த்தம்",
      reception: "வரவேற்பு", puja: "பூஜை", dinner: "இரவு விருந்து", party: "விருந்து", other: "மற்றவை",
    },
    time: {
      clock: "period", periods: [[4, "காலை"], [12, "மதியம்"], [16, "மாலை"], [20, "இரவு"]], dropZero: true,
      from: "{t} மணி முதல்", range: "{a} முதல் {b} மணி வரை",
    },
  },
  kn: {
    events: {
      engagement: "ನಿಶ್ಚಿತಾರ್ಥ", mehendi: "ಮದರಂಗಿ", haldi: "ಅರಿಶಿನ ಶಾಸ್ತ್ರ", sangeet: "ಸಂಗೀತ ಸಂಜೆ", wedding: "ಧಾರಾ ಮುಹೂರ್ತ",
      reception: "ಆರತಕ್ಷತೆ", puja: "ಪೂಜೆ", dinner: "ಔತಣಕೂಟ", party: "ಪಾರ್ಟಿ", other: "ಇತರೆ",
    },
    time: {
      clock: "period", periods: [[4, "ಬೆಳಿಗ್ಗೆ"], [12, "ಮಧ್ಯಾಹ್ನ"], [16, "ಸಂಜೆ"], [20, "ರಾತ್ರಿ"]], dropZero: true,
      from: "{t} ರಿಂದ", range: "{a} ರಿಂದ {b} ರವರೆಗೆ",
    },
  },
  te: {
    events: {
      engagement: "నిశ్చితార్థం", mehendi: "మెహందీ", haldi: "పసుపు వేడుక", sangeet: "సంగీత్", wedding: "వివాహ ముహూర్తం",
      reception: "స్వాగత విందు", puja: "పూజ", dinner: "విందు భోజనం", party: "పార్టీ", other: "ఇతర",
    },
    time: {
      clock: "period", periods: [[4, "ఉదయం"], [12, "మధ్యాహ్నం"], [16, "సాయంత్రం"], [20, "రాత్రి"]], dropZero: true,
      from: "{t} నుండి", range: "{a} నుండి {b} వరకు",
    },
  },
  ml: {
    events: {
      engagement: "വിവാഹ നിശ്ചയം", mehendi: "മൈലാഞ്ചി", haldi: "ഹൽദി", sangeet: "സംഗീത്", wedding: "വിവാഹച്ചടങ്ങ്",
      reception: "വിവാഹ സൽക്കാരം", puja: "പൂജ", dinner: "അത്താഴവിരുന്ന്", party: "പാർട്ടി", other: "മറ്റുള്ളവ",
    },
    time: {
      clock: "period", periods: [[4, "രാവിലെ"], [12, "ഉച്ചയ്ക്ക്"], [16, "വൈകിട്ട്"], [20, "രാത്രി"]], dropZero: true,
      from: "{t} മുതൽ", range: "{a} മുതൽ {b} വരെ",
    },
  },
  bn: {
    events: {
      engagement: "বাগদান", mehendi: "মেহেন্দি", haldi: "গায়ে হলুদ", sangeet: "সংগীত সন্ধ্যা", wedding: "বিবাহ অনুষ্ঠান",
      reception: "প্রীতিভোজ", puja: "পূজা", dinner: "নৈশভোজ", party: "পার্টি", other: "অন্যান্য",
    },
    time: {
      clock: "period", periods: [[4, "সকাল"], [12, "দুপুর"], [15, "বিকেল"], [18, "সন্ধ্যা"], [20, "রাত"]], dropZero: true, whole: "টা",
      from: "{t} থেকে", range: "{a} থেকে {b} পর্যন্ত",
    },
  },
  pa: {
    events: {
      engagement: "ਮੰਗਣੀ", mehendi: "ਮਹਿੰਦੀ", haldi: "ਵਟਣਾ", sangeet: "ਸੰਗੀਤ", wedding: "ਵਿਆਹ ਦੀ ਰਸਮ",
      reception: "ਸਵਾਗਤ ਸਮਾਰੋਹ", puja: "ਪੂਜਾ", dinner: "ਪ੍ਰੀਤੀ ਭੋਜ", party: "ਪਾਰਟੀ", other: "ਹੋਰ",
    },
    time: {
      clock: "period", periods: [[4, "ਸਵੇਰੇ"], [12, "ਦੁਪਹਿਰ"], [16, "ਸ਼ਾਮ"], [20, "ਰਾਤ"]], dropZero: true,
      from: "{t} ਵਜੇ ਤੋਂ", range: "{a} ਤੋਂ {b} ਵਜੇ ਤੱਕ",
    },
  },
  es: {
    events: SPANISH_EVENTS,
    time: { clock: "24h", article: ["la", "las"], from: "a partir de {t} h", range: "de {a} a {b} h" },
  },
  "es-MX": {
    events: SPANISH_EVENTS,
    time: { clock: "ampm", ampm: [`a.${NBSP}m.`, `p.${NBSP}m.`], article: ["la", "las"], from: "a partir de {t}", range: "de {a} a {b}" },
  },
  de: {
    events: {
      engagement: "Verlobung", mehendi: "Mehndi", haldi: "Haldi", sangeet: "Sangeet", wedding: "Trauung",
      reception: "Empfang", puja: "Puja", dinner: "Abendessen", party: "Party", other: "Sonstiges",
    },
    time: { clock: "24h", dropZero: true, from: "ab {t} Uhr", range: "{a} bis {b} Uhr" },
  },
};

/** A language's time words and function names, or undefined for English, Hindi, Marathi and unknown codes. */
export function clockOf(lang: string): Clock | undefined {
  return Object.prototype.hasOwnProperty.call(CLOCK, lang) ? CLOCK[lang as NewLang] : undefined;
}
