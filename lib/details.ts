import { langInfo, type Lang } from "./langs";
// only the small table of time words and function names, not the packs (tests/checks/08-weight.cjs)
import { clockOf } from "./lang/clock";
import type { TimeWords } from "./lang/pack";

/**
 * An invitation's structured details (invites.details) and its functions (invite_events): what the
 * card's free wording cannot say on its own. The main date and time are kept as a date and a clock
 * time, so the editor can write them out in the invitation's language (date_text and time_text on the
 * card stay the host's own words) and, later, guests can add them to a calendar.
 *
 * Everything is checked here, on the server before saving and again before showing it to guests; the
 * database checks lengths and shapes once more.
 */
export type Details = {
  /** Who is hosting, as the host wants it said: "Hosted by the Sharma family". */
  hosts: string;
  /** The main date (YYYY-MM-DD) and start time (HH:MM, 24-hour). */
  date: string;
  time: string;
  /** The venue's full address (the card shows the short venue line). */
  address: string;
  /** A link to the venue on a maps site (see isMapUrl). */
  map: string;
  dress: string;
  /** The date replies are due (YYYY-MM-DD). */
  rsvp_by: string;
  contact_name: string;
  contact_phone: string;
};

export const EMPTY_DETAILS: Details = {
  hosts: "", date: "", time: "", address: "", map: "", dress: "", rsvp_by: "", contact_name: "", contact_phone: "",
};

/** One function of the event: Mehendi on Friday evening, the wedding on Sunday… */
export type EventItem = {
  /** The database id once saved; empty for a new one. */
  id: string;
  kind: string;
  name: string;
  date: string;
  start: string;
  end: string;
  venue: string;
  address: string;
  map: string;
  dress: string;
  note: string;
};

export const MAX_EVENTS = 12;

export const LIMITS = {
  hosts: 160, address: 300, map: 300, dress: 120, contact_name: 80, contact_phone: 20,
  event: { name: 60, venue: 160, address: 300, map: 300, dress: 120, note: 300 },
} as const;

/** The usual functions, with their names in each language and an icon from lib/icons.ts. */
export const EVENT_KINDS: { id: string; en: string; hi: string; mr: string; icon: string }[] = [
  { id: "engagement", en: "Engagement", hi: "सगाई", mr: "साखरपुडा", icon: "engagement" },
  { id: "mehendi", en: "Mehendi", hi: "मेहंदी", mr: "मेहंदी", icon: "mehendi" },
  { id: "haldi", en: "Haldi", hi: "हल्दी", mr: "हळद", icon: "haldi" },
  { id: "sangeet", en: "Sangeet", hi: "संगीत संध्या", mr: "संगीत", icon: "sangeet" },
  { id: "wedding", en: "Wedding ceremony", hi: "विवाह समारोह", mr: "विवाह सोहळा", icon: "wedding" },
  { id: "reception", en: "Reception", hi: "स्वागत समारोह", mr: "स्वागत समारंभ", icon: "reception" },
  { id: "puja", en: "Pooja", hi: "पूजा", mr: "पूजा", icon: "puja" },
  { id: "dinner", en: "Dinner", hi: "भोज", mr: "स्नेहभोजन", icon: "reception" },
  { id: "party", en: "Party", hi: "पार्टी", mr: "पार्टी", icon: "party" },
  { id: "other", en: "Other", hi: "अन्य", mr: "इतर", icon: "sparkle" },
];

export const kindOf = (id: string) => EVENT_KINDS.find((k) => k.id === id);

/** A function's name in the invitation's language ("" for an unknown kind). */
export function kindName(id: string, lang: Lang): string {
  const k = kindOf(id);
  if (!k) return "";
  if (lang === "en" || lang === "hi" || lang === "mr") return k[lang];
  return clockOf(lang)?.events[id] ?? k.en;
}

// ---------------------------------------------------------------- checking

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const PHONE = /^\+?[0-9][0-9 ()-]{4,18}[0-9]$/;

