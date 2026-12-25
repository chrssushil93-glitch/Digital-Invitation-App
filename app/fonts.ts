import {
  Amita, Arima, Atma, Baloo_2, Baloo_Bhai_2, Baloo_Chettan_2, Baloo_Da_2, Baloo_Paaji_2, Baloo_Tamma_2, Baloo_Tammudu_2, Baloo_Thambi_2,
  Bodoni_Moda, Chilanka, Cinzel, Cormorant_Garamond, Eczar, Farsan, Fraunces, Galada, Great_Vibes, Hind_Guntur, Hind_Madurai,
  Hind_Siliguri, Hind_Vadodara, Kavivanar, Manjari, Montserrat, Mukta_Mahee, Noto_Sans_Kannada, Noto_Serif_Bengali, Noto_Serif_Gurmukhi,
  Noto_Serif_Kannada, Noto_Serif_Malayalam, Noto_Serif_Tamil, Noto_Serif_Telugu, Pinyon_Script, Ramaraja, Rasa, Shrikhand, Tiro_Bangla,
  Tiro_Devanagari_Marathi, Tiro_Gurmukhi, Tiro_Kannada, Tiro_Tamil, Tiro_Telugu, Yatra_One,
} from "next/font/google";

// The faces the invitation templates are set in (lib/docfonts.ts says which template uses which).
// They are served from this site like the interface fonts, and none is preloaded: a browser downloads
// a face only when a card on screen uses it, and only the alphabet it needs.
// (The font loader reads these options at build time, so each call spells them out.)
const cormorant = Cormorant_Garamond({ display: "swap", preload: false, subsets: ["latin"], weight: ["300", "400", "500", "600"], style: ["normal", "italic"], variable: "--t-cormorant" });
const cinzel = Cinzel({ display: "swap", preload: false, subsets: ["latin"], variable: "--t-cinzel" });
const greatVibes = Great_Vibes({ display: "swap", preload: false, subsets: ["latin"], weight: "400", variable: "--t-greatvibes" });
const pinyon = Pinyon_Script({ display: "swap", preload: false, subsets: ["latin"], weight: "400", variable: "--t-pinyon" });
const montserrat = Montserrat({ display: "swap", preload: false, subsets: ["latin"], variable: "--t-montserrat" });
const bodoni = Bodoni_Moda({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--t-bodoni" });
const fraunces = Fraunces({ display: "swap", preload: false, subsets: ["latin"], style: ["normal", "italic"], variable: "--t-fraunces" });
const yatra = Yatra_One({ display: "swap", preload: false, subsets: ["devanagari", "latin"], weight: "400", variable: "--t-yatra" });
const amita = Amita({ display: "swap", preload: false, subsets: ["devanagari", "latin"], weight: ["400", "700"], variable: "--t-amita" });
const baloo = Baloo_2({ display: "swap", preload: false, subsets: ["devanagari", "latin"], variable: "--t-baloo" });
const eczar = Eczar({ display: "swap", preload: false, subsets: ["devanagari", "latin"], variable: "--t-eczar" });
const tiroMr = Tiro_Devanagari_Marathi({ display: "swap", preload: false, subsets: ["devanagari", "latin"], weight: "400", style: ["normal", "italic"], variable: "--t-tiromr" });

// The seven other Indian alphabets: for each role a Devanagari face plays on a card (lib/docfonts.ts ROLE),
// the alphabet's own face where there is one. Variables are --s-<language>-<role>; Malayalam's festive face
// is Arima, which also draws Tamil, so the two share one. Fonts with "math" or "symbols" subsets are left
// out: the loader writes every subset, and those would draw stars, ticks and emoji on every page.
const guSerif = Rasa({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gujarati"], variable: "--s-gu-serif" });
const guFestive = Shrikhand({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gujarati"], weight: "400", variable: "--s-gu-festive" });
const guCalligraphy = Farsan({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gujarati"], weight: "400", variable: "--s-gu-calligraphy" });
const guRounded = Baloo_Bhai_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gujarati"], variable: "--s-gu-rounded" });
const guSans = Hind_Vadodara({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gujarati"], weight: ["400", "500", "600"], variable: "--s-gu-sans" });
const taSerif = Tiro_Tamil({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil"], weight: "400", variable: "--s-ta-serif" });
const taStrong = Noto_Serif_Tamil({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil"], variable: "--s-ta-strong" });
const taFestive = Arima({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil", "malayalam"], weight: "700", variable: "--s-ta-festive" });
const taCalligraphy = Kavivanar({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil"], weight: "400", variable: "--s-ta-calligraphy" });
const taRounded = Baloo_Thambi_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil"], variable: "--s-ta-rounded" });
const taSans = Hind_Madurai({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["tamil"], weight: ["400", "500", "600"], variable: "--s-ta-sans" });
const knSerif = Tiro_Kannada({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["kannada"], weight: "400", variable: "--s-kn-serif" });
const knStrong = Noto_Serif_Kannada({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["kannada"], variable: "--s-kn-strong" });
const knRounded = Baloo_Tamma_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["kannada"], variable: "--s-kn-rounded" });
const knSans = Noto_Sans_Kannada({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["kannada"], variable: "--s-kn-sans" });
const teSerif = Tiro_Telugu({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["telugu"], weight: "400", variable: "--s-te-serif" });
const teStrong = Noto_Serif_Telugu({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["telugu"], variable: "--s-te-strong" });
const teFestive = Ramaraja({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["telugu"], weight: "400", variable: "--s-te-festive" });
const teRounded = Baloo_Tammudu_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["telugu"], variable: "--s-te-rounded" });
const teSans = Hind_Guntur({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["telugu"], weight: ["400", "500", "600"], variable: "--s-te-sans" });
const mlSerif = Noto_Serif_Malayalam({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["malayalam"], variable: "--s-ml-serif" });
const mlCalligraphy = Chilanka({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["malayalam"], weight: "400", variable: "--s-ml-calligraphy" });
const mlRounded = Baloo_Chettan_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["malayalam"], variable: "--s-ml-rounded" });
const mlSans = Manjari({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["malayalam"], weight: ["400", "700"], variable: "--s-ml-sans" });
const bnSerif = Tiro_Bangla({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], weight: "400", variable: "--s-bn-serif" });
const bnStrong = Noto_Serif_Bengali({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], variable: "--s-bn-strong" });
const bnFestive = Galada({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], weight: "400", variable: "--s-bn-festive" });
const bnCalligraphy = Atma({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], weight: ["400", "700"], variable: "--s-bn-calligraphy" });
const bnRounded = Baloo_Da_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], variable: "--s-bn-rounded" });
const bnSans = Hind_Siliguri({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["bengali"], weight: ["400", "500", "600"], variable: "--s-bn-sans" });
const paSerif = Tiro_Gurmukhi({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gurmukhi"], weight: "400", variable: "--s-pa-serif" });
const paStrong = Noto_Serif_Gurmukhi({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gurmukhi"], variable: "--s-pa-strong" });
const paRounded = Baloo_Paaji_2({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gurmukhi"], variable: "--s-pa-rounded" });
const paSans = Mukta_Mahee({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["gurmukhi"], weight: ["400", "500", "600"], variable: "--s-pa-sans" });

const indic = [
  guSerif, guFestive, guCalligraphy, guRounded, guSans, taSerif, taStrong, taFestive, taCalligraphy, taRounded, taSans,
  knSerif, knStrong, knRounded, knSans, teSerif, teStrong, teFestive, teRounded, teSans, mlSerif, mlCalligraphy, mlRounded, mlSans,
  bnSerif, bnStrong, bnFestive, bnCalligraphy, bnRounded, bnSans, paSerif, paStrong, paRounded, paSans,
];

/** Class names that define the --t-* and --s-* font variables; the root layout puts them on <html>. */
export const templateFontVars = [cormorant, cinzel, greatVibes, pinyon, montserrat, bodoni, fraunces, yatra, amita, baloo, eczar, tiroMr, ...indic]
  .map((f) => f.variable)
  .join(" ");
