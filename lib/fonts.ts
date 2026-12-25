import type { Lang } from "@/lib/designs";
import type { NewLang } from "@/lib/langs";
import { PACKS } from "@/lib/lang";

/**
 * Fonts a host can choose for the names on their invitation. English invitations get Latin fonts;
 * Hindi and Marathi ones get Devanagari fonts (each of those also draws Latin letters).
 * All are Google Fonts, loaded only on the pages that show them.
 * scale evens out how big each font looks at the same size; weight is the one loaded and used.
 */
export type FontOption = { id: string; name: string; family: string; weight: number; scale: number; langs: Lang[]; style: string };

export const FONTS: FontOption[] = [
  // English
  { id: "great-vibes", name: "Great Vibes", family: "Great Vibes", weight: 400, scale: 1.05, langs: ["en"], style: "Flowing script" },
  { id: "parisienne", name: "Parisienne", family: "Parisienne", weight: 400, scale: 0.95, langs: ["en"], style: "Elegant script" },
  { id: "dancing", name: "Dancing Script", family: "Dancing Script", weight: 600, scale: 0.9, langs: ["en"], style: "Casual script" },
  { id: "playfair", name: "Playfair Display", family: "Playfair Display", weight: 500, scale: 0.8, langs: ["en"], style: "Classic serif" },
  { id: "cormorant", name: "Cormorant Garamond", family: "Cormorant Garamond", weight: 500, scale: 0.9, langs: ["en"], style: "Light serif" },
  { id: "cinzel", name: "Cinzel", family: "Cinzel", weight: 500, scale: 0.62, langs: ["en"], style: "Royal capitals" },
  { id: "montserrat", name: "Montserrat", family: "Montserrat", weight: 500, scale: 0.68, langs: ["en"], style: "Modern" },
  { id: "pacifico", name: "Pacifico", family: "Pacifico", weight: 400, scale: 0.72, langs: ["en"], style: "Playful" },
  // Hindi and Marathi (Devanagari)
  { id: "rozha", name: "Rozha One", family: "Rozha One", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Bold classic" },
  { id: "amita", name: "Amita", family: "Amita", weight: 700, scale: 0.85, langs: ["hi", "mr"], style: "Calligraphy" },
  { id: "kalam", name: "Kalam", family: "Kalam", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Handwritten" },
  { id: "yatra", name: "Yatra One", family: "Yatra One", weight: 400, scale: 0.9, langs: ["hi", "mr"], style: "Festive" },
  { id: "tiro-hi", name: "Tiro Devanagari Hindi", family: "Tiro Devanagari Hindi", weight: 400, scale: 0.9, langs: ["hi"], style: "Traditional" },
  { id: "tiro-mr", name: "Tiro Devanagari Marathi", family: "Tiro Devanagari Marathi", weight: 400, scale: 0.9, langs: ["mr"], style: "Traditional" },
  { id: "eczar", name: "Eczar", family: "Eczar", weight: 600, scale: 0.8, langs: ["hi", "mr"], style: "Strong serif" },
  { id: "gotu", name: "Gotu", family: "Gotu", weight: 400, scale: 0.8, langs: ["hi", "mr"], style: "Graceful" },
  { id: "baloo", name: "Baloo 2", family: "Baloo 2", weight: 600, scale: 0.85, langs: ["hi", "mr"], style: "Rounded" },
  { id: "mukta", name: "Mukta", family: "Mukta", weight: 600, scale: 0.8, langs: ["hi", "mr"], style: "Clean" },
];

/** The chosen font if it exists and suits the invitation's language; otherwise null (the design's own font). */
export function fontFor(lang: string, id: string | null | undefined): FontOption | null {
  const f = FONTS.find((x) => x.id === id);
  return f && f.langs.includes(lang === "hi" || lang === "mr" ? lang : "en") ? f : null;
}

export function fontsFor(lang: Lang): FontOption[] {
  return FONTS.filter((f) => f.langs.includes(lang));
}

/** CSS font-family value, with fallbacks that can still draw the names. */
export function fontStack(f: FontOption): string {
  return f.langs.includes("en")
    ? `"${f.family}", var(--f-rozha), "Rozha One", Georgia, serif`
    : `"${f.family}", var(--f-rozha), "Rozha One", "Noto Serif Devanagari", serif`;
}

export function fontCssUrl(f: FontOption): string {
  return `https://fonts.googleapis.com/css2?family=${f.family.replace(/ /g, "+")}:wght@${f.weight}&display=swap`;
}

/** Text shown on the font choices before the host has typed names. */
export const SAMPLE_NAMES: Record<Lang, string> = {
  en: "Meera & Kabir", hi: "मीरा & कबीर", mr: "मीरा & कबीर",
  ...(Object.fromEntries(Object.entries(PACKS).map(([l, p]) => [l, p.names])) as Record<NewLang, string>),
};
