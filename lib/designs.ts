import type { Doc } from "./doc";
import { TEMPLATE_DESIGNS } from "./templates";
import { clubPosterSvg } from "./clubart";

export type Motif =
  | "lotus" | "arch" | "sun" | "moon"
  | "rings" | "heart" | "cake" | "balloons" | "confetti" | "diya" | "rangoli" | "splash" | "dandiya" | "toran" | "tree";
export type Scene = "portico" | "garden" | "haldi" | "tropic";
/**
 * n name (stored on each invitation, so it never changes), c occasion id, p standard price in rupees,
 * a background, b ink, m motif, s illustrated scene, doc the template's document (lib/templates.ts),
 * x an interactive experience instead of a card ("club": The Midnight Club, lib/club.ts).
 */
export type Design = { n: string; c: string; p: number; a: string; b: string; m: Motif; s?: Scene; doc?: Doc; x?: "club" };
import { LANGS, type Lang } from "./langs";
import { packOf } from "./lang";

export type { Lang };

export type CategoryId = "wedding" | "birthday" | "anniversary" | "party" | "festival";
export type Category = { id: CategoryId; name: string; title: string; blurb: string; a: string; b: string; m: Motif };

/** The five sections of the site's collection. Each has its own colours and motif on its page. */
export const categories: Category[] = [
  {
    id: "wedding", name: "Wedding", title: "Wedding invitations", a: "#6b1428", b: "#ecd6a4", m: "arch",
    blurb: "From the engagement and haldi to the sangeet, the wedding day and the reception. One link for every function.",
  },
  {
    id: "birthday", name: "Birthday", title: "Birthday invitations", a: "#2f3e8f", b: "#ffe9a8", m: "cake",
    blurb: "First birthdays, sweet sixteens, milestone fifties and every candle in between.",
  },
  {
    id: "anniversary", name: "Anniversary", title: "Anniversary invitations", a: "#34435c", b: "#eef1f5", m: "rings",
    blurb: "Silver, ruby and golden jubilees, or simply another year together worth celebrating.",
  },
  {
    id: "party", name: "Party", title: "Party invitations", a: "#1b1b3a", b: "#f7c948", m: "confetti",
    blurb: "Get-togethers, baby showers, housewarmings and nights out with friends.",
  },
  {
    id: "festival", name: "Festival", title: "Festival invitations", a: "#a8461a", b: "#fff1d6", m: "diya",
    blurb: "Diwali, Holi, Ganesh Chaturthi, Navratri, Eid, Christmas and poojas at home.",
  },
];

/** Occasions (stored on each invitation as `occ`), grouped under a category, with the label printed on the card. */
export const cats: { id: string; g: CategoryId; en: string; hi: string; mr: string }[] = [
  { id: "wedding", g: "wedding", en: "Wedding", hi: "विवाह", mr: "विवाह" },
  { id: "engagement", g: "wedding", en: "Engagement", hi: "सगाई", mr: "साखरपुडा" },
  { id: "haldi", g: "wedding", en: "Haldi", hi: "हल्दी", mr: "हळद" },
  { id: "mehendi", g: "wedding", en: "Mehendi", hi: "मेहंदी", mr: "मेहंदी" },
  { id: "sangeet", g: "wedding", en: "Sangeet", hi: "संगीत", mr: "संगीत" },
  { id: "reception", g: "wedding", en: "Reception", hi: "स्वागत समारोह", mr: "स्वागत समारंभ" },
  { id: "birthday", g: "birthday", en: "Birthday", hi: "जन्मदिन", mr: "वाढदिवस" },
  { id: "anniversary", g: "anniversary", en: "Anniversary", hi: "सालगिरह", mr: "वर्धापनदिन" },
  { id: "party", g: "party", en: "Party", hi: "पार्टी", mr: "पार्टी" },
  { id: "baby", g: "party", en: "Baby shower", hi: "गोद भराई", mr: "डोहाळे जेवण" },
  { id: "home", g: "party", en: "Housewarming", hi: "गृह प्रवेश", mr: "गृहप्रवेश" },
  { id: "newyear", g: "party", en: "New Year", hi: "नया साल", mr: "नववर्ष" },
  { id: "puja", g: "festival", en: "Pooja", hi: "पूजा", mr: "पूजा" },
  { id: "diwali", g: "festival", en: "Diwali", hi: "दीपावली", mr: "दिवाळी" },
  { id: "holi", g: "festival", en: "Holi", hi: "होली", mr: "होळी" },
  { id: "ganesh", g: "festival", en: "Ganesh Chaturthi", hi: "गणेश चतुर्थी", mr: "गणेश चतुर्थी" },
  { id: "navratri", g: "festival", en: "Navratri", hi: "नवरात्रि", mr: "नवरात्र" },
  { id: "eid", g: "festival", en: "Eid", hi: "ईद", mr: "ईद" },
  { id: "christmas", g: "festival", en: "Christmas", hi: "क्रिसमस", mr: "ख्रिसमस" },
];

