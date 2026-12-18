/**
 * The Midnight Wall's word filter: what a guest may not pin. Links are refused (the wall is not for
 * advertising) and so are the words below, in English, Hinglish and Hindi. The database runs the very
 * same check on everything it is sent (supabase/migrations/2026-12-17-club.sql, wall_problem): the two
 * lists below are copied there word for word, and a unit test keeps them equal. Anything the filter
 * misses, the host hides from the dashboard.
 *
 * How text is compared: Unicode compatibility forms are unfolded (so ｆｕｃｋ and fück read as fuck),
 * accents and invisible characters are dropped, letters are lower-cased and the usual digit swaps are
 * undone (sh1t reads as shit). A listed word only counts on its own, never inside a longer word
 * (Scunthorpe, Dickens and cocktails are fine), with an optional English ending (s, es, ed, er, ers,
 * ing, in, z).
 */

/** Words the wall refuses (lower case; Hindi as written). Copied verbatim into the database. */
export const WORDS =
  "fuck|motherfucker|fuk|fck|shit|shitty|shithead|bullshit|bitch|bastard|asshole|arsehole|dick|dickhead|cock|pussy|cunt|twat|wanker|slut|whore|nigger|nigga|faggot|fag|retard|chink|paki|porn|xxx|nudes|rape|rapist|dildo|boobs|tits|madarchod|maderchod|behenchod|bhenchod|benchod|behanchod|bahenchod|chutiya|chutiye|chutia|choot|chut|gaand|gandu|gaandu|lund|lauda|lavda|lawda|lodu|bhosdi|bhosdike|bhosdiwale|bhosda|bhosadi|randi|harami|haramkhor|kutiya|jhaat|jhaatu|chodu|bsdk|bkl|mkc|चूतिया|चुतिया|चूत|मादरचोद|बहनचोद|भेनचोद|भोसड़ी|भोसड़ीके|भोसडी|गांड|गाँड|गांडू|गाण्डू|लौड़ा|लौडा|लंड|रंडी|रण्डी|हरामी|हरामखोर|झाट|झांटू|कुतिया|चोदू";

/** Endings that make a word an address (bit.ly, wa.me, example.in). Copied verbatim into the database. */
export const TLDS = "com|net|org|in|io|co|me|ly|xyz|app|info|biz|online|site|link|gg|tv|us|uk|ru|cn|shop|store|live|club|top|ai|dev|ws|cc|tk";

/** Longest wish, and longest line a guest adds to a pinned result. */
export const WISH_LEN = 140;

// A letter or digit of the scripts the filter knows; anything else (space, punctuation, emoji) ends a word.
const EDGE = "[^a-z0-9\\u0900-\\u097f]";
const LINK_RE = new RegExp(`[hH][tT][tT][pP][sS]?://|[wW][wW][wW]\\.|[a-zA-Z0-9-]+\\.(${TLDS})($|[^a-zA-Z0-9\\u0900-\\u097f])`);
const WORD_RE = new RegExp(`(^|${EDGE})(${WORDS.normalize("NFKD")})(s|es|ed|er|ers|ing|in|z)?($|${EDGE})`);
const SWAPS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/** Unicode unfolded, accents and invisible characters out (case kept: an address is told by its case). */
function fold(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200d\u2060\ufeff\u00ad]/g, "");
}

/** What is wrong with a piece of text for the wall: "link", "words", or null when it may go up. */
export function wordProblem(text: string): "link" | "words" | null {
  const t = fold(text);
  if (LINK_RE.test(t)) return "link";
  if (WORD_RE.test(t.toLowerCase().replace(/[013457@$]/g, (c) => SWAPS[c]))) return "words";
  return null;
}

/** One line of text: control characters and runs of spaces become one space, ends trimmed. */
export function tidyLine(v: unknown): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";
}

export type WishCheck = { ok: true; text: string } | { ok: false; reason: "empty" | "long" | "link" | "words" };

/** A guest's own words for the wall (a wish, or the line under a pinned result), tidied and checked. */
export function cleanWish(text: unknown): WishCheck {
  const t = tidyLine(text);
  if (!t) return { ok: false, reason: "empty" };
  if (Array.from(t).length > WISH_LEN) return { ok: false, reason: "long" };
  const p = wordProblem(t);
  return p ? { ok: false, reason: p } : { ok: true, text: t };
}
