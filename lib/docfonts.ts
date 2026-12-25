import { scriptOf, type Lang, type Script } from "@/lib/langs";
import { INDIC_W } from "@/lib/indicwidths";

/**
 * The typefaces invitation templates are set in. Each Latin face has a Devanagari partner, so the same
 * template reads well in English, Hindi and Marathi: a font stack lists the Latin face first and the
 * browser takes Devanagari letters from the partner. Faces that draw both alphabets (Yatra One, Amita,
 * Baloo 2, Eczar) are their own partner. The variables are defined in app/fonts.ts and app/layout.tsx.
 *
 * scale is how big the face looks at a given size compared with the others (the same idea as
 * lib/fonts.ts), so a host's own choice of font for the names can stand in at a matching size.
 */
export type TFontId =
  | "cormorant" | "cinzel" | "greatvibes" | "pinyon" | "montserrat" | "bodoni" | "fraunces" | "playfair" | "dmsans"
  | "yatra" | "amita" | "baloo" | "eczar" | "tiro" | "rozha" | "hind";

/** dv: for faces that draw Devanagari, the average advance of a letter in em (a vowel sign counts with its letter). */
type Face = { css: string; scale: number; dv?: number; deva: TFontId; generic: "serif" | "sans-serif" | "cursive" };

const F: Record<TFontId, Face> = {
  cormorant: { css: 'var(--t-cormorant),"Cormorant Garamond"', scale: 0.9, deva: "tiro", generic: "serif" },
  cinzel: { css: 'var(--t-cinzel),"Cinzel"', scale: 0.66, deva: "rozha", generic: "serif" },
  greatvibes: { css: 'var(--t-greatvibes),"Great Vibes"', scale: 1.05, deva: "amita", generic: "cursive" },
  pinyon: { css: 'var(--t-pinyon),"Pinyon Script"', scale: 0.95, deva: "amita", generic: "cursive" },
  montserrat: { css: 'var(--t-montserrat),"Montserrat"', scale: 0.7, deva: "hind", generic: "sans-serif" },
  bodoni: { css: 'var(--t-bodoni),"Bodoni Moda"', scale: 0.78, deva: "eczar", generic: "serif" },
  fraunces: { css: 'var(--t-fraunces),"Fraunces"', scale: 0.78, deva: "eczar", generic: "serif" },
  playfair: { css: 'var(--f-playfair),"Playfair Display"', scale: 0.8, deva: "tiro", generic: "serif" },
  dmsans: { css: 'var(--f-dmsans),"DM Sans"', scale: 0.75, deva: "hind", generic: "sans-serif" },
  yatra: { css: 'var(--t-yatra),"Yatra One"', scale: 0.9, dv: 0.695, deva: "yatra", generic: "serif" },
  amita: { css: 'var(--t-amita),"Amita"', scale: 0.85, dv: 0.694, deva: "amita", generic: "cursive" },
  baloo: { css: 'var(--t-baloo),"Baloo 2"', scale: 0.85, dv: 0.648, deva: "baloo", generic: "sans-serif" },
  eczar: { css: 'var(--t-eczar),"Eczar"', scale: 0.8, dv: 0.659, deva: "eczar", generic: "serif" },
  tiro: { css: 'var(--f-tiro),"Tiro Devanagari Hindi"', scale: 0.9, dv: 0.668, deva: "tiro", generic: "serif" },
  rozha: { css: 'var(--f-rozha),"Rozha One"', scale: 0.9, dv: 0.671, deva: "rozha", generic: "serif" },
  hind: { css: 'var(--f-hind),"Hind"', scale: 0.8, dv: 0.643, deva: "hind", generic: "sans-serif" },
};

export const isFontId = (v: unknown): v is TFontId => typeof v === "string" && v in F;

/** The faces by name, for the editor's font list: Latin faces first, then the ones that also draw Devanagari. */
export const FONT_LABEL: Record<TFontId, string> = {
  cormorant: "Cormorant Garamond", cinzel: "Cinzel", greatvibes: "Great Vibes", pinyon: "Pinyon Script", montserrat: "Montserrat",
  bodoni: "Bodoni Moda", fraunces: "Fraunces", playfair: "Playfair Display", dmsans: "DM Sans", yatra: "Yatra One", amita: "Amita",
  baloo: "Baloo 2", eczar: "Eczar", tiro: "Tiro Devanagari", rozha: "Rozha One", hind: "Hind",
};
export const FONT_IDS = Object.keys(FONT_LABEL) as TFontId[];

