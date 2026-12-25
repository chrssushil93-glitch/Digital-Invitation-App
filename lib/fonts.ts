import type { Lang } from "@/lib/designs";
import { asLang, SCRIPT_LANG, type NewLang } from "@/lib/langs";
import { PACKS } from "@/lib/lang";
import { INDIC_FACES, type Role } from "@/lib/docfonts";

/**
 * Fonts a host can choose for the names on their invitation. English, Spanish and German invitations get
 * Latin fonts; Hindi and Marathi ones get Devanagari fonts (each of those also draws Latin letters); the other
 * Indian languages get the faces the cards already set their alphabet in (app/fonts.ts, served by the site).
 * The Latin and Devanagari ones are Google Fonts, loaded only on the pages that show them.
 * scale evens out how big each font looks at the same size; weight is the one loaded and used.
 * kind says what the font is like, so a change of language can keep the nearest font of the same kind;
 * v is the CSS variable of a face the site serves itself (no stylesheet link needed).
 */
export type Kind = "script" | "hand" | "serif" | "strong" | "festive" | "royal" | "playful" | "rounded" | "sans";
export type FontOption = { id: string; name: string; family: string; weight: number; scale: number; langs: Lang[]; style: string; kind: Kind; v?: string };

/** Where each kind looks when a language has no font of its own kind, nearest first. */
const CHAIN: Record<Kind, Kind[]> = {
  script: ["script", "hand", "festive", "serif"],
  hand: ["hand", "script", "rounded", "sans"],
  serif: ["serif", "strong", "sans"],
  strong: ["strong", "serif", "festive"],
  festive: ["festive", "playful", "strong", "rounded"],
  royal: ["royal", "strong", "serif"],
  playful: ["playful", "rounded", "festive", "hand"],
  rounded: ["rounded", "playful", "sans"],
  sans: ["sans", "rounded", "serif"],
};

const LATIN: Lang[] = ["en", "es", "es-MX", "de"];

/** How each role of the cards' faces is offered for the names, in the order the picker shows them. */
const ROLE_LOOK: Record<Role, { style: string; kind: Kind; weight: number }> = {
  strong: { style: "Bold classic", kind: "strong", weight: 700 },
  calligraphy: { style: "Calligraphy", kind: "script", weight: 400 },
  festive: { style: "Festive", kind: "festive", weight: 400 },
  serif: { style: "Traditional", kind: "serif", weight: 400 },
  rounded: { style: "Rounded", kind: "rounded", weight: 600 },
  sans: { style: "Clean", kind: "sans", weight: 600 },
};
/** Faces whose weight for the names is not their role's: the only cut loaded, or a fuller one for a light face. */
const WEIGHT: Record<string, number> = { Rasa: 500, Arima: 700, Atma: 700, Manjari: 700 };

/** The other Indian alphabets: every face the cards set them in, at the cards' own scale. A face two alphabets share is one font. */
function indicFonts(): FontOption[] {
  const out: FontOption[] = [];
  for (const [script, faces] of Object.entries(INDIC_FACES) as [keyof typeof INDIC_FACES, (typeof INDIC_FACES)[keyof typeof INDIC_FACES]][]) {
    const lang = SCRIPT_LANG[script];
    for (const role of Object.keys(ROLE_LOOK) as Role[]) {
      const face = faces[role];
      if (!face) continue;
      const [css, scale] = face;
      const family = css.slice(css.indexOf('"') + 1, css.lastIndexOf('"'));
      const id = family.toLowerCase().replace(/ /g, "-");
      const had = out.find((f) => f.id === id);
      if (had) {
        had.langs.push(lang);
        continue;
      }
      const look = ROLE_LOOK[role];
      out.push({ id, name: family, family, weight: WEIGHT[family] ?? look.weight, scale, langs: [lang], style: look.style, kind: look.kind, v: css.slice(4, css.indexOf(")")) });
    }
  }
  return out;
}

