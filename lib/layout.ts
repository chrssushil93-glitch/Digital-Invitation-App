/**
 * The host's own design layer of an invitation card, saved as JSON with the invitation (invites.layout).
 * The template draws the card; this layer says what the host changed and added on top of it:
 *
 * - els: per piece of the invitation's text (greeting, names, occasion, date and time, venue, message),
 *   a size multiplier (s) and, once the host has moved any of them, a free position (x, y = centre in % of
 *   the card; w = width in % of the card). Until then the card keeps the template's own flowing layout and
 *   only sizes change. A piece can also be hidden, locked or given an entrance animation.
 * - items: what the host added, back to front: text, ornaments, dividers and stickers (lib/cardart.ts),
 *   icons, shapes and their own photos. Each sits behind the invitation's text, or in front of it (front).
 * - bg: an uploaded photo that fills the card instead of the template's artwork, dimmed by `dim` %;
 *   paper: a plain paper or gradient (lib/cardart.ts PAPERS) or a hex colour in its place.
 *
 * Everything is clamped here, on the server before saving and again before drawing, so a stored layout
 * can never push content off the card, name something that does not exist, or point an image at
 * someone else's site. Layouts saved before elements existed (with a `photos` list) read as photo items.
 */
import { isFontId, type TFontId } from "./docfonts";
import {
  artBy, isAnim, isColour, isIconId, isShapeKind, paperBy,
  type AnimId, type Colour, type IconId, type ShapeKind,
} from "./cardart";

export type ElId = "gk" | "names" | "occ" | "when" | "venue" | "msg";
export const ELS: { id: ElId; label: string }[] = [
  { id: "gk", label: "Invitation line" },
  { id: "names", label: "Names" },
  { id: "occ", label: "Occasion" },
  { id: "when", label: "Date and time" },
  { id: "venue", label: "Venue" },
  { id: "msg", label: "Message" },
];

export type ElBox = { s?: number; x?: number; y?: number; w?: number; lock?: boolean; hide?: boolean; anim?: AnimId };

export type PhotoShape = "rect" | "round" | "circle" | "arch";
export const SHAPES: { id: PhotoShape; label: string }[] = [
  { id: "round", label: "Rounded" },
  { id: "rect", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "arch", label: "Arch" },
];

export type FontKey = "display" | "body" | "script" | TFontId;
type Base = {
  id: string;
  /** Centre, in % of the card's width and height. */
  x: number;
  y: number;
  /** Width, in % of the card's width (height follows the element's own shape). */
  w: number;
  /** Rotation in degrees, opacity 0.1–1. */
  r?: number;
  o?: number;
  /** In front of the invitation's text (otherwise behind it). */
  front?: boolean;
  lock?: boolean;
  anim?: AnimId;
};
export type TextItem = Base & {
  t: "text"; text: string; f: FontKey; s: number; c: Colour;
  al?: "start" | "center" | "end"; wt?: number; it?: boolean; caps?: boolean; ls?: number; lh?: number;
};
export type ArtItem = Base & { t: "art"; k: string; c?: Colour; c2?: Colour; flip?: "x" | "y" | "xy" };
export type IconItem = Base & { t: "icon"; k: IconId; c: Colour; sw?: number };
export type ShapeItem = Base & { t: "shape"; k: ShapeKind; h: number; fill: Colour | ""; stroke: Colour | ""; sw: number };
export type PhotoItem = Base & { t: "photo"; src: string; shape: PhotoShape };
export type Item = TextItem | ArtItem | IconItem | ShapeItem | PhotoItem;
export type ItemKind = Item["t"];

export type Layout = { els: Partial<Record<ElId, ElBox>>; items: Item[]; bg: string; dim: number; paper: string };

export const MAX_ITEMS = 40;
export const MAX_PHOTOS = 6;
export const MAX_TEXT = 300;
export const EMPTY_LAYOUT: Layout = { els: {}, items: [], bg: "", dim: 35, paper: "" };
export const BUCKET = "invite-media";
export const SIZE_MIN = 0.5;
export const SIZE_MAX = 2.5;
/** Text items: font size in artboard units (the card is 900 wide). */
export const TEXT_MIN = 12;
export const TEXT_MAX = 240;
/** Largest photo the upload accepts (the editor shrinks photos well below this first). */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Files one host may keep; when they reach it, uploads no invitation uses are cleared out first. */
export const MAX_FILES = 60;