/**
 * What each Devanagari face does on a card. The other Indian alphabets have a face for each role where one
 * exists, so a template keeps its character in Tamil or Bengali: its serif stays a serif, its festive
 * display face a festive one.
 */
export type Role = "serif" | "strong" | "festive" | "calligraphy" | "rounded" | "sans";
type DevaFace = "tiro" | "rozha" | "eczar" | "yatra" | "amita" | "baloo" | "hind";
export const ROLE: Record<DevaFace, Role> = { tiro: "serif", rozha: "strong", eczar: "strong", yatra: "festive", amita: "calligraphy", baloo: "rounded", hind: "sans" };
/** Where an alphabet has no face for a role, the nearest it has. */
const FALLBACK: Record<Role, Role[]> = {
  serif: ["serif"], strong: ["strong", "serif"], festive: ["festive", "rounded", "serif"],
  calligraphy: ["calligraphy", "festive", "serif"], rounded: ["rounded", "serif"], sans: ["sans", "serif"],
};

/** The Indian alphabets other than Devanagari. */
export type Indic = Exclude<Script, "latn" | "deva">;
/** The face that draws an alphabet for a typeface: CSS, size factor (as scale above), average letter width and measured widths. */
export type Partner = { css: string; scale: number; w: number; t?: string };

/** Each alphabet's faces by role: CSS (variables from app/fonts.ts) and scale. Widths are measured (lib/indicwidths.ts). */
// Scales set by eye from a specimen of every alphabet beside Devanagari in each role: Tamil and Malayalam letters
// fill their whole height and read large, Rasa, Farsan and Ramaraja draw small for their size.
export const INDIC_FACES: Record<Indic, Partial<Record<Role, [string, number]>>> = {
  gujr: {
    serif: ['var(--s-gu-serif),"Rasa"', 1], festive: ['var(--s-gu-festive),"Shrikhand"', 0.85], calligraphy: ['var(--s-gu-calligraphy),"Farsan"', 0.95],
    rounded: ['var(--s-gu-rounded),"Baloo Bhai 2"', 0.85], sans: ['var(--s-gu-sans),"Hind Vadodara"', 0.8],
  },
  taml: {
    serif: ['var(--s-ta-serif),"Tiro Tamil"', 0.85], strong: ['var(--s-ta-strong),"Noto Serif Tamil"', 0.85], festive: ['var(--s-ta-festive),"Arima"', 0.8],
    calligraphy: ['var(--s-ta-calligraphy),"Kavivanar"', 0.8], rounded: ['var(--s-ta-rounded),"Baloo Thambi 2"', 0.8], sans: ['var(--s-ta-sans),"Hind Madurai"', 0.85],
  },
  knda: {
    serif: ['var(--s-kn-serif),"Tiro Kannada"', 0.85], strong: ['var(--s-kn-strong),"Noto Serif Kannada"', 0.8],
    rounded: ['var(--s-kn-rounded),"Baloo Tamma 2"', 0.85], sans: ['var(--s-kn-sans),"Noto Sans Kannada"', 0.8],
  },
  telu: {
    serif: ['var(--s-te-serif),"Tiro Telugu"', 0.85], strong: ['var(--s-te-strong),"Noto Serif Telugu"', 0.85], festive: ['var(--s-te-festive),"Ramaraja"', 1],
    rounded: ['var(--s-te-rounded),"Baloo Tammudu 2"', 0.8], sans: ['var(--s-te-sans),"Hind Guntur"', 0.8],
  },
  mlym: {
    serif: ['var(--s-ml-serif),"Noto Serif Malayalam"', 0.85], festive: ['var(--s-ta-festive),"Arima"', 0.8], calligraphy: ['var(--s-ml-calligraphy),"Chilanka"', 0.95],
    rounded: ['var(--s-ml-rounded),"Baloo Chettan 2"', 0.8], sans: ['var(--s-ml-sans),"Manjari"', 0.9],
  },
  beng: {
    serif: ['var(--s-bn-serif),"Tiro Bangla"', 0.85], strong: ['var(--s-bn-strong),"Noto Serif Bengali"', 0.85], festive: ['var(--s-bn-festive),"Galada"', 0.8],
    calligraphy: ['var(--s-bn-calligraphy),"Atma"', 0.85], rounded: ['var(--s-bn-rounded),"Baloo Da 2"', 0.85], sans: ['var(--s-bn-sans),"Hind Siliguri"', 0.8],
  },
  guru: {
    serif: ['var(--s-pa-serif),"Tiro Gurmukhi"', 0.85], strong: ['var(--s-pa-strong),"Noto Serif Gurmukhi"', 0.85],
    rounded: ['var(--s-pa-rounded),"Baloo Paaji 2"', 0.9], sans: ['var(--s-pa-sans),"Mukta Mahee"', 0.9],
  },
};
/** The alphabets' faces in measuring order (tests/shots/measure.cjs): key, CSS variable, scale. */
export const INDIC_LIST = (Object.entries(INDIC_FACES) as [Indic, Partial<Record<Role, [string, number]>>][]).flatMap(([sc, faces]) =>
  (Object.entries(faces) as [Role, [string, number]][]).map(([role, [css]]) => ({ key: `${sc}-${role}`, script: sc, role, v: css.slice(4, css.indexOf(")")) })),
);
const NOTO: Record<Indic, string> = { gujr: "Gujarati", taml: "Tamil", knda: "Kannada", telu: "Telugu", mlym: "Malayalam", beng: "Bengali", guru: "Gurmukhi" };

