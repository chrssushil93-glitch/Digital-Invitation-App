/**
 * Invitation documents: the format every new template is written in, and (from the editor in Phase 3)
 * every invitation the host designs. A document is a theme (palette and typefaces) and pages on a
 * 900 × 1600 artboard, the card's own 9:16 shape. Every position and size is in artboard units, so a
 * card draws identically at any size, from a gallery thumbnail to a full phone screen.
 *
 * A page holds three kinds of element:
 * - ornaments (lib/ornaments.ts) and simple shapes, drawn behind the text or, with `front`, over it;
 * - text blocks: a box on the artboard holding a column of items (the host's details, a template's own
 *   lines such as "॥ श्री गणेशाय नमः ॥", small ornaments like dividers, spacing). Items flow inside the
 *   box, so a long name or address pushes the rest down instead of running into it.
 *
 * Items bound to one of the six pieces of the invitation (lib/layout.ts ElId) show what the host typed
 * and can be resized and moved in the card editor, exactly as on the original designs.
 * Nothing here is ever a flattened picture: text stays text, in the invitation's own language.
 */
import type { Lang } from "./designs";
import { packOf } from "./lang";
import type { ElId } from "./layout";
import { ORNAMENTS, type OrnId } from "./ornaments";
import { stageCurtain } from "./curtain";
import { advance, devaOf, devaWidth, indicAdvance, indicOf, partnerOf, scaleOf, type TFontId } from "./docfonts";
import { scriptOf, type Script } from "./langs";

export const AW = 900;
export const AH = 1600;

/** Text in English, with Hindi and Marathi where the wording differs (otherwise the English is used). */
export type L10n = string | { en: string; hi?: string; mr?: string };
export const tr = (t: L10n, lang: Lang): string => {
  if (typeof t === "string") return t;
  // English, Hindi and Marathi lines live with the template; the newer languages' come from their packs, keyed by the English line
  const own = lang === "en" || lang === "hi" || lang === "mr" ? t[lang] : undefined;
  return own ?? packOf(lang)?.phrases[t.en] ?? t.en;
};

/** A colour: one of the theme's, "foil" (the theme's metallic gradient), or any CSS colour. */
export type ColorRef = "ink" | "accent" | "soft" | "bg" | "foil" | (string & {});

/** A fill: a colour, or a gradient. Stops are [colour, offset 0–1, opacity 0–1]. */
export type Stop = [string, number, number?];
export type Paint =
  | string
  | { lin: number; stops: Stop[] } // angle as in CSS: 180 runs top to bottom
  | { rad: [number, number, number]; stops: Stop[] }; // centre x, y and radius, as shares of the box

export type Theme = {
  /** The page colour (also the card's colour while artwork loads), the main ink, and two supporting colours. */
  bg: string;
  ink: string;
  accent: string;
  soft: string;
  /** Metallic foil, light and dark bands from one end to the other. */
  foil?: string[];
  /** The three typefaces of the template. */
  display: TFontId;
  body: TFontId;
  script: TFontId;
};

export type FontRef = "display" | "body" | "script" | TFontId;

/** How a piece of text is set. s is the size in artboard units (the card is 900 wide). */
export type TStyle = {
  f: FontRef;
  s: number;
  wt?: number;
  c?: ColorRef;
  /** line height, letter spacing (em), capitals, italic, opacity */
  lh?: number;
  ls?: number;
  caps?: boolean;
  it?: boolean;
  o?: number;
  /** The Devanagari face for Hindi and Marathi, when not the typeface's usual partner. */
  deva?: TFontId;
  /** An extra size factor for Hindi and Marathi. */
  dvs?: number;
  /** Most lines the text may take before it is set smaller to fit (names and headings). */
  lines?: number;
};

/** The host's names: on separate lines or one, joined by "&" or the template's own word (ring: a thin circle around it, in that colour). */
export type NamesOpt = { layout: "stack" | "inline"; amp?: Partial<TStyle> & { text?: L10n; ring?: ColorRef } };

export type Item =
  /**
   * One of the invitation's six pieces. gk may carry the template's own wording instead of "You are invited",
   * and occ its own wording around the occasion ("The {occ} of" reads "The Wedding of").
   */
  | ({ k: "el"; el: ElId; text?: L10n; names?: NamesOpt; when?: "line" | "stack"; sep?: string } & TStyle)
  /** The template's own words. */
  | ({ k: "text"; text: L10n } & TStyle)
  /** A small ornament in the column, such as a divider (box w × h). */
  | { k: "orn"; orn: OrnId; w: number; h: number; c?: ColorRef; c2?: ColorRef; c3?: ColorRef; cs?: ColorRef[]; p?: Record<string, number>; o?: number }
  /** Extra space. */
  | { k: "gap"; h: number };

