/**
 * The host's own arrangement of an invitation card, saved as JSON with the invitation (invites.layout).
 *
 * - els: per text element, a size multiplier (s) and, once the host has moved anything, a free
 *   position (x, y = centre in % of the card; w = width in % of the card). Until then the card keeps
 *   the template's own flowing layout and only sizes change.
 * - photos: up to MAX_PHOTOS of the host's uploaded images, placed like the text (w = width in %).
 * - bg: an uploaded image that fills the card instead of the template's artwork, dimmed by `dim` %.
 *
 * Everything is clamped here, on the server before saving and again before drawing, so a stored
 * layout can never push content off the card or point an image at someone else's site.
 */
export type ElId = "gk" | "names" | "occ" | "when" | "venue" | "msg";
export const ELS: { id: ElId; label: string }[] = [
  { id: "gk", label: "Invitation line" },
  { id: "names", label: "Names" },
  { id: "occ", label: "Occasion" },
  { id: "when", label: "Date and time" },
  { id: "venue", label: "Venue" },
  { id: "msg", label: "Message" },
];

export type ElBox = { s?: number; x?: number; y?: number; w?: number };
export type PhotoShape = "rect" | "round" | "circle" | "arch";
export const SHAPES: { id: PhotoShape; label: string }[] = [
  { id: "round", label: "Rounded" },
  { id: "rect", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "arch", label: "Arch" },
];
export type Photo = { id: string; src: string; x: number; y: number; w: number; shape: PhotoShape; front: boolean };
export type Layout = { els: Partial<Record<ElId, ElBox>>; photos: Photo[]; bg: string; dim: number };

export const MAX_PHOTOS = 4;
export const EMPTY_LAYOUT: Layout = { els: {}, photos: [], bg: "", dim: 35 };
export const BUCKET = "invite-media";
export const SIZE_MIN = 0.5;
export const SIZE_MAX = 2.5;
/** Largest photo the upload accepts (the editor shrinks photos well below this first). */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Files one host may keep; when they reach it, uploads no invitation uses are cleared out first. */
export const MAX_FILES = 40;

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

/** Accepts anything (form text, database JSON) and returns a safe layout. */
export function cleanLayout(raw: unknown, userId?: string): Layout {
  let r: unknown = raw;
  if (typeof r === "string") {
    try {
      r = r.trim() ? JSON.parse(r) : {};
    } catch {
      r = {};
    }
  }
  const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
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
    if (Object.keys(box).length) els[id] = box;
  }
  const photos: Photo[] = [];
  const ids = new Set<string>();
  if (Array.isArray(o.photos)) {
    for (const p of o.photos.slice(0, MAX_PHOTOS)) {
      if (!p || typeof p !== "object") continue;
      const q = p as Record<string, unknown>;
      if (!isOurPhoto(q.src, userId)) continue;
      // Each photo needs its own id (the editor selects photos by it).
      let id = typeof q.id === "string" && /^[\w-]{1,24}$/.test(q.id) ? q.id : "";
      for (let k = photos.length + 1; !id || ids.has(id); k++) id = `p${k}`;
      ids.add(id);
      photos.push({
        id,
        src: q.src as string,
        x: num(q.x, 0, 100) ?? 50,
        y: num(q.y, 0, 100) ?? 50,
        w: num(q.w, 10, 100) ?? 56,
        shape: SHAPES.some((s) => s.id === q.shape) ? (q.shape as PhotoShape) : "round",
        front: q.front === true,
      });
    }
  }
  return {
    els,
    photos,
    bg: isOurPhoto(o.bg, userId) ? (o.bg as string) : "",
    dim: num(o.dim, 0, 80) ?? EMPTY_LAYOUT.dim,
  };
}

/** Free layout: the host has moved at least one text element, so all of them are placed by position. */
export function isFree(l: Layout): boolean {
  return ELS.some(({ id }) => l.els[id]?.x !== undefined);
}

export function isEmptyLayout(l: Layout): boolean {
  return !Object.keys(l.els).length && !l.photos.length && !l.bg;
}

/** A stored layout as the editor's hidden field holds it: JSON, or empty for an untouched card. */
export function layoutJson(raw: unknown): string {
  const l = cleanLayout(raw);
  return isEmptyLayout(l) ? "" : JSON.stringify(l);
}

/** What is stored for a layout: an empty object for a card the host has not rearranged. */
export function packLayout(l: Layout): Layout | Record<string, never> {
  return isEmptyLayout(l) ? {} : l;
}

/** Paths (inside the bucket) of the photos a layout uses. */
export function photoPaths(l: Layout): string[] {
  const all = [...l.photos.map((p) => p.src), ...(l.bg ? [l.bg] : [])];
  const base = mediaPrefix();
  return Array.from(new Set(all.filter((s) => s.startsWith(base)).map((s) => s.slice(base.length))));
}