const partners = new Map<string, Partner>();
/** The face that draws an alphabet for a typeface: for Devanagari its partner (or the override), for the others the face for the partner's role. */
export function partnerOf(id: TFontId, script: Script, override?: TFontId): Partner {
  const deva = devaOf(id, override);
  if (script === "latn" || script === "deva") return { css: F[deva].css, scale: F[deva].scale, w: devaWidth(deva) };
  const key = `${deva}|${script}`;
  let p = partners.get(key);
  if (!p) {
    const faces = INDIC_FACES[script];
    const role = FALLBACK[ROLE[deva as DevaFace] ?? "serif"].find((r) => faces[r]) ?? "serif";
    const [css, scale] = faces[role]!;
    const m = INDIC_W[`${script}-${role}`];
    p = { css, scale, w: m?.w ?? 0.8, ...(m ? { t: m.t } : {}) };
    partners.set(key, p);
  }
  return p;
}

/** CSS font-family for a face, with its Devanagari partner (or an override), the face for the language's own alphabet, and fallbacks. */
export function stackFor(id: TFontId, lang: Lang, devaOverride?: TFontId): string {
  const face = F[id];
  const deva = devaOverride ?? face.deva;
  // Marathi has its own forms of a few letters; Tiro has a Marathi edition that draws them.
  const devaCss = deva === "tiro" && lang === "mr" ? 'var(--t-tiromr),"Tiro Devanagari Marathi",var(--f-tiro)' : F[deva].css;
  const fallback = face.generic === "sans-serif" ? '"Noto Sans Devanagari",system-ui,sans-serif' : '"Noto Serif Devanagari",Georgia,serif';
  const head = deva === id ? (id === "tiro" ? devaCss : face.css) : `${face.css},${devaCss}`;
  const script = scriptOf(lang);
  if (script === "latn" || script === "deva") return `${head},${fallback}`;
  // after the Latin and Devanagari faces, so they keep the letters and signs (dandas, ₹) the alphabets share
  const noto = `"Noto ${face.generic === "sans-serif" ? "Sans" : "Serif"} ${NOTO[script]}"`;
  return `${head},${partnerOf(id, script, devaOverride).css},${noto},${fallback}`;
}

export const scaleOf = (id: TFontId): number => F[id].scale;
/**
 * Each face's advance widths for the characters of GLYPHS, measured in Chrome: two base-36 digits per
 * character, in hundredths of an em. Used to estimate how text fills a box (lib/doc.ts fitFactor, linesOf).
 */