export type Block = {
  t: "block";
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where the column sits in its box, and how the lines line up. */
  v?: "top" | "middle" | "bottom";
  align?: "center" | "start" | "end";
  /** Space between items, in artboard units. */
  gap?: number;
  items: Item[];
};

export type OrnEl = {
  t: "orn";
  orn: OrnId;
  x: number;
  y: number;
  w: number;
  h: number;
  c?: ColorRef;
  c2?: ColorRef;
  c3?: ColorRef;
  cs?: ColorRef[];
  p?: Record<string, number>;
  flip?: "x" | "y" | "xy";
  rot?: number;
  o?: number;
  /** Drawn over the text instead of behind it. */
  front?: boolean;
  /**
   * How far in front of the back wall it hangs: 0 (the default) is the wall. Each depth is a layer of
   * its own, and on an opened card nearer layers move more as the guest tilts the phone.
   */
  depth?: Depth;
  /** A tap on an opened card sets its layer swinging from the middle of its top edge (give it a depth of its own). */
  swing?: boolean;
};

/** A layer of artwork in front of the back wall (OrnEl.depth), nearest last. */
export type Depth = 1 | 2 | 3;

export type ShapeEl = {
  t: "shape";
  shape: "rect" | "ellipse" | "arch" | "line";
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: ColorRef | Paint;
  stroke?: ColorRef;
  sw?: number;
  rx?: number;
  o?: number;
  front?: boolean;
  depth?: Depth;
};

export type El = OrnEl | ShapeEl | Block;
export type Page = { bg: Paint | Paint[]; els: El[] };

/**
 * A light on a live card: where it is on the artboard, how big (a flame's height, a glint's radius) and
 * the depth of the artwork it belongs to (OrnEl.depth), so it moves with it.
 */
export type Spark = [x: number, y: number, size: number, depth?: Depth];

/**
 * What moves on a card once it is opened (the guest's page, the preview): flames that flicker and
 * crystals that glint exactly where the artwork draws them, and petals drifting down. dim is a wash that
 * falls over the scene as the lettering arrives, so it stands out (shown as it ends up wherever the card
 * is still); halo a soft shadow, in that colour, under all the lettering.
 */
export type DocFx = {
  dim?: { c: string; o: number };
  halo?: string;
  flames?: Spark[];
  glints?: Spark[];
  petals?: { n: number; cs: string[] };
};

/**
 * grain: a fine paper texture over the page, 0 (none) to 1. intro: how the card opens for a guest, a
 * velvet stage curtain (components/CurtainReveal.tsx) instead of the carved door. fx: its living layer.
 */
export type Doc = { v: 1; theme: Theme; pages: Page[]; grain?: number; intro?: "curtain"; fx?: DocFx };

// ---------------------------------------------------------------- colours and fills

const r1 = (n: number) => Math.round(n * 1000) / 1000;

/** A theme colour as a CSS colour; "foil" becomes the foil gradient in SVG (or its middle colour where noted). */
export function colorOf(ref: ColorRef | undefined, t: Theme, svg = true): string {
  switch (ref ?? "ink") {
    case "ink":
      return t.ink;
    case "accent":
      return t.accent;
    case "soft":
      return t.soft;
    case "bg":
      return t.bg;
    case "foil":
      return t.foil ? (svg ? "url(#foil)" : t.foil[Math.floor(t.foil.length / 2)]) : t.accent;
    default:
      return ref as string;
  }
}

/** The theme's foil as a CSS gradient, for foil lettering. */
export function foilCss(t: Theme): string {
  const f = t.foil ?? [t.accent, t.accent];
  return `linear-gradient(118deg,${f.map((c, i) => `${c} ${Math.round((i / (f.length - 1)) * 100)}%`).join(",")})`;
}

/** The foil as an SVG gradient: bands that repeat across the box, like light catching foil. */
function foilDef(t: Theme, w: number, h: number): string {
  if (!t.foil) return "";
  const n = t.foil.length - 1;
  const span = Math.max(w, h) * 0.42;
  return (
    `<linearGradient id="foil" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${r1(span)}" y2="${r1(span * 0.72)}" spreadMethod="reflect">` +
    t.foil.map((c, i) => `<stop offset="${r1(i / n)}" stop-color="${c}"/>`).join("") +
    `</linearGradient>`
  );
}