const num = (v: unknown, lo: number, hi: number): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100 : undefined;
};

/** Public address of the photo bucket, optionally one host's folder in it. */
export function mediaPrefix(userId?: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${BUCKET}/${userId ? `${userId}/` : ""}`;
}

/** True for an address of a file in the site's own photo bucket (and, with userId, in that host's folder). */
export function isOurPhoto(src: unknown, userId?: string): src is string {
  return typeof src === "string" && src.length < 400 && /^[\w\-./:]+$/.test(src) && !src.includes("..") && src.startsWith(mediaPrefix(userId));
}

const FONT_ROLES = ["display", "body", "script"];
const isFontKey = (v: unknown): v is FontKey => typeof v === "string" && (FONT_ROLES.includes(v) || isFontId(v));

/** The parts every element shares, checked; null when it has no usable place. */
function base(q: Record<string, unknown>, id: string): Base {
  const b: Base = { id, x: num(q.x, 0, 100) ?? 50, y: num(q.y, 0, 100) ?? 50, w: num(q.w, 2, 100) ?? 40 };
  const r = num(q.r, -180, 180);
  if (r) b.r = r;
  const o = num(q.o, 0.1, 1);
  if (o !== undefined && o < 1) b.o = o;
  if (q.front === true) b.front = true;
  if (q.lock === true) b.lock = true;
  if (isAnim(q.anim)) b.anim = q.anim;
  return b;
}

/** One element as stored, checked; null when it is not something the card can draw. */
function cleanItem(q: Record<string, unknown>, id: string, userId?: string): Item | null {
  switch (q.t) {
    case "text": {
      const text = typeof q.text === "string" ? q.text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").slice(0, MAX_TEXT) : "";
      if (!text.trim()) return null;
      const it: TextItem = {
        ...base(q, id), t: "text", text, f: isFontKey(q.f) ? q.f : "body", s: num(q.s, TEXT_MIN, TEXT_MAX) ?? 36, c: isColour(q.c) ? q.c : "ink",
      };
      if (q.al === "start" || q.al === "end") it.al = q.al;
      const wt = num(q.wt, 300, 800);
      if (wt && wt !== 400) it.wt = Math.round(wt / 100) * 100;
      if (q.it === true) it.it = true;
      if (q.caps === true) it.caps = true;
      const ls = num(q.ls, 0, 0.5);
      if (ls) it.ls = ls;
      const lh = num(q.lh, 0.8, 2.4);
      if (lh) it.lh = lh;
      return it;
    }
    case "art": {
      const preset = typeof q.k === "string" ? artBy(q.k) : undefined;
      if (!preset) return null;
      const it: ArtItem = { ...base(q, id), t: "art", k: preset.id };
      if (preset.tint) {
        if (isColour(q.c)) it.c = q.c;
        if (isColour(q.c2)) it.c2 = q.c2;
      }
      if (q.flip === "x" || q.flip === "y" || q.flip === "xy") it.flip = q.flip;
      return it;
    }
    case "icon": {
      if (!isIconId(q.k)) return null;
      const it: IconItem = { ...base(q, id), t: "icon", k: q.k, c: isColour(q.c) ? q.c : "accent" };
      const sw = num(q.sw, 0.8, 3);
      if (sw && sw !== 1.6) it.sw = sw;
      return it;
    }
    case "shape": {
      if (!isShapeKind(q.k)) return null;
      const fill = q.fill === "" ? "" : isColour(q.fill) ? q.fill : "";
      const stroke = q.stroke === "" ? "" : isColour(q.stroke) ? q.stroke : "";
      if (!fill && !stroke) return null;
      return {
        ...base(q, id), t: "shape", k: q.k, h: q.k === "line" ? 0 : num(q.h, 0.05, 4) ?? 1, fill: q.k === "line" ? "" : fill,
        stroke: q.k === "line" && !stroke ? (fill || "accent") : stroke, sw: num(q.sw, 0, 24) ?? 3,
      };
    }
    case "photo": {
      if (!isOurPhoto(q.src, userId)) return null;
      return { ...base(q, id), t: "photo", src: q.src as string, shape: SHAPES.some((s) => s.id === q.shape) ? (q.shape as PhotoShape) : "round" };
    }
    default:
      return null;
  }
}

function parse(raw: unknown): Record<string, unknown> {
  let r: unknown = raw;
  if (typeof r === "string") {
    try {
      r = r.trim() ? JSON.parse(r) : {};
    } catch {
      r = {};
    }
  }
  return r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {};
}

/** Accepts anything (form text, database JSON) and returns a safe layout. */
export function cleanLayout(raw: unknown, userId?: string): Layout {
  const o = parse(raw);
  const els: Layout["els"] = {};
  const rawEls = o.els && typeof o.els === "object" ? (o.els as Record<string, unknown>) : {};
  for (const { id } of ELS) {
    const e = rawEls[id];
    if (!e || typeof e !== "object") continue;
    const b = e as Record<string, unknown>;
    const box: ElBox = {};
    const s = num(b.s, SIZE_MIN, SIZE_MAX);
    const x = num(b.x, 0, 100);
    const y = num(b.y, 0, 100);
    const w = num(b.w, 15, 100);
    if (s !== undefined && s !== 1) box.s = s;
    if (x !== undefined && y !== undefined) {
      box.x = x;
      box.y = y;
      box.w = w ?? 84;
    }
    if (b.lock === true) box.lock = true;
    // The names are what an invitation is for: they cannot be hidden.
    if (b.hide === true && id !== "names") box.hide = true;
    if (isAnim(b.anim)) box.anim = b.anim;
    if (Object.keys(box).length) els[id] = box;
  }

  // Elements, back to front. Layouts from before elements existed keep their photos in `photos`.
  const list: unknown[] = Array.isArray(o.items) ? o.items : [];
  const legacy: unknown[] = Array.isArray(o.photos) ? o.photos.map((p) => (p && typeof p === "object" ? { ...(p as object), t: "photo" } : p)) : [];
  const items: Item[] = [];
  const ids = new Set<string>();
  let photos = 0;
  for (const p of [...legacy, ...list]) {
    if (items.length >= MAX_ITEMS) break;
    if (!p || typeof p !== "object") continue;
    const q = p as Record<string, unknown>;
    if (q.t === "photo" && photos >= MAX_PHOTOS) continue;
    // Each element needs its own id (the editor selects elements by it).
    let id = typeof q.id === "string" && /^[\w-]{1,24}$/.test(q.id) ? q.id : "";
    for (let k = items.length + 1; !id || ids.has(id); k++) id = `e${k}`;
    const it = cleanItem(q, id, userId);
    if (!it) continue;
    ids.add(id);
    if (it.t === "photo") photos++;
    items.push(it);
  }

  const paper = typeof o.paper === "string" && (paperBy(o.paper) || /^#[0-9a-f]{6}$/i.test(o.paper)) ? o.paper : "";
  return {
    els,
    items,
    bg: isOurPhoto(o.bg, userId) ? (o.bg as string) : "",
    dim: num(o.dim, 0, 80) ?? EMPTY_LAYOUT.dim,
    paper,
  };
}

/** Free layout: the host has moved at least one piece of text, so all of them are placed by position. */
export function isFree(l: Layout): boolean {
  return ELS.some(({ id }) => l.els[id]?.x !== undefined);
}

export function isEmptyLayout(l: Layout): boolean {
  return !Object.keys(l.els).length && !l.items.length && !l.bg && !l.paper;
}

/** A stored layout as the editor's hidden field holds it: JSON, or empty for an untouched card. */
export function layoutJson(raw: unknown): string {
  const l = cleanLayout(raw);
  return isEmptyLayout(l) ? "" : JSON.stringify(l);
}

/** What is stored for a layout: an empty object for a card the host has not changed. */
export function packLayout(l: Layout): Layout | Record<string, never> {
  return isEmptyLayout(l) ? {} : l;
}

export const photoItems = (l: Layout) => l.items.filter((i): i is PhotoItem => i.t === "photo");

/** Paths (inside the bucket) of the photos a layout uses. */
export function photoPaths(l: Layout): string[] {
  const all = [...photoItems(l).map((p) => p.src), ...(l.bg ? [l.bg] : [])];
  const base = mediaPrefix();
  return Array.from(new Set(all.filter((s) => s.startsWith(base)).map((s) => s.slice(base.length))));
}
