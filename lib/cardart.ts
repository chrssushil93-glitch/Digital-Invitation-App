import type { Lang } from "./designs";
import { lightness, mixHex, type L10n, type Theme } from "./doc";
import type { OrnId } from "./ornaments";

/**
 * What the host can add to a card in the editor (lib/layout.ts stores it): ornaments, dividers and
 * stickers drawn from the ornament library, icons, shapes and ready-made lines of text, plus colours,
 * backgrounds and entrance animations. Everything here is a closed list, so a stored card can only
 * ever name things that exist.
 *
 * Ornaments and dividers take the template's colours (ink, accent, soft, foil), so they change with the
 * template; stickers keep their own colours, like a printed sticker.
 */

// ---------------------------------------------------------------- colours

/** A colour on the card: one of the template's (theme) or a hex colour. */
export type Colour = "ink" | "accent" | "soft" | "bg" | "foil" | `#${string}`;
export const THEME_COLOURS: { id: Colour; label: string }[] = [
  { id: "ink", label: "Template ink" },
  { id: "accent", label: "Template accent" },
  { id: "soft", label: "Template soft" },
  { id: "foil", label: "Foil" },
  { id: "bg", label: "Template paper" },
];
/** Colours that suit invitations, beside the template's own. */
export const SWATCHES: { id: `#${string}`; label: string }[] = [
  { id: "#ffffff", label: "White" },
  { id: "#f8f1e4", label: "Ivory" },
  { id: "#1c1714", label: "Ink black" },
  { id: "#6b1428", label: "Maroon" },
  { id: "#b3261e", label: "Sindoor red" },
  { id: "#d6336c", label: "Rani pink" },
  { id: "#e8892a", label: "Marigold" },
  { id: "#f2b632", label: "Haldi yellow" },
  { id: "#c9a24a", label: "Gold" },
  { id: "#2f7a4f", label: "Emerald" },
  { id: "#0f6e6e", label: "Peacock" },
  { id: "#2c4a9a", label: "Royal blue" },
  { id: "#5b2a86", label: "Purple" },
  { id: "#8a8f98", label: "Silver" },
];
export const isColour = (v: unknown): v is Colour =>
  typeof v === "string" && (THEME_COLOURS.some((c) => c.id === v) || /^#[0-9a-f]{6}$/i.test(v));

// ---------------------------------------------------------------- backgrounds

export type Paper = { id: string; label: string; css: string; dark: boolean };
/** Plain papers and gradients that can stand in for the template's artwork. */
export const PAPERS: Paper[] = [
  { id: "ivory", label: "Ivory", css: "#f8f1e4", dark: false },
  { id: "blush", label: "Blush", css: "#f6e1e1", dark: false },
  { id: "sage", label: "Sage", css: "#e3ebe0", dark: false },
  { id: "sky", label: "Sky", css: "#e2ecf5", dark: false },
  { id: "haldi", label: "Haldi", css: "#fbe7a1", dark: false },
  { id: "maroon", label: "Maroon", css: "#5c0f1e", dark: true },
  { id: "emerald", label: "Emerald", css: "#0f3d33", dark: true },
  { id: "midnight", label: "Midnight", css: "#14213d", dark: true },
  { id: "dawn", label: "Dawn", css: "linear-gradient(180deg,#fff4e0 0%,#ffd9c0 55%,#f7b6b0 100%)", dark: false },
  { id: "petal", label: "Petal", css: "linear-gradient(160deg,#fdf2f4 0%,#f3d1d9 100%)", dark: false },
  { id: "mint", label: "Mint", css: "linear-gradient(180deg,#f1f8f1 0%,#cfe6d6 100%)", dark: false },
  { id: "royal", label: "Royal", css: "radial-gradient(120% 80% at 50% 35%,#86203a 0%,#5c0f1e 60%,#33060f 100%)", dark: true },
  { id: "peacock", label: "Peacock", css: "radial-gradient(120% 80% at 50% 35%,#15625e 0%,#0b3f3d 65%,#062523 100%)", dark: true },
  { id: "dusk", label: "Dusk", css: "linear-gradient(180deg,#2b1b3d 0%,#5b2a5e 60%,#9c4a6a 100%)", dark: true },
  { id: "night", label: "Night", css: "radial-gradient(110% 70% at 50% 20%,#2a3567 0%,#141a38 60%,#0a0d1f 100%)", dark: true },
];
export const paperBy = (id: string) => PAPERS.find((p) => p.id === id);

/** A stored paper (an id or a hex colour) as CSS, with the colour it mostly is and whether it is dark. */
export function paperOf(paper: string): { css: string; base: string; dark: boolean } | null {
  const p = paperBy(paper);
  const css = p ? p.css : /^#[0-9a-f]{6}$/i.test(paper) ? paper : "";
  if (!css) return null;
  const base = /#[0-9a-f]{6}/i.exec(css)?.[0] ?? "#ffffff";
  return { css, base, dark: p ? p.dark : (lightness(base) ?? 1) < 0.5 };
}

const LIGHT_INK = "#fbf3e4";
const DARK_INK = "#2a1d17";
/**
 * The template's colours on a paper the host chose: any of ink, accent and soft that would not stand out
 * from it turns light on a dark paper and dark on a light one, so the text stays readable on any paper.
 */
export function themeOnPaper(t: Theme, paper: string): Theme {
  const p = paperOf(paper);
  if (!p) return t;
  const L = lightness(p.base) ?? (p.dark ? 0 : 1);
  const clear = (c: string) => {
    const l = lightness(c);
    return l === null || Math.abs(l - L) >= 0.4;
  };
  const ink = clear(t.ink) ? t.ink : p.dark ? LIGHT_INK : DARK_INK;
  return {
    ...t,
    bg: p.base,
    ink,
    soft: clear(t.soft) ? t.soft : mixHex(ink, p.base, 0.28),
    accent: clear(t.accent) ? t.accent : ink,
  };
}

/** The template's colours over the host's own photo, where the text turns white (as on the original designs). */
export const themeOnPhoto = (t: Theme): Theme => ({ ...t, ink: "#ffffff", soft: "#f4ede6", accent: "#ffffff" });

// ---------------------------------------------------------------- ornaments, dividers and stickers

export type ArtGroup = "divider" | "ornament" | "sticker";
export type ArtPreset = {
  id: string;
  label: string;
  group: ArtGroup;
  orn: OrnId;
  /** Drawn at this size (artboard units, the card is 900 wide), then scaled with the element. */
  w0: number;
  h0: number;
  /** Width when added, as a share of the card's width (%). */
  dw: number;
  p?: Record<string, number>;
  /** Colours: the template's (recolourable) or fixed ones (stickers). */
  c?: Colour;
  c2?: Colour;
  c3?: Colour;
  cs?: string[];
  /** Whether the host can change its colours. */
  tint: boolean;
};

const PARTY = ["#ff5a5f", "#3ec1d3", "#ffd23f", "#7b61ff", "#2ec27e", "#ff8fb1"];

export const ART: ArtPreset[] = [
  // dividers: lines between pieces of text, in the template's colours
  { id: "div-petal", label: "Petal divider", group: "divider", orn: "divider", w0: 360, h0: 56, dw: 40, p: { style: 0 }, c: "foil", c2: "accent", tint: true },
  { id: "div-diamond", label: "Diamond divider", group: "divider", orn: "divider", w0: 360, h0: 40, dw: 40, p: { style: 1 }, c: "accent", tint: true },
  { id: "div-lozenge", label: "Lozenge divider", group: "divider", orn: "divider", w0: 360, h0: 44, dw: 40, p: { style: 2 }, c: "accent", tint: true },
  { id: "div-dots", label: "Dotted divider", group: "divider", orn: "divider", w0: 300, h0: 30, dw: 34, p: { style: 3 }, c: "accent", tint: true },
  { id: "div-stars", label: "Star band", group: "divider", orn: "starband", w0: 780, h0: 64, dw: 70, c: "accent", tint: true },
  { id: "div-jali", label: "Jali band", group: "divider", orn: "jali", w0: 780, h0: 80, dw: 76, c: "accent", tint: true },
  { id: "div-fan", label: "Deco fan", group: "divider", orn: "decofan", w0: 360, h0: 180, dw: 40, p: { n: 13, sw: 2 }, c: "foil", tint: true },
  { id: "div-sparkle", label: "Sparkle line", group: "divider", orn: "sparkles", w0: 300, h0: 110, dw: 34, p: { n: 3, seed: 4, min: 8, max: 14 }, c: "accent", tint: true },
  // ornaments: frames, arches and motifs, in the template's colours
  { id: "orn-mandala", label: "Mandala", group: "ornament", orn: "mandala", w0: 600, h0: 600, dw: 60, c: "accent", c2: "soft", tint: true },
  { id: "orn-frame", label: "Frame", group: "ornament", orn: "frame", w0: 832, h0: 1532, dw: 92, p: { sw: 4, gap: 20, notch: 42, inner: 0.5 }, c: "foil", tint: true },
  { id: "orn-decoframe", label: "Deco frame", group: "ornament", orn: "decoframe", w0: 780, h0: 1460, dw: 86, p: { sw: 2, gap: 18, step: 26 }, c: "foil", tint: true },
  { id: "orn-corners", label: "Corner flourishes", group: "ornament", orn: "corners", w0: 772, h0: 1472, dw: 86, p: { s: 150, style: 1 }, c: "foil", c2: "accent", tint: true },
  { id: "orn-arch", label: "Arch", group: "ornament", orn: "archsimple", w0: 520, h0: 760, dw: 58, p: { sw: 2, double: 1, gap: 14 }, c: "foil", tint: true },
  { id: "orn-mughal", label: "Mughal arch", group: "ornament", orn: "arch", w0: 560, h0: 820, dw: 62, c: "foil", c2: "accent", tint: true },
  { id: "orn-laurel", label: "Laurel", group: "ornament", orn: "laurel", w0: 600, h0: 600, dw: 60, c: "foil", c2: "accent", tint: true },
  { id: "orn-wreath", label: "Wreath", group: "ornament", orn: "wreath", w0: 600, h0: 600, dw: 60, p: { seed: 8 }, c: "accent", c2: "soft", c3: "foil", tint: true },
  { id: "orn-crescent", label: "Crescent and star", group: "ornament", orn: "crescent", w0: 210, h0: 210, dw: 24, c: "foil", tint: true },
  { id: "orn-stars", label: "Stars", group: "ornament", orn: "stars", w0: 400, h0: 260, dw: 44, p: { n: 9, seed: 3 }, c: "accent", tint: true },
  { id: "orn-sparkles", label: "Sparkles", group: "ornament", orn: "sparkles", w0: 600, h0: 600, dw: 70, p: { n: 9, hole: 0.6, min: 6, max: 13, seed: 12 }, c: "accent", tint: true },
  { id: "orn-music", label: "Music notes", group: "ornament", orn: "music", w0: 420, h0: 300, dw: 46, p: { n: 6, min: 28, max: 46, seed: 9 }, c: "accent", tint: true },
  { id: "orn-leaves", label: "Leafy sprig", group: "ornament", orn: "leaves", w0: 300, h0: 310, dw: 32, c: "accent", c2: "soft", tint: true },
  // stickers: little illustrations in their own colours
  { id: "st-toran", label: "Marigold toran", group: "sticker", orn: "toran", w0: 900, h0: 200, dw: 100, p: { n: 15, y: 14, sag: 18 }, c: "#e8892a", c2: "#3f7d3a", c3: "#f8c851", tint: false },
  { id: "st-swag", label: "Marigold swags", group: "sticker", orn: "swag", w0: 900, h0: 380, dw: 100, p: { n: 3, r: 21, depth: 120 }, c: "#f2a516", c2: "#c4561a", c3: "#f8c851", tint: false },
  { id: "st-strand", label: "Marigold strand", group: "sticker", orn: "strand", w0: 60, h0: 520, dw: 8, c: "#e8892a", c2: "#f8c851", c3: "#c9a24a", tint: false },
  { id: "st-diyas", label: "Diyas", group: "sticker", orn: "diyas", w0: 680, h0: 170, dw: 70, p: { n: 5 }, c: "#b5542a", c2: "#f6c453", c3: "#ffcf6b", tint: false },
  { id: "st-kalash", label: "Kalash", group: "sticker", orn: "kalash", w0: 240, h0: 360, dw: 26, c: "#d9a43c", c2: "#4e7d32", c3: "#b3261e", tint: false },
  { id: "st-lotus", label: "Pink lotus", group: "sticker", orn: "lotus", w0: 300, h0: 200, dw: 32, c: "#e48aa8", c2: "#d6336c", tint: false },
  { id: "st-sunflower", label: "Marigold bloom", group: "sticker", orn: "sunflower", w0: 360, h0: 360, dw: 30, p: { n: 18 }, c: "#f2b632", c2: "#e39b06", tint: false },
  { id: "st-florals", label: "Roses", group: "sticker", orn: "florals", w0: 430, h0: 430, dw: 46, p: { seed: 4 }, c: "#6b2f3a", c2: "#9fb39a", c3: "#e7a69c", tint: false },
  { id: "st-eucalyptus", label: "Eucalyptus", group: "sticker", orn: "eucalyptus", w0: 520, h0: 560, dw: 50, c: "#5b7a63", c2: "#9db5a0", tint: false },
  { id: "st-rings", label: "Rings", group: "sticker", orn: "rings", w0: 220, h0: 170, dw: 26, c: "#c9a24a", c2: "#ffffff", tint: false },
  { id: "st-glasses", label: "Cheers", group: "sticker", orn: "glasses", w0: 400, h0: 300, dw: 40, c: "#c9a24a", c2: "#f2d27a", tint: false },
  { id: "st-balloons", label: "Balloons", group: "sticker", orn: "balloons", w0: 340, h0: 520, dw: 36, c: "#6b6f7a", cs: PARTY, tint: false },
  { id: "st-confetti", label: "Confetti", group: "sticker", orn: "confetti", w0: 600, h0: 600, dw: 80, p: { n: 30, hole: 0.5, size: 16, seed: 5 }, cs: PARTY, tint: false },
  { id: "st-lights", label: "Fairy lights", group: "sticker", orn: "lights", w0: 900, h0: 150, dw: 100, p: { n: 14, sag: 70 }, c: "#3a3d7a", c2: "#c9a24a", cs: ["#f2b84b", "#ff8fb1", "#8fd3ff", "#b6ff9e"], tint: false },
  { id: "st-house", label: "New home", group: "sticker", orn: "house", w0: 560, h0: 470, dw: 50, c: "#7a4a2a", c2: "#4f7a3a", c3: "#e8892a", tint: false },
  { id: "st-dandiya", label: "Dandiya", group: "sticker", orn: "dandiya", w0: 260, h0: 260, dw: 28, c: "#d6336c", c2: "#f2b632", c3: "#2bb673", tint: false },
  { id: "st-bells", label: "Temple bell", group: "sticker", orn: "bells", w0: 90, h0: 420, dw: 10, p: { n: 1 }, c: "#9a6a1f", tint: false },
  { id: "st-kandil", label: "Akash kandil", group: "sticker", orn: "kandil", w0: 130, h0: 440, dw: 14, c: "#d94f6b", c2: "#f2b632", c3: "#ffd27a", tint: false },
  { id: "st-fanoos", label: "Fanoos", group: "sticker", orn: "fanoos", w0: 72, h0: 400, dw: 8, c: "#c9a24a", c2: "#f6d27a", tint: false },
  { id: "st-wreath", label: "Pine wreath", group: "sticker", orn: "wreath", w0: 580, h0: 580, dw: 56, p: { style: 1, seed: 8 }, c: "#1f4d2e", c2: "#3c7a4a", c3: "#b3261e", tint: false },
];
export const artBy = (id: string) => ART.find((a) => a.id === id);
export const ART_GROUPS: { id: ArtGroup; label: string }[] = [
  { id: "divider", label: "Dividers" },
  { id: "ornament", label: "Ornaments" },
  { id: "sticker", label: "Stickers" },
];

// ---------------------------------------------------------------- icons

/** Icons for the card: the site's occasion icons (lib/icons.ts) and line icons for event details. Drawn by components/CardIcon.tsx. */
export const ICON_IDS = [
  "wedding", "engagement", "haldi", "mehendi", "sangeet", "reception", "birthday", "anniversary", "party", "baby",
  "housewarming", "puja", "diwali", "holi", "ganesh", "navratri", "eid", "christmas",
  "heart", "ring", "crown", "cake", "gift", "music", "camera", "pin", "calendar", "clock", "dinner", "drinks", "sun",
  "moon", "flower", "leaf", "bell", "car", "phone", "mail", "dress", "star", "sparkles", "popper",
] as const;
export type IconId = (typeof ICON_IDS)[number];
export const isIconId = (v: unknown): v is IconId => typeof v === "string" && (ICON_IDS as readonly string[]).includes(v);
export const ICON_LABEL: Record<IconId, string> = {
  wedding: "Mandap", engagement: "Engagement ring", haldi: "Haldi bowl", mehendi: "Mehendi hand", sangeet: "Music", reception: "Dinner plate",
  birthday: "Birthday cake", anniversary: "Two rings", party: "Party", baby: "Baby", housewarming: "Home", puja: "Pooja", diwali: "Diya",
  holi: "Colours", ganesh: "Ganesh", navratri: "Dandiya", eid: "Crescent", christmas: "Christmas tree",
  heart: "Heart", ring: "Gem", crown: "Crown", cake: "Cake", gift: "Gift", music: "Music note", camera: "Camera", pin: "Map pin",
  calendar: "Calendar", clock: "Clock", dinner: "Dinner", drinks: "Drinks", sun: "Sun", moon: "Moon", flower: "Flower", leaf: "Leaf",
  bell: "Bell", car: "Car", phone: "Phone", mail: "Envelope", dress: "Dress code", star: "Star", sparkles: "Sparkles", popper: "Party popper",
};

// ---------------------------------------------------------------- shapes

export type ShapeKind = "rect" | "round" | "circle" | "arch" | "line" | "ring" | "frame";
export const SHAPE_KINDS: { id: ShapeKind; label: string; h: number; fill: boolean }[] = [
  { id: "rect", label: "Rectangle", h: 0.6, fill: true },
  { id: "round", label: "Rounded box", h: 0.6, fill: true },
  { id: "circle", label: "Circle", h: 1, fill: true },
  { id: "arch", label: "Arch", h: 1.35, fill: true },
  { id: "line", label: "Line", h: 0, fill: false },
  { id: "ring", label: "Ring", h: 1, fill: false },
  { id: "frame", label: "Frame", h: 1.4, fill: false },
];
export const isShapeKind = (v: unknown): v is ShapeKind => typeof v === "string" && SHAPE_KINDS.some((s) => s.id === v);

// ---------------------------------------------------------------- text

export type TextPreset = { id: string; label: string; text: L10n; f: "display" | "body" | "script"; s: number; caps?: boolean; ls?: number; it?: boolean; c: Colour; w: number };
/** Ready-made lines, in the invitation's language. */
export const TEXT_PRESETS: TextPreset[] = [
  { id: "heading", label: "Heading", text: { en: "Add a heading", hi: "शीर्षक लिखें", mr: "शीर्षक लिहा" }, f: "display", s: 64, c: "ink", w: 80 },
  { id: "script", label: "Script line", text: { en: "With love", hi: "स्नेह सहित", mr: "सस्नेह" }, f: "script", s: 84, c: "accent", w: 80 },
  { id: "body", label: "A line of text", text: { en: "Add a line of text", hi: "यहाँ लिखें", mr: "येथे लिहा" }, f: "body", s: 34, c: "ink", w: 70 },
  { id: "label", label: "Small capitals", text: { en: "Save the date", hi: "तिथि याद रखें", mr: "तारीख लक्षात ठेवा" }, f: "body", s: 26, caps: true, ls: 0.22, c: "soft", w: 70 },
  { id: "ganesh", label: "Shri Ganesh", text: "॥ श्री गणेशाय नमः ॥", f: "body", s: 32, c: "accent", w: 70 },
  { id: "vivah", label: "Shubh Vivah", text: "॥ शुभ विवाह ॥", f: "display", s: 44, c: "foil", w: 70 },
  { id: "families", label: "Families line", text: { en: "Together with their families", hi: "परिवारों के आशीर्वाद से", mr: "कुटुंबीयांच्या आशीर्वादाने" }, f: "body", s: 28, caps: true, ls: 0.16, c: "soft", w: 76 },
  { id: "dinner", label: "Dinner to follow", text: { en: "Dinner and dancing to follow", hi: "इसके बाद भोज और संगीत", mr: "त्यानंतर स्नेहभोजन आणि संगीत" }, f: "body", s: 30, it: true, c: "ink", w: 76 },
  { id: "rsvp", label: "Kindly reply", text: { en: "Kindly reply by", hi: "कृपया उत्तर दें", mr: "कृपया कळवावे" }, f: "body", s: 26, caps: true, ls: 0.18, c: "soft", w: 60 },
];
export const textOf = (t: L10n, lang: Lang) => (typeof t === "string" ? t : t[lang] ?? t.en);

// ---------------------------------------------------------------- animations

/** How an element arrives once the doors open (and the two that keep moving gently). */
export type AnimId = "fade" | "rise" | "zoom" | "slide-l" | "slide-r" | "pop" | "sway" | "twinkle";
export const ANIMS: { id: AnimId; label: string }[] = [
  { id: "fade", label: "Fade in" },
  { id: "rise", label: "Rise" },
  { id: "zoom", label: "Zoom in" },
  { id: "slide-l", label: "From the left" },
  { id: "slide-r", label: "From the right" },
  { id: "pop", label: "Pop" },
  { id: "sway", label: "Sway" },
  { id: "twinkle", label: "Twinkle" },
];
export const isAnim = (v: unknown): v is AnimId => typeof v === "string" && ANIMS.some((a) => a.id === v);