const stopsSvg = (stops: Stop[]) =>
  stops.map(([c, o, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined && a !== 1 ? ` stop-opacity="${a}"` : ""}/>`).join("");

/** A paint as an SVG fill: a colour, or a gradient defined under id. */
function paintSvg(p: Paint, id: string, t: Theme): { def: string; fill: string } {
  if (typeof p === "string") return { def: "", fill: colorOf(p, t) };
  if ("lin" in p) {
    const a = (p.lin * Math.PI) / 180;
    const [x1, y1, x2, y2] = [0.5 - Math.sin(a) / 2, 0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2, 0.5 - Math.cos(a) / 2].map(r1);
    return { def: `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopsSvg(p.stops)}</linearGradient>`, fill: `url(#${id})` };
  }
  const [cx, cy, r] = p.rad;
  return { def: `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stopsSvg(p.stops)}</radialGradient>`, fill: `url(#${id})` };
}

// ---------------------------------------------------------------- drawing ornaments and shapes

function ornSvg(e: Pick<OrnEl, "orn" | "w" | "h" | "c" | "c2" | "c3" | "cs" | "p">, t: Theme, uid: string): string {
  const draw = ORNAMENTS[e.orn];
  if (!draw) return "";
  return draw({
    w: e.w,
    h: e.h,
    c: colorOf(e.c ?? "ink", t),
    c2: colorOf(e.c2 ?? e.c ?? "accent", t),
    c3: colorOf(e.c3 ?? "soft", t),
    cs: (e.cs ?? []).map((x) => colorOf(x, t)),
    p: e.p ?? {},
    uid,
  });
}

function placedOrn(e: OrnEl, t: Theme, uid: string): string {
  let tf = `translate(${r1(e.x)} ${r1(e.y)})`;
  if (e.rot) tf += ` rotate(${e.rot} ${r1(e.w / 2)} ${r1(e.h / 2)})`;
  if (e.flip) {
    const fx = e.flip !== "y";
    const fy = e.flip !== "x";
    tf += ` translate(${fx ? e.w : 0} ${fy ? e.h : 0}) scale(${fx ? -1 : 1} ${fy ? -1 : 1})`;
  }
  return `<g transform="${tf}"${e.o !== undefined ? ` opacity="${e.o}"` : ""}>${ornSvg(e, t, uid)}</g>`;
}

function shapeSvg(e: ShapeEl, t: Theme, uid: string): string {
  const { def, fill } = e.fill === undefined ? { def: "", fill: "none" } : paintSvg(e.fill as Paint, uid, t);
  const stroke = e.stroke ? ` stroke="${colorOf(e.stroke, t)}" stroke-width="${e.sw ?? 2}"` : "";
  const op = e.o !== undefined ? ` opacity="${e.o}"` : "";
  const paint = ` fill="${fill}"${stroke}${op}`;
  const { x, y, w, h } = e;
  let body: string;
  switch (e.shape) {
    case "ellipse":
      body = `<ellipse cx="${r1(x + w / 2)}" cy="${r1(y + h / 2)}" rx="${r1(w / 2)}" ry="${r1(h / 2)}"${paint}/>`;
      break;
    case "arch":
      body = `<path d="M${x} ${y + h}V${r1(y + w / 2)}A${r1(w / 2)} ${r1(w / 2)} 0 0 1 ${x + w} ${r1(y + w / 2)}V${y + h}Z"${paint}/>`;
      break;
    case "line":
      body = `<path d="M${x} ${y}L${x + w} ${y + h}"${stroke}${op} fill="none"/>`;
      break;
    default:
      body = `<rect x="${x}" y="${y}" width="${w}" height="${h}"${e.rx ? ` rx="${e.rx}"` : ""}${paint}/>`;
  }
  return (def ? `<defs>${def}</defs>` : "") + body;
}