const GLYPHS = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;'!&-?()/";
const ADV: Record<TFontId, string> = {
  cormorant: "0n1y1k1x1x1i1f1z240x0w1t1h2b21251i251v1d1r1y1v2l1t1p1n161f151f150u181e0r0q1d0q241g1c1f1d100y0y1d171v1817141c0x141319151a171d1a0k0m0k0m0e0p1y0w0x0v0v0y",
  cinzel: "0p1z1n24291m1i28290y0w1u1k2l2c2c1m2c1w1b1q26222q1u1u1t1u1l1y241j1g22230y0v1q1i2g26251j261r1a1m1y1u2i1r1s1p1o0y1j1e1m1e1k1e1j1k0i0i0i0i0h0n1t12150y0y15",
  greatvibes: "0h202x1z2x2a2x1y3v2k2p3c203q2w212k242v2l2l2n2q3r272o1w100x0q110q0j140y0i0i100l1f0y0y0y0z0q0r0k100v1d0x120y1a0u13131511130z12140k0l0t0u0b0v1p14141h1f1e",
  pinyon: "0p27281r271c1p1h2d1t1o2c232m201j1r1y2e1f1j1e1e2c2d1r2616120x180w0x19180m0j160m1y1f1116190x0t0l17141k18180y1k131q1n211m1p1f1i1n0k0i0l0n0i0i250y140y150s",
  montserrat: "0q20231z2b1v1r25290u1e1z1n2n292c202c201p1l271y331u1r1t1n1w1k1w1o0y1w1w0r0r1o0r2y1w1r1w1w141d151v1i2g1h1i1f1u101l1k1u1l1p1n1s1p0l0l0l0l0k0q1v121l0x0x0x",
  bodoni: "0p221r1v1y1m1k1z2210161w1l2b21201p201y1k1r1y222p211y1j1g1o1f1o1h121m1m0s0t1n0v2c1m1j1o1o16180y1m1j251k1j1a1q171j1g1n1e1k1e1j1k0k0l0k0l0k0w28101j10101g",
  fraunces: "0m1z1w1y261t1o242b121b241p2i26271u271z1n1v221y2v201w1s1i1n1f1o1g111k1q0u0u1n0u2m1q1m1p1n191b101p1j291h1j1b1t191n1i1o1l1n1f1m1o0o0p0p0q0g0v22161e0z0z1d",
  playfair: "0p1r1q1x201p1l1y240y0x1t1n2f1z221m221t1i1q1w1r2i1r1n1n1e1k1d1m1f0x1h1n0t0r1j0t2h1o1j1m1k18190z1m1d251g1e1c1o111c191d151g151g1f0p0q0r0s0j0q2c1e1a0t0t11",
  dmsans: "0k1p1k1y1t1f1d211q0h1a1i1b271r241h241h1i1f1o1p2p1i1j1b1e1m1g1m1g0u1j1g0k0l1b0h2c1g1j1m1m0v180x1g1b201b1h161v0q1f1j1n1i1l1g1j1l0i0h0i0k0g0i1x1j1f0x0x13",
  yatra: "0z1u1x1z251r1m29220t0z1w1p2f22281t281w211t201t331z1n2b1k1p1h1n1j141n1o0s0p1k0o2g1o1n1m1o1d1g161n1g2f1e1j1d1p131l1l1l1p1j1h1i1i0o0q0p0v0g0r1w1b1b1g1d18",
  amita: "0l1x1t1p1v1i1n1u1u0t151q1k2h1r211q211t1j1e1r1m271l1r1m1l1i1g1m1g111i1k0u0r1j0u261p1j1m1i18120z1n1f1z1k1l1e1w0w1k1g1k1f1q1e1n1q0m0m0m0m0n0o1r1b1e0w0w1m",
  baloo: "0k1n1o1n1t1h1g1s1t0q121l1e261u1x1l1x1n1g1g1t1m281n1j1k1e1j1c1j1g141i1j0o0o1d0p2a1j1j1j1j1219111j1d211c1d1b1m101f1f1j1i1j1a1l1j0e0e0j0k0e0p1s131a0p0p0u",
  eczar: "0q1y1q1k1t1k1j1v230x0z1t1j2i221t1m1x1s1h1o1y1w2k1v1o1l1f1g151i190x1j1n0s0r1k0u2g1n1d1j1h17160y1l1e221i1e1c1k151i1h1l1j1h1a1e1e0k0o0m0o0h0u1v0z1m0r0r14",
  tiro: "0m1w1s20251s1p272c110x1z1p2p27281n281x1j1w251w2t1y1q1u1d1m1b1n1e0x1j1o0u0s1j0t2i1o1l1n1m1516101m1e241g1e1e1k111h1g1m1j1l1e1i1l0u0u0u0u0o0w230z15141412",
  rozha: "0l1s1o1k1p1i1h1p1u0x1e1s1g261o1q1k1w1r1k1l1o1r2k1q1q1h1i1k1e1n1f171j1s0w0x1q0w2o1s1k1m1m1c1b101p1i2b1m1k1e1l121h1h1h1f1j1b1h1j0p0t0q0q0i0v2e0p190w0w0q",
  hind: "0o1t1l1o1u1e1d1v1s0p101l1c2e1v1y1i1z1j1g1c1s1s2m1p1n1l1d1l1b1l1g0x1j1i0n0n1c0n2a1i1k1l1l0x15111i1e271c1d191i0w1d1b1i1f1h191i1e0h0m0n0m0g0p1y0z190v0v14",
};
const decoded = new Map<TFontId, Map<string, number>>();
/** The advance of one character in a face, in em; letters it was not measured for count as an "n". */
export function advance(id: TFontId, ch: string): number {
  let m = decoded.get(id);
  if (!m) {
    const table = ADV[id];
    m = new Map(Array.from(GLYPHS).map((c, i) => [c, parseInt(table.slice(i * 2, i * 2 + 2), 36) / 100]));
    decoded.set(id, m);
  }
  return m.get(ch) ?? m.get(ch.normalize("NFD")[0]) ?? m.get("n")!;
}
/** A face's Devanagari letter width in em (its own, or a typical one for faces that draw none). */
export const devaWidth = (id: TFontId): number => F[id].dv ?? 0.66;
/** The face that draws Devanagari for a typeface: an override, or its usual partner. */
export const devaOf = (id: TFontId, override?: TFontId): TFontId => override ?? F[id].deva;