/** The original designs: a motif or an illustrated scene. Invitations made with them keep them. */
const ORIGINAL: Design[] = [
  // Wedding
  { n: "Royal Portico", c: "wedding", p: 499, a: "#fbf1e3", b: "#5a1022", m: "arch", s: "portico" },
  { n: "Garden Dance", c: "wedding", p: 499, a: "#fbf1e3", b: "#5a1022", m: "lotus", s: "garden" },
  { n: "Haldi Swing", c: "haldi", p: 499, a: "#fff6dc", b: "#6b3d00", m: "sun", s: "haldi" },
  { n: "Frangipani", c: "wedding", p: 399, a: "#f7f1e6", b: "#2f4a3a", m: "lotus", s: "tropic" },
  { n: "Lotus Court", c: "engagement", p: 99, a: "#6b1428", b: "#e9d3a0", m: "lotus" },
  { n: "Peacock Night", c: "wedding", p: 399, a: "#0f4c4a", b: "#d9ac55", m: "arch" },
  { n: "Marigold Morning", c: "wedding", p: 399, a: "#c9791b", b: "#fff0c9", m: "sun" },
  { n: "Rose Terrace", c: "engagement", p: 99, a: "#a8475a", b: "#fbe3e3", m: "lotus" },
  { n: "Jharokha", c: "wedding", p: 399, a: "#7a2e17", b: "#f2d7b0", m: "arch" },
  { n: "Sapphire Sangeet", c: "sangeet", p: 399, a: "#1e3a8a", b: "#e5d4a1", m: "lotus" },
  // Birthday
  { n: "First Candle", c: "birthday", p: 199, a: "#2f3e8f", b: "#ffe9a8", m: "sun" },
  { n: "Golden Fifty", c: "birthday", p: 199, a: "#1d1a14", b: "#d9ac55", m: "moon" },
  { n: "Sprinkle Cake", c: "birthday", p: 149, a: "#fde4ec", b: "#8a2449", m: "cake" },
  { n: "Balloon Bash", c: "birthday", p: 149, a: "#fff3d6", b: "#2c5aa0", m: "balloons" },
  // Anniversary
  { n: "Silver Vows", c: "anniversary", p: 199, a: "#e9edf2", b: "#34435c", m: "rings" },
  { n: "Ruby Forty", c: "anniversary", p: 199, a: "#7a1424", b: "#f4d7a8", m: "heart" },
  { n: "Golden Jubilee", c: "anniversary", p: 299, a: "#241c12", b: "#e0b25a", m: "rings" },
  { n: "Evergreen Promise", c: "anniversary", p: 199, a: "#1f4d3a", b: "#f1e3c2", m: "heart" },
  // Party
  { n: "Confetti Night", c: "party", p: 149, a: "#1b1b3a", b: "#f7c948", m: "confetti" },
  { n: "Garden Evening", c: "party", p: 149, a: "#e8f4ec", b: "#2e6b4f", m: "balloons" },
  { n: "Little Moon", c: "baby", p: 199, a: "#3b6e82", b: "#f3e7d3", m: "moon" },
  { n: "Naya Ghar", c: "home", p: 199, a: "#2f6b4a", b: "#f6e6bf", m: "arch" },
  { n: "Tulsi Courtyard", c: "home", p: 199, a: "#456a2e", b: "#efe7c6", m: "lotus" },
  // Festival
  { n: "Diwali Diyas", c: "diwali", p: 149, a: "#2b0f3a", b: "#f5c45e", m: "diya" },
  { n: "Rangoli Nights", c: "diwali", p: 149, a: "#7a1d2e", b: "#f7d79b", m: "rangoli" },
  { n: "Holi Hues", c: "holi", p: 149, a: "#fff8ef", b: "#6a1b9a", m: "splash" },
  { n: "Ganesh Utsav", c: "ganesh", p: 149, a: "#a8350f", b: "#ffe7b0", m: "toran" },
  { n: "Navratri Garba", c: "navratri", p: 149, a: "#5b1a6e", b: "#f9c74f", m: "dandiya" },
  { n: "Eid Mubarak", c: "eid", p: 149, a: "#0f3d3e", b: "#e9d8a6", m: "moon" },
  { n: "Christmas Eve", c: "christmas", p: 149, a: "#12372a", b: "#f2e3c6", m: "tree" },
  { n: "Satyanarayan Katha", c: "puja", p: 149, a: "#b8531b", b: "#fff1d6", m: "sun" },
];

/** Every design, the templates first (the gallery's featured order follows this list). */
export const designs: Design[] = [...TEMPLATE_DESIGNS, ...ORIGINAL];

export function catLabel(id: string, lang: Lang = "en"): string {
  const c = cats.find((x) => x.id === id);
  if (!c) return "";
  if (lang === "en" || lang === "hi" || lang === "mr") return c[lang];
  return packOf(lang)?.occ[id] ?? c.en;
}

/** An occasion's name as a card line puts it before the names: with its article in Spanish and German (la boda, zur Hochzeit), plain elsewhere. */
export function occArticle(id: string, lang: Lang = "en"): string {
  return packOf(lang)?.occArt?.[id] ?? catLabel(id, lang);
}

