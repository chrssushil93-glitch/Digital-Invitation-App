import { FORTUNE_CATS, FORTUNE_LABEL, LIM, NAME_MAX, type Exp, type FortuneCat, type Results, type StallId, type Ticket } from "@/lib/club";
import { BALLOONS, BOTTLES } from "@/lib/clubgames";
import { WISH_LEN, cleanWish, tidyLine } from "@/lib/clubwords";

/**
 * What goes on The Midnight Wall: a card per pin, holding a stall's result or a wish, the guest's name,
 * perhaps a line of their own and a photo. The database checks every card again with the same rules
 * (supabase/migrations/2026-12-17-club.sql, wall_clean and wall_post); these are for the guest's phone
 * and the site's routes.
 */

/** Guests' photos for the wall: a public bucket, one folder per invitation, places handed out by the database. */
export const WALL_BUCKET = "wall-photos";
export const WALL_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp)$/;
/** Largest photo the site takes (the browser shrinks photos well below this first). */
export const WALL_PHOTO_BYTES = 3 * 1024 * 1024;
/** Longest side of a photo once the browser has shrunk it. */
export const WALL_PHOTO_SIDE = 1600;

/** A wall photo's public address. */
export function wallPhotoUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${WALL_BUCKET}/${path}`;
}

export type PostKind = StallId | "wish";
export const POST_KINDS: readonly PostKind[] = ["oracle", "balloons", "rings", "mood", "wish"];

export type PostBody = {
  oracle: { cat: FortuneCat; text: string; note?: string };
  balloons: { prizes: string[]; note?: string };
  rings: { prizes: string[]; note?: string };
  mood: Ticket & { note?: string };
  wish: { text: string };
};

type PostOf<K extends PostKind> = {
  id: string;
  name: string;
  kind: K;
  body: PostBody[K];
  /** The photo's address, when there is one. */
  photo: string | null;
  /** Pending: waiting for the host (only its poster sees it). */
  status: "live" | "pending";
  /** When it was pinned (ISO time). */
  at: string;
  /** Pinned from this device: its poster may remove it. */
  mine: boolean;
};
export type Post = { [K in PostKind]: PostOf<K> }[PostKind];

type O = Record<string, unknown>;
const isObj = (v: unknown): v is O => !!v && typeof v === "object" && !Array.isArray(v);
const onlyKeys = (o: O, keys: readonly string[]) => Object.keys(o).every((k) => keys.includes(k));

/** One line of at most max characters, or null when it is empty or longer. */
function textOf(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = tidyLine(v);
  return t && Array.from(t).length <= max ? t : null;
}

/**
 * A card's contents as sent, checked: the keys of its kind and nothing else, every text one line within
 * its limit, the numbers in range. The guest's own line (note) may be left out or empty. Null when it
 * does not hold up. The word filter is separate (wordProblem).
 */
export function cleanBody<K extends PostKind>(kind: K, raw: unknown): PostBody[K] | null;
export function cleanBody(kind: string, raw: unknown): PostBody[PostKind] | null;
export function cleanBody(kind: string, raw: unknown): PostBody[PostKind] | null {
  if (!isObj(raw)) return null;
  let note: string | undefined;
  if ("note" in raw && kind !== "wish") {
    if (typeof raw.note !== "string") return null;
    if (tidyLine(raw.note)) {
      const n = textOf(raw.note, WISH_LEN);
      if (!n) return null;
      note = n;
    }
  }
  const withNote = <T extends object>(b: T) => (note ? { ...b, note } : b);
  switch (kind) {
    case "wish": {
      const text = onlyKeys(raw, ["text"]) ? textOf(raw.text, WISH_LEN) : null;
      return text ? { text } : null;
    }
    case "oracle": {
      if (!onlyKeys(raw, ["cat", "text", "note"]) || !(FORTUNE_CATS as readonly unknown[]).includes(raw.cat)) return null;
      const text = textOf(raw.text, LIM.fortune);
      return text ? withNote({ cat: raw.cat as FortuneCat, text }) : null;
    }
    case "balloons":
    case "rings": {
      const most = kind === "balloons" ? BALLOONS : BOTTLES;
      if (!onlyKeys(raw, ["prizes", "note"]) || !Array.isArray(raw.prizes) || raw.prizes.length > most) return null;
      const prizes = raw.prizes.map((p) => textOf(p, LIM.item));
      return prizes.every((p): p is string => p !== null) ? withNote({ prizes }) : null;
    }
    case "mood": {
      if (!onlyKeys(raw, ["mood", "colour", "number", "month", "snack", "resolution", "no", "note"])) return null;
      const [mood, colour, month, snack, resolution] = (["mood", "colour", "month", "snack", "resolution"] as const).map((k) => textOf(raw[k], LIM.item));
      const number = raw.number;
      if (!mood || !colour || !month || !snack || !resolution) return null;
      if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > 99) return null;
      if (typeof raw.no !== "string" || !/^\d{4}$/.test(raw.no)) return null;
      return withNote({ mood, colour, number, month, snack, resolution, no: raw.no });
    }
    default:
      return null;
  }
}

/** Every piece of text on a card (for the word filter). */
export function bodyWords(b: PostBody[PostKind]): string[] {
  return Object.values(b).flatMap((v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []));
}

/** A card for one of the guest's results (with their own line, if any); null when that stall has no result yet. */
export function bodyFor(kind: StallId, results: Results, note = ""): PostBody[StallId] | null {
  const n = tidyLine(note);
  const extra = n ? { note: n } : {};
  switch (kind) {
    case "oracle":
      return results.oracle ? { cat: results.oracle.cat, text: results.oracle.text, ...extra } : null;
    case "balloons":
      return results.balloons ? { prizes: results.balloons, ...extra } : null;
    case "rings":
      return results.rings ? { prizes: results.rings, ...extra } : null;
    case "mood":
      return results.mood ? { ...results.mood, ...extra } : null;
  }
}

/** A post as the wall's route returns it, checked; null for anything malformed. */
export function cleanPost(v: unknown): Post | null {
  if (!isObj(v)) return null;
  const kind = v.kind as PostKind;
  if (!POST_KINDS.includes(kind)) return null;
  const body = cleanBody(kind, v.body);
  const name = textOf(v.name, NAME_MAX);
  if (!body || !name || typeof v.id !== "string" || typeof v.at !== "string") return null;
  return {
    id: v.id, name, kind, body,
    photo: typeof v.photo === "string" && /^https?:\/\//.test(v.photo) ? v.photo : null,
    status: v.status === "pending" ? "pending" : "live",
    at: v.at,
    mine: v.mine === true,
  } as Post;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** A card in a sentence, for sharing it. */
export function postText(p: Post, exp: Exp): string {
  const quote = (s?: string) => (s ? ` “${s}”` : "");
  switch (p.kind) {
    case "wish":
      return `${p.name}’s wish for 2027:${quote(p.body.text)}`;
    case "oracle":
      return `${p.name} drew ${FORTUNE_LABEL[p.body.cat]} at ${exp.games.oracle.title}:${quote(p.body.text)}${quote(p.body.note)}`;
    case "balloons":
    case "rings": {
      const title = exp.games[p.kind].title;
      const won = p.body.prizes.length
        ? `${p.name} won ${list(p.body.prizes)} at ${title}.`
        : `${p.name} played ${title}: no prizes this time.`;
      return `${won}${quote(p.body.note)}`;
    }
    case "mood": {
      const t = p.body;
      return `${p.name}’s 2027 from ${exp.games.mood.title}: ${t.mood}. Lucky colour ${t.colour}, lucky number ${t.number}, month ${t.month}.${quote(t.note)}`;
    }
  }
}

/** What the guest is told when a pin does not go up, by the reason the site or the database gave. */
export const PIN_ERROR: Record<string, string> = {
  empty: "Write a few words first.",
  long: `Keep it to ${WISH_LEN} characters.`,
  link: "Links cannot go on the wall. Take the address out and try again.",
  words: "That has a word the wall does not allow. Please change it.",
  name: "Add your name so everyone knows who pinned it.",
  busy: "That is a lot of pins in a short while. Try again later.",
  closed: "The wall is closed right now.",
  guests: "The wall is open to guests who have said yes.",
  photos: "Photos are not being taken on this wall.",
  photo: "That photo could not be added. Try another one, or pin without it.",
  failed: "Could not pin it. Please try again.",
};

/** The guest's own words checked for the pin sheet: null when fine, otherwise the reason. */
export function wishProblem(text: string, required: boolean): string | null {
  if (!required && !tidyLine(text)) return null;
  const c = cleanWish(text);
  return c.ok ? null : c.reason;
}