/** A real calendar date written YYYY-MM-DD, within a sensible range. */
export function isDate(v: unknown): v is string {
  const m = typeof v === "string" ? DATE.exec(v) : null;
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export const isTime = (v: unknown): v is string => typeof v === "string" && TIME.test(v);

const MAP_HOSTS = new Set([
  "maps.app.goo.gl", "g.page", "maps.apple.com", "maps.google.com", "maps.google.co.in",
  "www.openstreetmap.org", "openstreetmap.org", "osm.org", "www.bing.com", "bing.com",
  "wego.here.com", "www.waze.com", "waze.com", "www.mappls.com", "mappls.com",
]);
/** Hosts whose map pages live under /maps. */
const MAPS_PATH_HOSTS = new Set(["www.google.com", "google.com", "www.google.co.in", "google.co.in", "goo.gl"]);

/**
 * A link to a place on a maps site (Google Maps, Apple Maps, OpenStreetMap, Bing, Here, Waze, Mappls).
 * Only these: the link is shown to guests as "Open in Maps", so it must not lead anywhere else.
 */
export function isMapUrl(v: unknown): v is string {
  if (typeof v !== "string" || v.length > LIMITS.map || /\s/.test(v)) return false;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase();
  if (MAP_HOSTS.has(host)) return true;
  return MAPS_PATH_HOSTS.has(host) && /^\/maps(\/|$|\?)/.test(u.pathname);
}

export const isPhone = (v: unknown): v is string => typeof v === "string" && PHONE.test(v.trim());

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const lines = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");

function parse(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  try {
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Accepts anything (form JSON, database JSON) and returns details that are safe to store and show. */
export function cleanDetails(raw: unknown): Details {
  const r = parse(raw);
  const o = r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {};
  const map = typeof o.map === "string" ? o.map.trim() : "";
  const phone = typeof o.contact_phone === "string" ? o.contact_phone.trim() : "";
  return {
    hosts: text(o.hosts, LIMITS.hosts),
    date: isDate(o.date) ? o.date : "",
    time: isTime(o.time) ? o.time : "",
    address: lines(o.address, LIMITS.address),
    map: isMapUrl(map) ? map : "",
    dress: text(o.dress, LIMITS.dress),
    rsvp_by: isDate(o.rsvp_by) ? o.rsvp_by : "",
    contact_name: text(o.contact_name, LIMITS.contact_name),
    contact_phone: isPhone(phone) ? phone.replace(/\s+/g, " ") : "",
  };
}

/** Only the details that are filled in (what is stored). */
export function packDetails(d: Details): Partial<Details> {
  return Object.fromEntries(Object.entries(d).filter(([, v]) => v)) as Partial<Details>;
}

/** The functions from the editor's form (JSON) or the database, checked, in order, at most MAX_EVENTS. */
export function cleanEvents(raw: unknown, lang: Lang = "en"): EventItem[] {
  const r = parse(raw);
  if (!Array.isArray(r)) return [];
  const out: EventItem[] = [];
  for (const x of r) {
    if (out.length >= MAX_EVENTS) break;
    if (!x || typeof x !== "object") continue;
    const e = x as Record<string, unknown>;
    const kind = typeof e.kind === "string" && kindOf(e.kind) ? e.kind : "";
    const name = text(e.name, LIMITS.event.name) || (kind ? kindName(kind, lang) : "");
    if (!name) continue;
    const map = typeof e.map === "string" ? e.map.trim() : "";
    const start = isTime(e.start) ? e.start : "";
    const end = isTime(e.end) ? e.end : "";
    out.push({
      id: typeof e.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.id) ? e.id : "",
      kind,
      name,
      date: isDate(e.date) ? e.date : "",
      start,
      end: start ? end : "",
      venue: text(e.venue, LIMITS.event.venue),
      address: lines(e.address, LIMITS.event.address),
      map: isMapUrl(map) ? map : "",
      dress: text(e.dress, LIMITS.event.dress),
      note: lines(e.note, LIMITS.event.note),
    });
  }
  return out;
}

/** What is wrong with a details form, field by field, in words the host can act on (empty when nothing is). */
export function detailProblems(raw: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  const map = typeof raw.map === "string" ? raw.map.trim() : "";
  if (map && !isMapUrl(map)) out.map = "Paste a link from Google Maps, Apple Maps or another maps site.";
  const phone = typeof raw.contact_phone === "string" ? raw.contact_phone.trim() : "";
  if (phone && !isPhone(phone)) out.contact_phone = "Use digits, with + and spaces if you like.";
  return out;
}

// ---------------------------------------------------------------- writing dates and times out

const utcNoon = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 6, 30));
};

