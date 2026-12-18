import { startsAt, type Exp, type Guest } from "./club";

/**
 * The Midnight Club's reply: the checks the form and the route share (the database makes them again,
 * supabase/migrations/2026-12-17-club.sql), the words for each outcome, and the calendar entry.
 */

/** Pass codes: ten letters and digits that cannot be misread (no 0, O, 1, I or L). */
export const PASS_RE = /^[A-HJKMNP-Z2-9]{10}$/;
/** The random key a guest's browser keeps for an invitation (components/club/store.ts). */
export const SECRET_RE = /^[0-9a-f]{32}$/;
export const SLUG_RE = /^[a-z0-9]{4,32}$/;
/**
 * True unless the request plainly comes from another site: what guests send comes from the invitation's
 * own page (a browser always says where a POST comes from; tools that say nothing are let through, the
 * database's own checks and limits still apply).
 */
export function fromOwnPage(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
/** As long as the database allows for a reply's name. */
export const REPLY_NAME_MAX = 80;

/**
 * A mobile number as the database keeps it: digits only, with an Indian number's 0 or +91 taken off
 * (098765 43210, +91 98765 43210 and 9876543210 are the same guest). Empty when it is not 10 to 15 digits.
 */
export function cleanPhone(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let d = raw.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  return d.length >= 10 && d.length <= 15 ? d : "";
}

/** A kept number written out for reading: 98765 43210, or +44 7911123456 style for other countries. */
export function showPhone(d: string): string {
  if (/^\d{10}$/.test(d)) return `${d.slice(0, 5)} ${d.slice(5)}`;
  return d ? `+${d}` : "";
}

/** An email, lower-cased: "" when none was given, null when it is not an address. */
export function cleanEmail(raw: unknown): string | null {
  const e = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!e) return "";
  return e.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : null;
}

/** A name for the reply: one line, at most 80 characters. */
export function cleanReplyName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).slice(0, REPLY_NAME_MAX).join("").trim();
}

export type ReplyBody = { slug: string; secret: string; name: string; resp: "yes" | "no"; phone: string; email: string; guests: number };
export type ReplyError = "invalid" | "busy" | "closed" | "server";
export type ReplyResult = { ok: true; pass?: string } | { ok: false; error: ReplyError };

/** What a guest reads for each way a reply can fail. */
export const REPLY_MSG: Record<ReplyError, string> = {
  invalid: "Some details were not accepted. Check them and try again.",
  busy: "Too many replies at once. Please try again in a few minutes.",
  closed: "This invitation is not taking replies right now.",
  server: "Could not send your reply. Please try again.",
};

/**
 * The route's check of what a browser sent: the shape and the limits (yes needs a mobile number; an
 * email is optional). Null when anything is off. The host's own limit on people is the database's to check.
 */
export function checkReply(v: unknown): ReplyBody | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const slug = typeof o.slug === "string" ? o.slug : "";
  const secret = typeof o.secret === "string" ? o.secret : "";
  const name = cleanReplyName(o.name);
  const resp = o.resp === "yes" || o.resp === "no" ? o.resp : null;
  if (!SLUG_RE.test(slug) || !SECRET_RE.test(secret) || !name || !resp) return null;
  if (resp === "no") return { slug, secret, name, resp, phone: "", email: "", guests: 1 };
  const phone = cleanPhone(o.phone);
  const email = cleanEmail(o.email);
  const guests = typeof o.guests === "number" && Number.isInteger(o.guests) ? o.guests : NaN;
  if (!phone || email === null || !(guests >= 1 && guests <= 20)) return null;
  return { slug, secret, name, resp, phone, email, guests };
}

export const passPath = (slug: string, pass: string) => `/i/${slug}/pass/${pass}`;

// ---------------------------------------------------------------- the calendar entry

/** How long the party lasts in a guest's calendar when the host has not said. */
const HOURS = 4;
const IST_MS = 330 * 60 * 1000;

/** A moment as Indian Standard Time, the way calendar files write it: 20261231T210000. */
function istStamp(t: Date): string {
  const d = new Date(t.getTime() + IST_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}00`;
}

const utcStamp = (t: Date) => t.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Text inside a calendar file: backslashes, semicolons, commas and line breaks escaped. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Calendar files keep lines to 75 bytes; longer ones continue on the next line after a space. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of Array.from(line)) {
    const n = enc.encode(ch).length;
    const room = out.length === 0 ? 75 : 74;
    if (bytes + n > room) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function eventText(g: Guest, exp: Exp, url?: string) {
  const title = g.title || exp.brand.name;
  const where = [g.venue, g.address.replace(/\n/g, ", ")].filter(Boolean).join(", ");
  const about = [
    g.hosts && `Hosted by ${g.hosts}`,
    g.dress && `Dress code: ${g.dress}`,
    g.contactPhone && `Questions: ${g.contactName ? `${g.contactName}, ` : ""}${g.contactPhone}`,
    url,
  ].filter(Boolean).join("\n");
  return { title, where, about };
}

/** The party as a calendar file (.ics), in Indian Standard Time; null when the host has not set a date. */
export function icsFor(g: Guest, exp: Exp, url?: string, now: Date = new Date()): string | null {
  const start = startsAt(g);
  if (!start) return null;
  const end = new Date(start.getTime() + HOURS * 3600 * 1000);
  const { title, where, about } = eventText(g, exp, url);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nimantran//The Midnight Club//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Kolkata",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:midnight-club-${g.slug}-${istStamp(start).slice(0, 8)}@nimantran`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART;TZID=Asia/Kolkata:${istStamp(start)}`,
    `DTEND;TZID=Asia/Kolkata:${istStamp(end)}`,
    `SUMMARY:${esc(title)}`,
    where && `LOCATION:${esc(where)}`,
    about && `DESCRIPTION:${esc(about)}`,
    url && `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean) as string[];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** The same party as a Google Calendar link (Android phones open .ics files poorly). */
export function googleCalendarUrl(g: Guest, exp: Exp, url?: string): string | null {
  const start = startsAt(g);
  if (!start) return null;
  const end = new Date(start.getTime() + HOURS * 3600 * 1000);
  const { title, where, about } = eventText(g, exp, url);
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${istStamp(start)}/${istStamp(end)}`,
    ctz: "Asia/Kolkata",
    details: about,
    location: where,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

// ---------------------------------------------------------------- the countdown

export type Left = { days: number; hours: number; minutes: number };

/** Whole days, hours and minutes from now until the party starts; null once it has started. */
export function timeLeft(start: Date, now: Date): Left | null {
  const ms = start.getTime() - now.getTime();
  if (ms <= 0) return null;
  const mins = Math.ceil(ms / 60000);
  return { days: Math.floor(mins / 1440), hours: Math.floor((mins % 1440) / 60), minutes: mins % 60 };
}
