import { Amita, Baloo_2, Bodoni_Moda, Cinzel, Cormorant_Garamond, Eczar, Fraunces, Great_Vibes, Montserrat, Pinyon_Script, Tiro_Devanagari_Marathi, Yatra_One } from "next/font/google";

// The faces the invitation templates are set in (lib/docfonts.ts says which template uses which).
// They are served from this site like the interface fonts, and none is preloaded: a browser downloads
// a face only when a card on screen uses it, and only the alphabet (Latin or Devanagari) it needs.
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

/** Class names that define the --t-* font variables; the root layout puts them on <html>. */
export const templateFontVars = [cormorant, cinzel, greatVibes, pinyon, montserrat, bodoni, fraunces, yatra, amita, baloo, eczar, tiroMr]
  .map((f) => f.variable)
  .join(" ");