/** "Sunday, 14 February 2027", "रविवार, 14 फ़रवरी 2027", "रविवार, १४ फेब्रुवारी, २०२७". */
export function formatDate(iso: string, lang: Lang): string {
  if (!isDate(iso)) return "";
  return utcNoon(iso).toLocaleDateString(langInfo(lang).locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "Sun, 14 Feb" and the like, for lists. */
export function formatShortDate(iso: string, lang: Lang): string {
  if (!isDate(iso)) return "";
  return utcNoon(iso).toLocaleDateString(langInfo(lang).locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** The time of day a clock time falls in, as Hindi and Marathi invitations say it. */
function period(h: number, lang: "hi" | "mr"): string {
  if (lang === "hi") return h >= 4 && h < 12 ? "सुबह" : h >= 12 && h < 16 ? "दोपहर" : h >= 16 && h < 20 ? "शाम" : "रात";
  return h >= 4 && h < 12 ? "सकाळी" : h >= 12 && h < 16 ? "दुपारी" : h >= 16 && h < 20 ? "सायंकाळी" : "रात्री";
}

/** A clock time in one of the newer languages, as its pack writes it: "મધ્યાહ્ન 1", "সন্ধ্যা 7টা", "las 19:30", "la 1:00 p. m.", "19". */
function packClock(h: number, m: number, t: TimeWords): string {
  const shown = t.clock === "24h" ? h : h % 12 || 12;
  const num = m || !t.dropZero ? `${shown}:${String(m).padStart(2, "0")}` : `${shown}${t.whole ?? ""}`;
  const art = t.article ? `${t.article[shown === 1 ? 0 : 1]} ` : "";
  if (t.clock === "period") {
    const ps = t.periods ?? [];
    // hours before the first period's start belong to the last (after midnight is still night)
    const word = ps.reduce((w, [from, name]) => (h >= from ? name : w), ps[ps.length - 1]?.[1] ?? "");
    return `${word} ${num}`.trim();
  }
  if (t.clock === "ampm") return `${art}${num} ${t.ampm?.[h < 12 ? 0 : 1] ?? ""}`.trim();
  return `${art}${num}`;
}

/** A clock time as the language says it: "7:30 PM", "शाम 7:30", "सायंकाळी 7:30" (whole hours drop ":00" in Hindi and Marathi); the newer languages follow their packs. */
export function formatClock(hhmm: string, lang: Lang): string {
  if (!isTime(hhmm)) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const c = clockOf(lang);
  if (c) return packClock(h, m, c.time);
  const h12 = h % 12 || 12;
  if (lang === "en") return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return `${period(h, lang === "mr" ? "mr" : "hi")} ${h12}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

/** The card's time line: "7:30 PM onwards" / "शाम 7:30 बजे से" / "सायंकाळी 7:30 पासून", or a range when there is an end. */
export function formatTime(start: string, lang: Lang, end = ""): string {
  if (!isTime(start)) return "";
  const a = formatClock(start, lang);
  const c = clockOf(lang);
  if (isTime(end)) {
    const b = formatClock(end, lang);
    if (c) return c.time.range.replace("{a}", a).replace("{b}", b);
    return lang === "en" ? `${a} to ${b}` : lang === "hi" ? `${a} से ${b} बजे तक` : `${a} ते ${b} पर्यंत`;
  }
  if (c) return c.time.from.replace("{t}", a);
  return lang === "en" ? `${a} onwards` : lang === "hi" ? `${a} बजे से` : `${a} पासून`;
}

/** A function's date and time on one line, for the guest page and lists. */
export function eventWhen(e: Pick<EventItem, "date" | "start" | "end">, lang: Lang): string {
  return [formatDate(e.date, lang), formatTime(e.start, lang, e.end)].filter(Boolean).join(", ");
}

/** A maps search for a venue the host typed (used when they have not pasted a map link). */
export const mapsSearch = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