const svgOpen = (w: number, h: number, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"${extra}>`;

/**
 * One layer of a page as a standalone SVG: the page colour and everything behind the text ("back"),
 * or the ornaments drawn over it ("front", empty when there are none). With a depth, the back layer holds
 * only what stands that far in front of the back wall, on nothing (empty when nothing does), and
 * without one only the wall itself (OrnEl.depth). Being standalone, the layer is
 * shown as an image: one element on the page however rich the artwork, and nothing in it can clash
 * with another card's on the same page.
 */
export function layerSvg(doc: Doc, page: Page, which: "back" | "front", depth: 0 | Depth = 0): string {
  const t = doc.theme;
  const parts: string[] = [];
  if (which === "back" && !depth) {
    const fills = Array.isArray(page.bg) ? page.bg : [page.bg];
    fills.forEach((p, i) => {
      const { def, fill } = paintSvg(p, `bg${i}`, t);
      parts.push(`${def ? `<defs>${def}</defs>` : ""}<rect width="${AW}" height="${AH}" fill="${fill}"/>`);
    });
  }
  page.els.forEach((e, i) => {
    if (e.t === "block" || !!e.front !== (which === "front")) return;
    // behind the text, each depth is a layer of its own (the front layer is one, whatever the depths)
    if (which === "back" && (e.depth ?? 0) !== depth) return;
    parts.push(e.t === "orn" ? placedOrn(e, t, `o${i}`) : shapeSvg(e, t, `s${i}`));
  });
  if ((which === "front" || depth) && !parts.length) return "";
  return `${svgOpen(AW, AH)}<defs>${foilDef(t, AW, AH)}</defs>${parts.join("")}</svg>`;
}

/**
 * An ornament the host placed on the card (lib/cardart.ts), as a standalone SVG drawn at its own size;
 * the card scales it with the element. Colours are the template's (resolved against its theme) or fixed.
 */
export function ornamentSvg(
  e: Pick<OrnEl, "orn" | "w" | "h" | "c" | "c2" | "c3" | "cs" | "p">,
  t: Theme,
  flip?: "x" | "y" | "xy",
): string {
  let body = ornSvg(e, t, "h");
  if (flip) {
    const fx = flip !== "y";
    const fy = flip !== "x";
    body = `<g transform="translate(${fx ? e.w : 0} ${fy ? e.h : 0}) scale(${fx ? -1 : 1} ${fy ? -1 : 1})">${body}</g>`;
  }
  return `${svgOpen(e.w, e.h)}<defs>${foilDef(t, e.w, e.h)}</defs>${body}</svg>`;
}

/** How light a colour is, 0 (black) to 1 (white); null for anything but #rrggbb. */
export function lightness(hex: string): number | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return null;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Two #rrggbb colours mixed: k of the second. */
export function mixHex(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

const CLASSIC_GOLD = ["#9a6a1f", "#f3d68c", "#b9852e", "#fbe7a8", "#a87422", "#e9c46f"];
/**
 * A theme for the original designs, which have only a background and an ink colour, so what the host
 * adds to them can use "ink", "accent", "soft" and "foil" just as on the newer templates.
 */
export function classicTheme(bg: string, ink: string): Theme {
  return {
    bg, ink, accent: ink, soft: mixHex(ink, bg, 0.35), foil: CLASSIC_GOLD,
    // the faces the original designs are set in: Rozha One headings, a clean sans, Great Vibes script
    display: "rozha", body: "montserrat", script: "greatvibes",
  };
}

/** A small ornament standing in a column of text, as a standalone SVG of its own size. */
export function itemSvg(it: Extract<Item, { k: "orn" }>, t: Theme): string {
  return `${svgOpen(it.w, it.h)}<defs>${foilDef(t, it.w, it.h)}</defs>${ornSvg(it, t, "i")}</svg>`;
}

/** An SVG as an image address (data URL), with only the characters that need it escaped. */
export function svgUrl(svg: string): string {
  return (
    "data:image/svg+xml," +
    svg
      .replace(/"/g, "'")
      .replace(/\s+/g, " ")
      .replace(/[%#<>{}|\\^`[\]]/g, (ch) => encodeURIComponent(ch))
  );
}

// ---------------------------------------------------------------- artwork files

/** A template's address name: "Shubh Vivah" → "shubh-vivah". */
export const tplId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const hasFront = (page: Page) => page.els.some((e) => e.t !== "block" && e.front);

/** The depths a page's artwork behind the text stands at in front of its back wall, nearest last. */
export function depthsOf(page: Page): Depth[] {
  const found = new Set<Depth>();
  page.els.forEach((e) => {
    if (e.t !== "block" && !e.front && e.depth) found.add(e.depth);
  });
  return [...found].sort((a, b) => a - b);
}

/** The artwork file of one depth in front of the back wall. */
export const planeFile = (d: Depth) => `depth-${d}.svg`;

/** The stage curtain a card opens behind (Doc.intro): its two leaves and the valance over them. */
export const CURTAIN_FILES = { left: "curtain-left.svg", right: "curtain-right.svg", top: "curtain-top.svg" } as const;

/**
 * The artwork files of a template: the layers (the back wall, each depth in front of it, the front),
 * each small ornament in its text (o-<element>-<item>.svg), its curtain.
 */
export function artFiles(doc: Doc): string[] {
  const page = doc.pages[0];
  const files = [
    "back.svg", ...depthsOf(page).map(planeFile), ...(hasFront(page) ? ["front.svg"] : []),
    ...(doc.intro === "curtain" ? Object.values(CURTAIN_FILES) : []),
  ];
  page.els.forEach((e, i) => {
    if (e.t === "block") e.items.forEach((it, j) => it.k === "orn" && files.push(`o-${i}-${j}.svg`));
  });
  return files;
}

/** One artwork file of a template as SVG, or "" when it has no such file. */
export function artSvg(doc: Doc, file: string): string {
  const page = doc.pages[0];
  if (file === "back.svg") return layerSvg(doc, page, "back");
  if (file === "front.svg") return layerSvg(doc, page, "front");
  const plane = depthsOf(page).find((d) => file === planeFile(d));
  if (plane) return layerSvg(doc, page, "back", plane);
  if (doc.intro === "curtain") {
    const c = stageCurtain();
    if (file === CURTAIN_FILES.left) return c.left;
    if (file === CURTAIN_FILES.right) return c.right;
    if (file === CURTAIN_FILES.top) return c.valance;
  }
  const m = /^o-(\d+)-(\d+)\.svg$/.exec(file);
  const b = m ? page.els[Number(m[1])] : undefined;
  const it = b && b.t === "block" ? b.items[Number(m![2])] : undefined;
  return it && it.k === "orn" ? itemSvg(it, doc.theme) : "";
}

/** Where a card finds a built-in template's artwork (app/art), with this deploy's version. */
export const artUrl = (id: string, file: string) => `/art/${id}/${file}?v=${process.env.NEXT_PUBLIC_ART_V ?? "0"}`;

/** The stage curtain a template's card opens behind (Doc.intro), as image addresses; null when it opens through the door. */
export function curtainUrls(doc: Doc | undefined, id: string): { left: string; right: string; top: string } | null {
  if (doc?.intro !== "curtain") return null;
  return { left: artUrl(id, CURTAIN_FILES.left), right: artUrl(id, CURTAIN_FILES.right), top: artUrl(id, CURTAIN_FILES.top) };
}

/** A layer of artwork in front of the back wall, as an image address. */
export type Plane = { z: Depth; src: string };

/** A page's artwork: the files of a built-in template, or (for a document of the host's own) data addresses. */
export function artOf(doc: Doc, id?: string): { back: string; planes: Plane[]; front: string; item: (el: number, it: number) => string } {
  const page = doc.pages[0];
  if (id) {
    return {
      back: artUrl(id, "back.svg"),
      planes: depthsOf(page).map((z) => ({ z, src: artUrl(id, planeFile(z)) })),
      front: hasFront(page) ? artUrl(id, "front.svg") : "",
      item: (el, it) => artUrl(id, `o-${el}-${it}.svg`),
    };
  }
  const { back, planes, front } = layersOf(doc, page);
  return {
    back,
    planes,
    front,
    item: (el, it) => {
      const b = page.els[el];
      const x = b.t === "block" ? b.items[it] : undefined;
      return x && x.k === "orn" ? itemUrl(x, doc.theme) : "";
    },
  };
}

/** Layers are built once per document and kept: every card made from it shares them. */
const LAYERS = new WeakMap<Page, { back: string; planes: Plane[]; front: string }>();
export function layersOf(doc: Doc, page: Page): { back: string; planes: Plane[]; front: string } {
  let v = LAYERS.get(page);
  if (!v) {
    const front = layerSvg(doc, page, "front");
    v = {
      back: svgUrl(layerSvg(doc, page, "back")),
      planes: depthsOf(page).map((z) => ({ z, src: svgUrl(layerSvg(doc, page, "back", z)) })),
      front: front ? svgUrl(front) : "",
    };
    LAYERS.set(page, v);
  }
  return v;
}
const ITEMS = new WeakMap<object, string>();
export function itemUrl(it: Extract<Item, { k: "orn" }>, t: Theme): string {
  let v = ITEMS.get(it);
  if (!v) {
    v = svgUrl(itemSvg(it, t));
    ITEMS.set(it, v);
  }
  return v;
}

// ---------------------------------------------------------------- typesetting

export const fontOf = (f: FontRef, t: Theme): TFontId => (f === "display" || f === "body" || f === "script" ? t[f] : f);

/** The least line height each Indian alphabet needs for its marks above and below: [small text, large text]. */
const LH: Record<Exclude<Script, "latn">, [number, number]> = {
  deva: [1.45, 1.3], gujr: [1.45, 1.3], taml: [1.45, 1.3], knda: [1.55, 1.4], telu: [1.55, 1.4], mlym: [1.5, 1.35], beng: [1.45, 1.3], guru: [1.45, 1.3],
};

/**
 * How a style is set in a given language. The Indian alphabets have no capitals and no letter spacing,
 * are drawn by the typeface's partner at its size, and need room for their marks.
 */
export function setStyle(st: TStyle, t: Theme, lang: Lang): { font: TFontId; deva?: TFontId; size: number; lh: number; ls: number; caps: boolean; it: boolean; wt: number } {
  const font = fontOf(st.f, t);
  const lh = st.lh ?? 1.25;
  const wt = st.wt ?? 400;
  const script = scriptOf(lang);
  if (script === "latn") return { font, deva: st.deva, size: st.s, lh, ls: st.ls ?? 0, caps: !!st.caps, it: !!st.it, wt };
  const size = st.s * (partnerOf(font, script, st.deva).scale / scaleOf(font)) * (st.dvs ?? 1);
  const [small, large] = LH[script];
  return { font, deva: st.deva, size, lh: Math.max(lh, size < 60 ? small : large), ls: 0, caps: false, it: false, wt };
}

const DEVA = /[\u0900-\u097F]/;
/** Whether a text is (at least partly) in Devanagari, the script that sets it by its own rules. */
export const hasDeva = (text: string) => DEVA.test(text);

/** Devanagari signs that sit on their letter: the measured widths count them with it. */
const MARK = /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963]/;

/** Joiners steer how letters join and take no room of their own. */
const JOINER = /[\u200C\u200D]/;

/** A text's width in em in a face (and the faces that draw other alphabets for it), from the measured width of each character. */
export function widthEm(text: string, font: TFontId, o: { caps?: boolean; ls?: number; deva?: TFontId; wt?: number } = {}): number {
  const dv = devaWidth(devaOf(font, o.deva));
  let em = 0;
  let prev = "";
  for (const ch of Array.from(text)) {
    const ind = indicOf(ch);
    if (ind) em += indicAdvance(font, ind, ch, prev, o.deva);
    else if (MARK.test(ch) || JOINER.test(ch)) {
      prev = ch;
      continue;
    } else em += /[\u0900-\u097F]/.test(ch) ? dv : advance(font, o.caps ? ch.toUpperCase() : ch);
    if (ch !== " ") em += o.ls ?? 0;
    prev = ch;
  }
  // the widths are of the regular cut; bolder ones run wider (about 8% at 700)
  return em * (1 + Math.max(0, (o.wt ?? 400) - 400) / 3700);
}

/**
 * How much to shrink a line of text so it fits: no word wider than the box, and no more lines than allowed.
 * An estimate from each typeface's measured letter widths (exact fitting would need the browser).
 */
export function fitFactor(text: string, size: number, boxW: number, font: TFontId, opts: { caps?: boolean; ls?: number; lines?: number; lang: Lang; deva?: TFontId; wt?: number }): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  const longest = Math.max(...words.map((wd) => widthEm(wd, font, opts)));
  let k = Math.min(1, (boxW * 0.96) / (longest * size));
  const lines = opts.lines ?? 0;
  if (lines) {
    const total = widthEm(text, font, opts) * size;
    // one line must simply fit; over more lines, the ragged ends waste some of each
    k = Math.min(k, (boxW * lines * (lines === 1 ? 0.96 : 0.86)) / total);
  }
  return Math.max(0.5, Math.min(1, k));
}

/** How many lines a text takes in a box: words laid line by line as a browser does (balanced wrapping keeps the count). */
export function linesOf(text: string, size: number, boxW: number, font: TFontId, opts: { caps?: boolean; ls?: number; deva?: TFontId; wt?: number } = {}): number {
  const space = advance(font, " ") * size;
  let lines = 0;
  let x = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const ww = widthEm(word, font, opts) * size;
    if (!lines || x + space + ww > boxW) {
      lines += Math.max(1, Math.ceil(ww / boxW));
      x = ww % boxW;
    } else x += space + ww;
  }
  return Math.max(1, lines);
}