export const FONTS: FontOption[] = [
  // English
  { id: "great-vibes", name: "Great Vibes", family: "Great Vibes", weight: 400, scale: 1.05, langs: LATIN, style: "Flowing script", kind: "script" },
  { id: "parisienne", name: "Parisienne", family: "Parisienne", weight: 400, scale: 0.95, langs: LATIN, style: "Elegant script", kind: "script" },
  { id: "dancing", name: "Dancing Script", family: "Dancing Script", weight: 600, scale: 0.9, langs: LATIN, style: "Casual script", kind: "hand" },
  { id: "playfair", name: "Playfair Display", family: "Playfair Display", weight: 500, scale: 0.8, langs: LATIN, style: "Classic serif", kind: "serif" },
  { id: "cormorant", name: "Cormorant Garamond", family: "Cormorant Garamond", weight: 500, scale: 0.9, langs: LATIN, style: "Light serif", kind: "serif" },
  { id: "cinzel", name: "Cinzel", family: "Cinzel", weight: 500, scale: 0.62, langs: LATIN, style: "Royal capitals", kind: "royal" },
  { id: "montserrat", name: "Montserrat", family: "Montserrat", weight: 500, scale: 0.68, langs: LATIN, style: "Modern", kind: "sans" },
  { id: "pacifico", name: "Pacifico", family: "Pacifico", weight: 400, scale: 0.72, langs: LATIN, style: "Playful", kind: "playful" },
  // Hindi and Marathi (Devanagari)
  { id: "rozha", name: "Rozha One", family: "Rozha One", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Bold classic", kind: "strong" },
  { id: "amita", name: "Amita", family: "Amita", weight: 700, scale: 0.85, langs: ["hi", "mr"], style: "Calligraphy", kind: "script" },
  { id: "kalam", name: "Kalam", family: "Kalam", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Handwritten", kind: "hand" },
  { id: "yatra", name: "Yatra One", family: "Yatra One", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Festive", kind: "festive" },
  { id: "tiro-hi", name: "Tiro Devanagari Hindi", family: "Tiro Devanagari Hindi", weight: 400, scale: 0.9, langs: ["hi"], style: "Traditional", kind: "serif" },
  { id: "tiro-mr", name: "Tiro Devanagari Marathi", family: "Tiro Devanagari Marathi", weight: 400, scale: 0.9, langs: ["mr"], style: "Traditional", kind: "serif" },
  { id: "eczar", name: "Eczar", family: "Eczar", weight: 600, scale: 0.8, langs: ["hi", "mr"], style: "Strong serif", kind: "strong" },
  { id: "gotu", name: "Gotu", family: "Gotu", weight: 400, scale: 0.8, langs: ["hi", "mr"], style: "Graceful", kind: "serif" },
  { id: "baloo", name: "Baloo 2", family: "Baloo 2", weight: 600, scale: 0.85, langs: ["hi", "mr"], style: "Rounded", kind: "rounded" },
  { id: "mukta", name: "Mukta", family: "Mukta", weight: 600, scale: 0.8, langs: ["hi", "mr"], style: "Clean", kind: "sans" },
  // Gujarati, Tamil, Kannada, Telugu, Malayalam, Bengali and Punjabi
  ...indicFonts(),
];

/**
 * The chosen font if it exists and suits the invitation's language; a font for another language becomes the
 * nearest font of the same kind in this one (so a change of language keeps the style); otherwise null
 * (the design's own font). Unknown languages read as English.
 */
export function fontFor(lang: string, id: string | null | undefined): FontOption | null {
  const f = FONTS.find((x) => x.id === id);
  if (!f) return null;
  const l = asLang(lang);
  if (f.langs.includes(l)) return f;
  const list = fontsFor(l);
  for (const k of CHAIN[f.kind]) {
    const g = list.find((x) => x.kind === k);
    if (g) return g;
  }
  return list[0] ?? null;
}

export function fontsFor(lang: Lang): FontOption[] {
  return FONTS.filter((f) => f.langs.includes(lang));
}

/** CSS font-family value, with fallbacks that can still draw the names. */
export function fontStack(f: FontOption): string {
  if (f.v) return `var(${f.v}), var(--f-rozha), "Rozha One", var(--indic-serif), serif`;
  return f.langs.includes("en")
    ? `"${f.family}", var(--f-rozha), "Rozha One", Georgia, serif`
    : `"${f.family}", var(--f-rozha), "Rozha One", "Noto Serif Devanagari", serif`;
}

/** The Google Fonts stylesheet for a font; null for a face the site serves itself. */
export function fontCssUrl(f: FontOption): string | null {
  if (f.v) return null;
  return `https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, "+")}:wght@${f.weight}&display=swap`;
}

/** Text shown on the font choices before the host has typed names. */
export const SAMPLE_NAMES: Record<Lang, string> = {
  en: "Meera & Kabir", hi: "मीरा & कबीर", mr: "मीरा & कबीर",
  ...(Object.fromEntries(Object.entries(PACKS).map(([l, p]) => [l, p.names])) as Record<NewLang, string>),
};