/** Where each alphabet starts in Unicode; its letters and signs take the next 128 code points. */
const BLOCK: Record<Indic, number> = { beng: 0x980, guru: 0xa00, gujr: 0xa80, taml: 0xb80, telu: 0xc00, knda: 0xc80, mlym: 0xd00 };
const BY_BLOCK = new Map<number, Indic>((Object.entries(BLOCK) as [Indic, number][]).map(([sc, b]) => [b, sc]));
/** The alphabet (other than Devanagari) a character belongs to, from its Unicode block. */
export const indicOf = (ch: string): Indic | undefined => BY_BLOCK.get((ch.codePointAt(0) ?? 0) & ~0x7f);
/**
 * How much of a letter's width it keeps after a virama, where the two join: half forms (Gujarati),
 * letters set small below (Kannada, Telugu), conjuncts (Bengali, Gurmukhi, Malayalam). Tamil writes the
 * pulli and keeps both letters whole.
 */
const JOIN: Record<Indic, number> = { gujr: 0.6, taml: 1, knda: 0.3, telu: 0.3, mlym: 0.5, beng: 0.4, guru: 0.4 };
const VIRAMA = /[\u09CD\u0A4D\u0ACD\u0BCD\u0C4D\u0CCD\u0D4D]/;
const LETTER = /\p{L}/u;
const tables = new Map<string, number[]>();
/**
 * A character's advance in em in the face that draws its alphabet for a typeface: the measured width
 * (a vowel sign or mark counts what it adds to its letter), less where it joins the letter before a virama.
 */
export function indicAdvance(id: TFontId, script: Indic, ch: string, prev = "", override?: TFontId): number {
  const p = partnerOf(id, script, override);
  const i = (ch.codePointAt(0) ?? 0) - BLOCK[script];
  let adv = p.w;
  if (p.t && i >= 0 && i < 128) {
    let tb = tables.get(p.t);
    if (!tb) {
      tb = Array.from({ length: 128 }, (_, k) => parseInt(p.t!.slice(k * 2, k * 2 + 2), 36) / 100);
      tables.set(p.t, tb);
    }
    adv = tb[i];
  }
  return VIRAMA.test(prev) && LETTER.test(ch) ? adv * JOIN[script] : adv;
}