/** A card line naming the occasion: "{occ}" takes the plain name, "{occ+}" the name with its article (capitalised when the line starts with it). */
export function occLine(line: string, occ: string, lang: Lang = "en"): string {
  if (!line.includes("{occ+}")) return line.replace("{occ}", catLabel(occ, lang));
  const s = line.replace("{occ+}", occArticle(occ, lang));
  return line.startsWith("{occ+}") ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** A design by name; an unknown name gets the original first design, as it always has. */
export function designBy(name: string): Design {
  return designs.find((d) => d.n === name) ?? ORIGINAL[0];
}

/** The category an occasion belongs to (unknown occasions count as weddings, the default). */
export function categoryOf(occ: string): CategoryId {
  return cats.find((c) => c.id === occ)?.g ?? "wedding";
}

export function categoryBy(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

/** Sample text for the editor, so a birthday template does not open with a wedding couple's names. */
export type Sample = { n1: string; n2: string; time_text: string; venue: string; msg: string };
const SAMPLES: Record<string, Sample> = {
  wedding: { n1: "Meera", n2: "Kabir", time_text: "7:30 PM onwards", venue: "City Palace, Udaipur", msg: "With the blessings of our families, we invite you to celebrate with us." },
  birthday: { n1: "Aarav", n2: "", time_text: "5:00 PM onwards", venue: "Sunshine Banquets, Pune", msg: "Aarav is turning 5! Join us for cake, games and lots of fun." },
  anniversary: { n1: "Sunita", n2: "Rajesh", time_text: "7:00 PM onwards", venue: "The Grand Pavilion, Nagpur", msg: "Twenty-five years together. Please join us as we celebrate our silver jubilee." },
  party: { n1: "Neha", n2: "", time_text: "8:00 PM onwards", venue: "Skyline Rooftop, Bandra, Mumbai", msg: "Good food, music and better company. Come celebrate with us!" },
  baby: { n1: "Priya", n2: "Rohan", time_text: "11:00 AM onwards", venue: "Our home, Thane", msg: "A little one is on the way! Please join us for the godh bharai and bless the mother-to-be." },
  home: { n1: "The Kulkarni family", n2: "", time_text: "Pooja at 10:00 AM, lunch to follow", venue: "Flat 402, Shanti Heights, Nashik", msg: "We are moving into our new home. Please join us for the griha pravesh pooja and lunch." },
  newyear: { n1: "New Year's Eve at the Club", n2: "", time_text: "9:00 PM till late", venue: "The Grand Pavilion, Pune", msg: "One night. Four games. A thousand possibilities." },
  festival: { n1: "The Sharma family", n2: "", time_text: "10:00 AM onwards", venue: "Our home, Indore", msg: "Please join us for the Satyanarayan Katha, followed by prasad and lunch." },
  diwali: { n1: "The Joshi family", n2: "", time_text: "7:00 PM onwards", venue: "Our home, Ahmedabad", msg: "Lights, sweets and good company. Please join us for a Diwali evening." },
  holi: { n1: "The Mehta family", n2: "", time_text: "10:00 AM onwards", venue: "Green Lawns Society, Jaipur", msg: "Colours, thandai and music. Come and play Holi with us!" },
  ganesh: { n1: "The Patil family", n2: "", time_text: "Aarti at 7:30 PM", venue: "Our home, Dadar, Mumbai", msg: "Ganpati Bappa is coming home. Please join us for darshan, aarti and prasad." },
  navratri: { n1: "Shree Sai Society", n2: "", time_text: "8:00 PM onwards", venue: "Society grounds, Vadodara", msg: "Nine nights of garba and dandiya. Bring your dancing shoes!" },
  eid: { n1: "The Qureshi family", n2: "", time_text: "1:00 PM onwards", venue: "Our home, Hyderabad", msg: "Eid Mubarak! Please join us for a festive lunch with family and friends." },
  christmas: { n1: "The D'Souza family", n2: "", time_text: "7:00 PM onwards", venue: "Our home, Bandra, Mumbai", msg: "Carols, cake and good cheer. Please join us for Christmas Eve dinner." },
};
/** The same samples in Hindi and Marathi, for previewing a template in those languages (the newer languages have theirs in lib/lang). */
const SAMPLES_HI: Record<string, Sample> = {
  wedding: { n1: "मीरा", n2: "कबीर", time_text: "शाम 7:30 बजे से", venue: "सिटी पैलेस, उदयपुर", msg: "परिवार के आशीर्वाद के साथ, हम आपको इस शुभ अवसर पर सादर आमंत्रित करते हैं।" },
  birthday: { n1: "आरव", n2: "", time_text: "शाम 5 बजे से", venue: "सनशाइन बैंक्वेट्स, पुणे", msg: "आरव 5 साल का हो रहा है! केक, खेल और ढेर सारी मस्ती के लिए ज़रूर आइए।" },
  anniversary: { n1: "सुनीता", n2: "राजेश", time_text: "शाम 7 बजे से", venue: "द ग्रैंड पवेलियन, नागपुर", msg: "साथ के पच्चीस साल। हमारी रजत जयंती के जश्न में शामिल होइए।" },
  party: { n1: "नेहा", n2: "", time_text: "रात 8 बजे से", venue: "स्काईलाइन रूफ़टॉप, बांद्रा, मुंबई", msg: "अच्छा खाना, संगीत और आपका साथ। आइए, मिलकर जश्न मनाएँ!" },
  baby: { n1: "प्रिया", n2: "रोहन", time_text: "सुबह 11 बजे से", venue: "हमारा घर, ठाणे", msg: "घर में नन्हा मेहमान आने वाला है! गोद भराई में आकर होने वाली माँ को आशीर्वाद दीजिए।" },
  home: { n1: "कुलकर्णी परिवार", n2: "", time_text: "पूजा सुबह 10 बजे, फिर भोजन", venue: "फ़्लैट 402, शांति हाइट्स, नासिक", msg: "हम अपने नए घर में प्रवेश कर रहे हैं। गृह प्रवेश पूजा और भोजन के लिए पधारें।" },
  festival: { n1: "शर्मा परिवार", n2: "", time_text: "सुबह 10 बजे से", venue: "हमारा घर, इंदौर", msg: "सत्यनारायण कथा, प्रसाद और भोजन के लिए आप सादर आमंत्रित हैं।" },
  diwali: { n1: "जोशी परिवार", n2: "", time_text: "शाम 7 बजे से", venue: "हमारा घर, अहमदाबाद", msg: "दीये, मिठाइयाँ और अपनों का साथ। दीवाली की शाम हमारे साथ मनाइए।" },
  holi: { n1: "मेहता परिवार", n2: "", time_text: "सुबह 10 बजे से", venue: "ग्रीन लॉन्स सोसाइटी, जयपुर", msg: "रंग, ठंडाई और संगीत। आइए, हमारे साथ होली खेलिए!" },
  ganesh: { n1: "पाटिल परिवार", n2: "", time_text: "आरती शाम 7:30 बजे", venue: "हमारा घर, दादर, मुंबई", msg: "गणपति बप्पा घर आ रहे हैं। दर्शन, आरती और प्रसाद के लिए पधारें।" },
  navratri: { n1: "श्री साई सोसाइटी", n2: "", time_text: "रात 8 बजे से", venue: "सोसाइटी ग्राउंड, वडोदरा", msg: "गरबा और डांडिया की नौ रातें। नाचने के लिए तैयार होकर आइए!" },
  eid: { n1: "क़ुरैशी परिवार", n2: "", time_text: "दोपहर 1 बजे से", venue: "हमारा घर, हैदराबाद", msg: "ईद मुबारक! परिवार और दोस्तों के साथ दावत में शामिल होइए।" },
  christmas: { n1: "डिसूज़ा परिवार", n2: "", time_text: "शाम 7 बजे से", venue: "हमारा घर, बांद्रा, मुंबई", msg: "कैरल, केक और ढेर सारी खुशियाँ। क्रिसमस ईव के डिनर पर ज़रूर आइए।" },
};
const SAMPLES_MR: Record<string, Sample> = {
  wedding: { n1: "मीरा", n2: "कबीर", time_text: "सायंकाळी 7:30 पासून", venue: "सिटी पॅलेस, उदयपूर", msg: "कुटुंबीयांच्या आशीर्वादाने, या शुभप्रसंगी आपण अवश्य उपस्थित राहावे ही नम्र विनंती." },
  birthday: { n1: "आरव", n2: "", time_text: "सायंकाळी 5 पासून", venue: "सनशाइन बँक्वेट्स, पुणे", msg: "आरव 5 वर्षांचा होतोय! केक, खेळ आणि भरपूर धमाल करायला नक्की या." },
  anniversary: { n1: "सुनीता", n2: "राजेश", time_text: "सायंकाळी 7 पासून", venue: "द ग्रँड पॅव्हिलियन, नागपूर", msg: "सहजीवनाची पंचवीस वर्षे. आमच्या रौप्य महोत्सवाच्या आनंदात सहभागी व्हा." },
  party: { n1: "नेहा", n2: "", time_text: "रात्री 8 पासून", venue: "स्कायलाइन रूफटॉप, वांद्रे, मुंबई", msg: "छान जेवण, संगीत आणि तुमची सोबत. चला, एकत्र साजरं करूया!" },
  baby: { n1: "प्रिया", n2: "रोहन", time_text: "सकाळी 11 पासून", venue: "आमचे घर, ठाणे", msg: "घरी लवकरच छोटा पाहुणा येणार आहे! डोहाळे जेवणाला येऊन होणाऱ्या आईला आशीर्वाद द्या." },
  home: { n1: "कुलकर्णी कुटुंब", n2: "", time_text: "पूजा सकाळी 10 वाजता, नंतर भोजन", venue: "फ्लॅट 402, शांती हाइट्स, नाशिक", msg: "आम्ही नव्या घरात प्रवेश करत आहोत. गृहप्रवेश पूजा आणि भोजनासाठी अवश्य या." },
  festival: { n1: "शर्मा कुटुंब", n2: "", time_text: "सकाळी 10 पासून", venue: "आमचे घर, इंदूर", msg: "सत्यनारायण पूजा, प्रसाद आणि भोजनासाठी आपणास सादर निमंत्रण." },
  diwali: { n1: "जोशी कुटुंब", n2: "", time_text: "सायंकाळी 7 पासून", venue: "आमचे घर, अहमदाबाद", msg: "दिवे, फराळ आणि आपल्या माणसांची सोबत. दिवाळीची संध्याकाळ आमच्यासोबत साजरी करा." },
  holi: { n1: "मेहता कुटुंब", n2: "", time_text: "सकाळी 10 पासून", venue: "ग्रीन लॉन्स सोसायटी, जयपूर", msg: "रंग, थंडाई आणि संगीत. चला, आमच्यासोबत होळी खेळूया!" },
  ganesh: { n1: "पाटील कुटुंब", n2: "", time_text: "आरती सायंकाळी 7:30 वाजता", venue: "आमचे घर, दादर, मुंबई", msg: "गणपती बाप्पा घरी येत आहेत. दर्शन, आरती आणि प्रसादासाठी अवश्य या." },
  navratri: { n1: "श्री साई सोसायटी", n2: "", time_text: "रात्री 8 पासून", venue: "सोसायटी मैदान, वडोदरा", msg: "गरबा आणि दांडियाच्या नऊ रात्री. नाचायला तयार होऊन या!" },
  eid: { n1: "कुरेशी कुटुंब", n2: "", time_text: "दुपारी 1 पासून", venue: "आमचे घर, हैदराबाद", msg: "ईद मुबारक! कुटुंब आणि मित्रांसोबतच्या मेजवानीला नक्की या." },
  christmas: { n1: "डिसूझा कुटुंब", n2: "", time_text: "सायंकाळी 7 पासून", venue: "आमचे घर, वांद्रे, मुंबई", msg: "कॅरोल्स, केक आणि भरपूर आनंद. ख्रिसमस ईव्हच्या जेवणाला नक्की या." },
};

/** The occasions with their own sample details (the rest borrow their category's). */
export const SAMPLE_OCCASIONS = Object.keys(SAMPLES);

export function sampleFor(occ: string, lang: Lang = "en"): Sample {
  const set = packOf(lang)?.samples ?? (lang === "hi" ? SAMPLES_HI : lang === "mr" ? SAMPLES_MR : SAMPLES);
  return set[occ] ?? set[categoryOf(occ)] ?? set.wedding;
}

/** Long details, to check that every template keeps what a host types inside its boxes (the template sheet). */
const LONG_SAMPLES: Record<"en" | "hi" | "mr", Sample> = {
  en: {
    n1: "Aishwarya Lakshmi", n2: "Venkataraghavan Iyer", time_text: "7:30 PM onwards, dinner to follow",
    venue: "The Grand Ballroom, Leela Palace, Old Airport Road, Bengaluru",
    msg: "With the blessings of our grandparents and families, we warmly invite you and your family to join us as we begin our journey together. Your presence will make the day complete.",
  },
  hi: {
    n1: "ऐश्वर्या लक्ष्मी", n2: "वेंकटराघवन अय्यर", time_text: "शाम 7:30 बजे से, भोजन के साथ",
    venue: "द ग्रैंड बॉलरूम, लीला पैलेस, ओल्ड एयरपोर्ट रोड, बेंगलुरु",
    msg: "हमारे दादा-दादी और परिवारों के आशीर्वाद से, हम आपको और आपके परिवार को सादर आमंत्रित करते हैं। आपकी उपस्थिति से यह दिन पूरा होगा।",
  },
  mr: {
    n1: "ऐश्वर्या लक्ष्मी", n2: "वेंकटराघवन अय्यर", time_text: "सायं. 7:30 पासून, स्नेहभोजनासह",
    venue: "द ग्रँड बॉलरूम, लीला पॅलेस, ओल्ड एअरपोर्ट रोड, बेंगळुरू",
    msg: "आमच्या आजी-आजोबांच्या आणि कुटुंबीयांच्या आशीर्वादाने, आम्ही आपणास सहकुटुंब सादर निमंत्रित करतो. आपल्या उपस्थितीने हा दिवस पूर्ण होईल.",
  },
};

/** A language's long details: English, Hindi and Marathi here, the newer languages' from their packs. */
export function longSampleFor(lang: Lang): Sample {
  return packOf(lang)?.long ?? (lang === "hi" || lang === "mr" ? LONG_SAMPLES[lang] : LONG_SAMPLES.en);
}

/** A Saturday about six weeks away, written out in each language, so sample dates are always ahead. */
export function sampleDates(now = Date.now()): Record<Lang, string> {
  // Midday UTC is the same calendar day in India, so the weekday cannot slip.
  const t = new Date(now + 42 * 864e5);
  t.setUTCHours(6, 30, 0, 0);
  t.setUTCDate(t.getUTCDate() + ((6 - t.getUTCDay() + 7) % 7));
  const o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" };
  return Object.fromEntries(LANGS.map((l) => [l.id, t.toLocaleDateString(l.locale, o)])) as Record<Lang, string>;
}

// ---------------------------------------------------------------- artwork

const pt = (cx: number, cy: number, r: number, deg: number) => {
  const t = (deg * Math.PI) / 180;
  return [+(cx + r * Math.cos(t)).toFixed(1), +(cy + r * Math.sin(t)).toFixed(1)];
};
/** A four-pointed sparkle. */
const sparkle = (x: number, y: number, r: number, c: string) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c}"/>`;
const star = (cx: number, cy: number, ro: number, ri: number, n: number, c: string) =>
  `<polygon points="${Array.from({ length: n * 2 }, (_, i) => pt(cx, cy, i % 2 ? ri : ro, -90 + (i * 180) / n).join(",")).join(" ")}" fill="${c}"/>`;

/** Each motif is drawn around (150, 155) in a 300 x 400 card, in the design's ink colour b on its background a. */
function motifSvg(m: Motif, a: string, b: string): string {
  switch (m) {
    case "lotus":
      return (
        `<g transform="translate(150 150)" fill="none" stroke="${b}" stroke-width="2">` +
        [0, -35, 35, -70, 70].map((r) => `<ellipse cx="0" cy="-34" rx="14" ry="34" transform="rotate(${r})"/>`).join("") +
        `</g>`
      );
    case "arch":
      return (
        `<path d="M70 250V150a80 80 0 0 1 160 0v100z" fill="none" stroke="${b}" stroke-width="2.5"/>` +
        `<path d="M90 250V155a60 60 0 0 1 120 0v95z" fill="none" stroke="${b}" stroke-width="1.5" opacity=".7"/>` +
        `<circle cx="150" cy="120" r="10" fill="${b}"/>`
      );
    case "sun":
      return (
        `<circle cx="150" cy="150" r="32" fill="${b}"/>` +
        Array.from({ length: 16 })
          .map((_, i) => `<line x1="150" y1="98" x2="150" y2="84" stroke="${b}" stroke-width="3" transform="rotate(${i * 22.5} 150 150)"/>`)
          .join("")
      );
    case "moon":
      return (
        `<circle cx="150" cy="150" r="42" fill="${b}"/><circle cx="168" cy="140" r="38" fill="${a}"/>` +
        `<circle cx="90" cy="100" r="2" fill="${b}"/><circle cx="215" cy="95" r="2.5" fill="${b}"/><circle cx="205" cy="215" r="2" fill="${b}"/>`
      );
    case "rings":
      return (
        `<g fill="none" stroke="${b}" stroke-width="5"><circle cx="128" cy="168" r="40"/><circle cx="172" cy="168" r="40"/></g>` +
        `<path d="M162 115 172 102l10 13-10 12Z" fill="${b}"/><path d="M162 115h20" stroke="${a}" stroke-width="1.5"/>` +
        sparkle(92, 116, 8, b) + sparkle(220, 118, 5, b) + sparkle(214, 222, 6, b)
      );
    case "heart":
      return (
        `<path d="M150 222C98 186 88 140 116 124c16-9 30-2 34 12 4-14 18-21 34-12 28 16 18 62-34 98Z" fill="none" stroke="${b}" stroke-width="4"/>` +
        `<path d="M150 200C116 176 110 148 127 139c10-5 19 0 23 9 4-9 13-14 23-9 17 9 11 37-23 61Z" fill="${b}"/>` +
        sparkle(94, 112, 7, b) + sparkle(208, 104, 5, b) + sparkle(216, 192, 4, b)
      );
    case "cake":
      return (
        `<line x1="78" y1="226" x2="222" y2="226" stroke="${b}" stroke-width="3" stroke-linecap="round"/>` +
        `<rect x="92" y="168" width="116" height="56" rx="6" fill="none" stroke="${b}" stroke-width="3"/>` +
        `<rect x="110" y="132" width="80" height="36" rx="5" fill="${b}"/>` +
        `<path d="M92 186c10 10 19 10 29 0s19-10 29 0 19 10 29 0 19-10 29 0" fill="none" stroke="${b}" stroke-width="3"/>` +
        [130, 150, 170].map((x) => `<rect x="${x - 3}" y="108" width="6" height="24" rx="2" fill="${b}"/><path d="M${x} 90c7 8 7 13 0 15-7-2-7-7 0-15Z" fill="${b}"/>`).join("") +
        `<g fill="${a}"><circle cx="124" cy="150" r="3"/><circle cx="150" cy="146" r="3"/><circle cx="176" cy="150" r="3"/></g>`
      );
    case "balloons": {
      const one = (cx: number, cy: number, rx: number, ry: number, solid: boolean, op = 1) =>
        `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${solid ? `fill="${b}" opacity="${op}"` : `fill="none" stroke="${b}" stroke-width="3"`}/>` +
        `<path d="M${cx - 5} ${cy + ry + 6}h10l-5-7Z" fill="${b}"/>`;
      return (
        `<g fill="none" stroke="${b}" stroke-width="1.6"><path d="M114 163c-4 22 18 40 36 66"/><path d="M158 148c6 26-10 52-8 81"/><path d="M194 173c0 24-26 34-44 56"/></g>` +
        one(114, 126, 25, 31, true) + one(158, 108, 28, 34, false) + one(194, 138, 23, 29, true, 0.7) +
        `<path d="M104 112c2-8 8-13 14-14" stroke="${a}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>` +
        `<path d="M144 236l6-7 6 7" fill="none" stroke="${b}" stroke-width="2"/>`
      );
    }
    case "confetti": {
      const bits: [number, number, number][] = [
        [78, 96, 20], [104, 214, -30], [212, 92, 45], [230, 176, 15], [84, 168, 60], [196, 226, -50],
        [128, 82, -15], [176, 70, 35], [236, 128, -40], [66, 128, 10], [150, 236, 70], [118, 250, 25],
      ];
      return (
        star(150, 155, 46, 18, 8, b) + `<circle cx="150" cy="155" r="9" fill="${a}"/>` +
        bits.map(([x, y, r], i) => `<rect x="${x - 5}" y="${y - 2.5}" width="10" height="5" rx="1" fill="${b}" opacity="${i % 3 ? 0.65 : 1}" transform="rotate(${r} ${x} ${y})"/>`).join("") +
        `<g fill="none" stroke="${b}" stroke-width="2" stroke-linecap="round"><path d="M56 82c10 4 6 14 16 18s6 14 16 18"/><path d="M244 206c-10-4-6-14-16-18s-6-14-16-18"/></g>` +
        `<circle cx="98" cy="130" r="3" fill="${b}"/><circle cx="208" cy="140" r="3.5" fill="${b}"/><circle cx="180" cy="208" r="2.5" fill="${b}"/>`
      );
    }
    case "diya":
      return (
        [-150, -120, -60, -30].map((deg) => {
          const [x1, y1] = pt(150, 132, 44, deg);
          const [x2, y2] = pt(150, 132, 58, deg);
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${b}" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>`;
        }).join("") +
        `<path d="M150 98c20 26 20 48 0 62-20-14-20-36 0-62Z" fill="${b}"/>` +
        `<path d="M150 126c8 11 8 22 0 28-8-6-8-17 0-28Z" fill="${a}"/>` +
        `<path d="M86 172h128c-6 34-34 52-64 52s-58-18-64-52Z" fill="${b}"/>` +
        `<path d="M212 174c10-2 18-8 22-17" fill="none" stroke="${b}" stroke-width="5" stroke-linecap="round"/>` +
        `<g fill="${a}"><circle cx="120" cy="190" r="4"/><circle cx="150" cy="197" r="4"/><circle cx="180" cy="190" r="4"/></g>` +
        `<path d="M126 228h48l-7 10h-34Z" fill="${b}"/>`
      );
    case "rangoli":
      return (
        `<g transform="translate(150 158)">` +
        Array.from({ length: 8 }, (_, i) => `<path d="M0-70C14-52 14-34 0-24-14-34-14-52 0-70Z" fill="none" stroke="${b}" stroke-width="2.5" transform="rotate(${i * 45})"/>`).join("") +
        Array.from({ length: 8 }, (_, i) => `<path d="M0-46C8-36 8-28 0-22-8-28-8-36 0-46Z" fill="${b}" transform="rotate(${22.5 + i * 45})"/>`).join("") +
        Array.from({ length: 16 }, (_, i) => `<circle cx="0" cy="-82" r="3" fill="${b}" transform="rotate(${i * 22.5})"/>`).join("") +
        `<circle r="22" fill="none" stroke="${b}" stroke-width="2"/><circle r="15" fill="${b}"/><circle r="7" fill="${a}"/></g>`
      );
    case "splash": {
      const hues = ["#e91e63", "#00acc1", "#ff9800", "#7cb342", "#8e24aa"];
      const blobs: [number, number, number][] = [[116, 128, 34], [184, 122, 30], [150, 178, 38], [104, 200, 24], [198, 198, 26]];
      const drops: [number, number, number, number][] = [
        [70, 104, 5, 0], [86, 150, 4, 0], [222, 92, 5, 1], [236, 140, 4, 1], [130, 232, 5, 2], [176, 236, 4, 2], [72, 214, 4, 3], [236, 226, 5, 4], [150, 96, 4, 2],
      ];
      return (
        blobs.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hues[i]}" opacity=".85"/>`).join("") +
        drops.map(([x, y, r, h]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${hues[h]}"/>`).join("")
      );
    }
    case "dandiya": {
      const bands = (x1: number, y1: number, x2: number, y2: number) =>
        [0.2, 0.3, 0.72, 0.82].map((t) => {
          const x = x1 + (x2 - x1) * t;
          const y = y1 + (y2 - y1) * t;
          const len = Math.hypot(x2 - x1, y2 - y1);
          const nx = (-(y2 - y1) / len) * 6;
          const ny = ((x2 - x1) / len) * 6;
          return `<line x1="${(x - nx).toFixed(1)}" y1="${(y - ny).toFixed(1)}" x2="${(x + nx).toFixed(1)}" y2="${(y + ny).toFixed(1)}" stroke="${a}" stroke-width="2.5"/>`;
        }).join("");
      return (
        `<g stroke="${b}" stroke-width="8" stroke-linecap="round"><line x1="98" y1="224" x2="186" y2="102"/><line x1="202" y1="224" x2="114" y2="102"/></g>` +
        bands(98, 224, 186, 102) + bands(202, 224, 114, 102) +
        `<circle cx="186" cy="100" r="7" fill="${b}"/><circle cx="114" cy="100" r="7" fill="${b}"/>` +
        `<g stroke="${b}" stroke-width="2" stroke-linecap="round"><path d="M190 106l10 14M182 108l4 16M110 106l-10 14M118 108l-4 16"/></g>` +
        sparkle(150, 80, 9, b) + sparkle(82, 146, 6, b) + sparkle(220, 152, 6, b)
      );
    }
    case "toran": {
      const on = (t: number) => [+((1 - t) ** 2 * 36 + 2 * (1 - t) * t * 150 + t * t * 264).toFixed(1), +((1 - t) ** 2 * 70 + 2 * (1 - t) * t * 116 + t * t * 70).toFixed(1)];
      const flowers = Array.from({ length: 13 }, (_, i) => on(i / 12));
      const strands = [2, 4, 8, 10].map((i) => on(i / 12));
      return (
        `<path d="M36 70Q150 116 264 70" fill="none" stroke="${b}" stroke-width="2"/>` +
        strands.map(([x, y]) =>
          `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 34}" stroke="${b}" stroke-width="1.5"/>` +
          [12, 24].map((d) => `<circle cx="${x}" cy="${y + d}" r="4.5" fill="${b}"/>`).join("") +
          `<path d="M${x} ${y + 34}c6 6 6 14 0 20-6-6-6-14 0-20Z" fill="${b}"/>`).join("") +
        flowers.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${b}"/><circle cx="${x}" cy="${y}" r="3" fill="${a}"/>`).join("") +
        `<path d="M150 146c24 22 32 46 24 62-6 10-42 10-48 0-8-16 0-40 24-62Z" fill="${b}"/>` +
        `<path d="M150 150v62M138 162c-6 14-7 32-2 48M162 162c6 14 7 32 2 48" stroke="${a}" stroke-width="2" fill="none"/>` +
        `<path d="M108 224h84" stroke="${b}" stroke-width="4" stroke-linecap="round"/>`
      );
    }
    case "tree":
      return (
        `<path d="M150 94l46 58h-22l34 50H92l34-50h-22Z" fill="none" stroke="${b}" stroke-width="3.5" stroke-linejoin="round"/>` +
        `<rect x="141" y="202" width="18" height="22" rx="2" fill="${b}"/>` +
        star(150, 84, 13, 5.5, 5, b) +
        `<path d="M118 162q32 14 62-4M106 196q44 14 88-6" stroke="${b}" stroke-width="2" fill="none" opacity=".7"/>` +
        `<g fill="${b}"><circle cx="134" cy="140" r="5"/><circle cx="166" cy="148" r="5"/><circle cx="120" cy="186" r="5"/><circle cx="152" cy="176" r="5"/><circle cx="184" cy="188" r="5"/></g>` +
        `<g fill="${b}" opacity=".55"><circle cx="76" cy="104" r="2.5"/><circle cx="222" cy="96" r="3"/><circle cx="236" cy="168" r="2.5"/><circle cx="70" cy="196" r="3"/></g>`
      );
  }
}

/** The artwork's height, in units of its 300 width, at the card's own 9:16 shape. */
const CARD_H = 1600 / 3;
const u = (n: number) => String(+n.toFixed(2));

/**
 * SVG artwork for a design. Only constants from this file reach the markup. Drawn 300 x 400; with card, at the
 * card's 9:16 shape for lists of designs (components/DesignArt.tsx): the same artwork centred on a taller card, a
 * scene's 9:16 picture, the club's poster with more night sky.
 */
export function artSvg(d: Design, opts: { noName?: boolean; crop?: boolean; card?: boolean } = {}): string {
  const h = opts.card && !opts.crop ? CARD_H : 400;
  if (d.x === "club") return clubPosterSvg(d.n, { card: h !== 400 });
  if (d.s) {
    return `<svg viewBox="0 0 300 ${u(h)}" role="img" aria-label="${d.n}" xmlns="http://www.w3.org/2000/svg"><image href="/scenes/${d.s}/thumb.webp" width="300" height="${u(h)}" preserveAspectRatio="xMidYMid slice"/></svg>`;
  }
  const label = opts.noName
    ? ""
    : `<text x="150" y="310" text-anchor="middle" style="font-family:var(--legacy-display,Georgia,serif)" font-size="24" fill="${d.b}">${d.n}</text>` +
      `<line x1="110" y1="330" x2="190" y2="330" stroke="${d.b}" stroke-width="1.2"/>`;
  const viewBox = opts.crop ? "20 40 260 230" : `0 0 300 ${u(h)}`;
  const art = motifSvg(d.m, d.a, d.b) + label;
  return (
    `<svg viewBox="${viewBox}" role="img" aria-label="${d.n}" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="300" height="${u(h)}" fill="${d.a}"/>` +
    `<rect x="14" y="14" width="272" height="${u(h - 28)}" rx="6" fill="none" stroke="${d.b}" stroke-width="1.5" opacity=".8"/>` +
    (h === 400 ? art : `<g transform="translate(0 ${u((h - 400) / 2)})">${art}</g>`) +
    `</svg>`
  );
}

/** A category's motif alone, drawn large on its colour band (decorative). */
export function categoryArt(c: Category): string {
  return `<svg viewBox="40 50 220 210" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${motifSvg(c.m, c.a, c.b)}</svg>`;
}
