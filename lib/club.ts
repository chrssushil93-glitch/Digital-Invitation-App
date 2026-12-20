import { cleanDetails, formatDate, formatTime, isDate, isTime, mapsSearch } from "./details";

/**
 * The Midnight Club: a New Year carnival invitation (an "experience"). Its settings live in
 * invites.experience; this file holds their shape, the defaults (every word a guest reads, every prize
 * and fortune), and cleanExp, which runs before saving and again before showing them, so a guest only
 * ever sees text, colours and our own uploaded files.
 */

export const CLUB = "The Midnight Club";
export const isClub = (design: string | null | undefined): boolean => design === CLUB;

export type StallId = "oracle" | "balloons" | "rings" | "mood";
export const STALL_IDS: readonly StallId[] = ["oracle", "balloons", "rings", "mood"];

export type FortuneCat = "love" | "money" | "career" | "travel" | "adventure" | "friendship" | "happiness";
export const FORTUNE_CATS: readonly FortuneCat[] = ["love", "money", "career", "travel", "adventure", "friendship", "happiness"];
export const FORTUNE_LABEL: Record<FortuneCat, string> = {
  love: "Love", money: "Money", career: "Career", travel: "Travel", adventure: "Adventure", friendship: "Friendship", happiness: "Happiness",
};

/** The five moments a host can give their own sound. */
export type SoundId = "gate" | "seal" | "win" | "miss" | "midnight";
export const SOUND_IDS: readonly SoundId[] = ["gate", "seal", "win", "miss", "midnight"];

/**
 * Hosts' own music and sounds: a public bucket, one folder per host (supabase/migrations/2026-12-17-club.sql).
 * 4 MB a file, because an upload passes through the site's server, which takes bodies up to 4.5 MB.
 */
export const AUDIO_BUCKET = "invite-audio";
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
/** Files a host keeps at once; unused ones older than a day are cleared to make room. */
export const MAX_AUDIO_FILES = 30;

export type Palette = { night: string; velvet: string; gold: string; ivory: string; bulb: string };
export const PALETTES: { id: string; name: string; c: Palette }[] = [
  { id: "midnight", name: "Midnight", c: { night: "#0c1533", velvet: "#5c1426", gold: "#c9a45c", ivory: "#f4ead5", bulb: "#ffd98a" } },
  { id: "velvet", name: "Velvet curtain", c: { night: "#1b0a17", velvet: "#7a1430", gold: "#d6ad62", ivory: "#f6ecd8", bulb: "#ffcf7a" } },
  { id: "emerald", name: "Emerald night", c: { night: "#07231f", velvet: "#6b1a2a", gold: "#cfae63", ivory: "#f1ead6", bulb: "#ffe29a" } },
  { id: "champagne", name: "Champagne", c: { night: "#1d1b26", velvet: "#4a2335", gold: "#e0c48a", ivory: "#faf3e3", bulb: "#fff0c2" } },
];

export type LetterFont = "fell" | "josefin" | "limelight";
export type Stall = { on: boolean; title: string; how: string; color: string; bg: string };

export type Exp = {
  v: 1;
  brand: {
    name: string; sub: string; tagline: string; welcome: string; ask: string; enter: string; arrived: string;
    hold: string; year: string;
  };
  letter: {
    greeting: string; heading: string; body: string; signoff: string;
    font: LetterFont; size: "s" | "m" | "l"; align: "left" | "center"; paper: "ivory" | "parchment" | "night"; deco: "stars" | "bulbs" | "none";
  };
  look: {
    palette: string; colors: Palette; backdrop: string; logo: string; photos: string[];
    scenery: "fair" | "skyline" | "none"; buttons: "ticket" | "round" | "square";
    fx: { confetti: boolean; fireworks: boolean; sparkle: boolean };
  };
  games: {
    heading: string;
    oracle: Stall & { fortunes: Record<FortuneCat, string[]> };
    balloons: Stall & { prizes: string[]; shots: number; pops: number };
    rings: Stall & { prizes: string[]; rings: number; wins: number };
    mood: Stall & { moods: string[]; colours: string[]; months: string[]; snacks: string[]; resolutions: string[] };
  };
  audio: { on: boolean; music: string; sounds: Record<SoundId, string> };
  wall: { on: boolean; title: string; sub: string; photos: boolean; approve: "photos" | "all"; who: "all" | "guests" };
  rsvp: {
    ask: string; yes: string; no: string; later: string; noTitle: string; noLine: string; maxGuests: number;
  };
  finale: { haul: string; title: string; line: string; share: string; whatsapp: string; again: string };
};

// ---------------------------------------------------------------- what a guest collects

export type Fortune = { cat: FortuneCat; text: string };
/** What the Mood Machine prints. */
export type Ticket = { mood: string; colour: string; number: number; month: string; snack: string; resolution: string; no: string };
export type Results = { oracle?: Fortune; balloons?: string[]; rings?: string[]; mood?: Ticket; wish?: string };

/** The invitation's own details, as a guest sees them (from the invitation's columns and details). */
export type Guest = {
  slug: string;
  /** The event's title (invites.n1). */
  title: string;
  hosts: string;
  /** YYYY-MM-DD and HH:MM, Indian Standard Time; empty when the host has not set them. */
  date: string;
  time: string;
  /** The date and time written out for reading. */
  when: string;
  venue: string;
  address: string;
  /** The host's map link, or a search for the venue. */
  map: string;
  dress: string;
  contactName: string;
  contactPhone: string;
  rsvpBy: string;
};

// ---------------------------------------------------------------- defaults

const FORTUNES: Record<FortuneCat, string[]> = {
  love: [
    "Someone has been rehearsing how to say hello to you. 2027 finally gives them the nerve.",
    "A love letter is on its way. It may arrive as a forwarded meme, but the feeling is real.",
    "Your heart gets an update in March: fewer bugs, more butterflies.",
    "You will meet someone who laughs at your worst jokes. Keep them.",
    "Romance arrives late, like everyone at a desi party, and stays till the very end.",
    "Your crush has been watching your stories. Post something good.",
  ],
  money: [
    "Money finds its way to you in 2027. Some of it is in last winter’s jacket pocket.",
    "A raise is on the horizon. So is a sale. Choose wisely.",
    "Your savings will grow faster than your houseplants did in 2026.",
    "An old friend finally pays you back, with interest, in chai.",
    "This year your payment alerts are mostly money coming in.",
    "A lucky deal lands in your lap around payday. Read the fine print, then celebrate.",
  ],
  career: [
    "Your boss finally learns your name, and how to spell it.",
    "A big opportunity knocks in 2027. Answer it, even if it knocks during lunch.",
    "You will crack the thing everyone called impossible, then make it look easy.",
    "A promotion is written in your stars, and in that email you have not opened yet.",
    "Your side project stops being a side story this year.",
    "Meetings get shorter, ideas get bigger, and your inbox reaches zero. Once.",
  ],
  travel: [
    "Pack light: a surprise trip finds you before the monsoon does.",
    "Your passport has been feeling lonely. 2027 fixes that.",
    "A window seat, a good playlist and a road you have never taken. Coming soon.",
    "The Goa trip your friends have planned since college finally happens.",
    "A train journey turns into the best story you tell all year.",
    "The mountains are calling your name. Answer before the hotels fill up.",
  ],
  adventure: [
    "You will say yes to something that scares you a little. Best decision of the year.",
    "A plan made at midnight becomes a legendary night out.",
    "You learn a new skill that surprises everyone, mostly you.",
    "Somewhere in 2027 a dance floor is waiting for your signature move.",
    "You order the spiciest thing on the menu and live to brag about it.",
    "A wrong turn leads you to your new favourite place on earth.",
  ],
  friendship: [
    "Your group chat finally makes a plan that actually happens.",
    "An old friend calls out of the blue. Pick up; it is worth it.",
    "You gain a new partner in crime. Choose your crimes responsibly.",
    "Your friends remember your birthday without a reminder. Mostly.",
    "The people at this party will still be your people next New Year.",
    "Someone owes you a big favour in 2027, and they will happily return it.",
  ],
  happiness: [
    "Small joys stack up: hot chai, good news and long Sunday naps.",
    "You will laugh so hard this year that you snort. Twice. In public.",
    "Peace of mind arrives quietly and decides to stay.",
    "Your favourite song plays at exactly the right moment, more than once.",
    "2027 brings fewer worries, better sleep and an excellent playlist.",
    "Every month brings at least one day you will want to remember forever.",
  ],
};

const DEFAULT_EXP: Exp = {
  v: 1,
  brand: {
    name: "THE MIDNIGHT CLUB",
    sub: "A New Year 2027 Experience",
    tagline: "One night. Four games. A thousand possibilities.",
    welcome: "Welcome to the last night of the year.",
    ask: "What’s your name, dost?",
    enter: "LET ME IN",
    arrived: "Arre {name}! Your midnight invitation has arrived.",
    hold: "Press and hold the seal",
    year: "2027",
  },
  letter: {
    greeting: "Dear {name},",
    heading: "You’re on the list",
    body:
      "Another year, another chapter, and another reason to celebrate.\n\n" +
      "Let’s leave the ordinary behind and welcome 2027 with games, surprises, laughter and unforgettable memories.\n\n" +
      "You are officially invited to THE MIDNIGHT CLUB.\n\n" +
      "See you under the stars!",
    signoff: "With love,",
    font: "fell", size: "m", align: "left", paper: "ivory", deco: "stars",
  },
  look: {
    palette: "midnight",
    colors: { ...PALETTES[0].c },
    backdrop: "", logo: "", photos: [],
    scenery: "fair", buttons: "ticket",
    fx: { confetti: true, fireworks: true, sparkle: true },
  },
  games: {
    heading: "FOUR STALLS. FOUR CHANCES. WHAT’S YOUR 2027 LOOKING LIKE?",
    oracle: {
      on: true, title: "THE ORACLE OF 2027", color: "#8a6fc4", bg: "",
      how: "Tap the deck. The Oracle shuffles, draws one card and reads your 2027.",
      fortunes: FORTUNES,
    },
    balloons: {
      on: true, title: "POP YOUR BAD LUCK", color: "#d2513a", bg: "",
      how: "Every balloon carries a bit of 2026’s bad luck. Pull back to aim, let go to fire. {shots} shooting stars, up to {pops} pops.",
      prizes: [
        "First slice of cake at midnight",
        "Skip the queue at the buffet",
        "One song request for the DJ",
        "Bad luck gone: 2027 starts spotless",
        "A hug from the host",
        "You pick the next party game",
        "A whole year of on-time cabs",
        "You win the next argument",
        "Dessert seconds, no questions asked",
        "A selfie with the whole party",
        "Dare the host to dance",
        "Goodbye worries, hello sunshine",
      ],
      shots: 10, pops: 4,
    },
    rings: {
      on: true, title: "RING IN YOUR LUCK", color: "#35b8ad", bg: "",
      how: "Drag a hoop and flick it at the turning tray. {rings} hoops, up to {wins} winning bottles.",
      prizes: [
        "A year of good hair days",
        "A front-row seat at every party",
        "A surprise weekend getaway",
        "A lucky streak at every game night",
        "The best playlist of your life",
        "A promotion-worthy year",
        "More chai, less chaos",
        "A brand-new best friend",
        "Golden-hour light in every photo",
      ],
      rings: 10, wins: 2,
    },
    mood: {
      on: true, title: "YOUR 2027 MOOD MACHINE", color: "#c9a45c", bg: "",
      how: "Turn the crank. Six dials spin, stop one by one and print your 2027 ticket.",
      moods: [
        "Main character energy", "Calm, cool and caffeinated", "Unbothered and thriving", "Chaotic good",
        "Soft life only", "Big boss energy", "Adventure mode: on", "Glow-up in progress", "Snack-powered optimist", "Ready for a plot twist",
      ],
      colours: ["Midnight blue", "Marigold", "Emerald", "Ruby red", "Champagne gold", "Lavender", "Peacock teal", "Saffron", "Rose pink", "Ivory"],
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      snacks: ["Pani puri", "Vada pav", "Samosa", "Masala peanuts", "Gulab jamun", "Cheese toast", "Jalebi", "Buttered popcorn", "Dhokla", "Kaju katli", "Bhel puri", "Momos"],
      resolutions: [
        "Say yes to more adventures", "Reply to messages within a day", "Drink more water, keep fewer regrets",
        "Call your grandparents every week", "Learn one new thing every month", "Dance like nobody’s filming",
        "Save first, splurge later", "Sleep before midnight (except tonight)", "Read twelve books", "Travel somewhere new",
        "Be kinder to yourself", "Plan less, live more",
      ],
    },
  },
  audio: { on: true, music: "", sounds: { gate: "", seal: "", win: "", miss: "", midnight: "" } },
  wall: { on: true, title: "The Midnight Wall", sub: "Everyone’s 2027 vibe", photos: true, approve: "photos", who: "all" },
  rsvp: {
    ask: "Will you be there when the clock strikes twelve?",
    yes: "YES, I’M COMING!",
    no: "CAN’T MAKE IT",
    later: "Reply later",
    noTitle: "We’ll miss you!",
    noLine: "The moon tipped its hat to you. The stalls are still open, so play from wherever you are.",
    maxGuests: 10,
  },
  finale: {
    haul: "YOUR MIDNIGHT CLUB HAUL",
    title: "2027 IS YOUR YEAR, {name}!",
    line: "Make it count. Make it unforgettable.",
    share: "SHARE MY RESULTS",
    whatsapp: "SHARE ON WHATSAPP",
    again: "PLAY AGAIN",
  },
};

/** A fresh copy of the defaults (callers may change it freely). */
export function defaultExp(): Exp {
  return JSON.parse(JSON.stringify(DEFAULT_EXP)) as Exp;
}

// ---------------------------------------------------------------- limits

export const LIM = {
  line: 120, short: 60, button: 28, title: 40, how: 160, body: 1200, item: 80, fortune: 160, list: 24, fortunes: 30, photos: 6, url: 400,
  shots: [1, 20], pops: [1, 12], rings: [1, 20], wins: [1, 9], guests: [1, 20],
} as const;
/** Guest names: long enough for "Bartholomew Fitzgerald-Ramachan", short enough for a ticket. */
export const NAME_MAX = 32;

// ---------------------------------------------------------------- cleaning

type O = Record<string, unknown>;
const obj = (v: unknown): O => (v && typeof v === "object" && !Array.isArray(v) ? (v as O) : {});

/** One line of text: control characters out, spaces collapsed, cut to max characters. */
export function line(v: unknown, max: number, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = cut(v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim(), max);
  return s || fallback;
}

/** A block of text with paragraphs kept (at most one blank line between them). */
function block(v: unknown, max: number, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = cut(
    v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim(),
    max,
  );
  return s || fallback;
}

/** Cuts by characters as people count them (an emoji or a Devanagari letter with its sign is one). */
function cut(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length <= max ? s : chars.slice(0, max).join("").trim();
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

function int(v: unknown, [lo, hi]: readonly [number, number], fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback;
}

const HEX = /^#[0-9a-f]{6}$/;
const color = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : fallback);

/** A list of short texts; an empty result keeps the defaults, so a game always has something to give. */
function list(v: unknown, max: number, maxItems: number, fallback: string[]): string[] {
  if (!Array.isArray(v)) return [...fallback];
  const out = v.map((x) => line(x, max, "")).filter(Boolean).slice(0, maxItems);
  return out.length ? out : [...fallback];
}

/** Public address of one of the site's own buckets, optionally one host's folder in it. */
export function bucketPrefix(bucket: "invite-media" | "invite-audio", userId?: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${bucket}/${userId ? `${userId}/` : ""}`;
}

/** An address of a file in our own bucket (with userId, in that host's folder); anything else becomes "". */
export function ownFile(v: unknown, bucket: "invite-media" | "invite-audio", userId?: string): string {
  if (typeof v !== "string" || !v || v.length > LIM.url || !/^[\w\-./:]+$/.test(v) || v.includes("..")) return "";
  const prefix = bucketPrefix(bucket, userId);
  return v.startsWith(prefix) && /^https?:\/\//.test(prefix) ? v : "";
}

function stall<T extends Stall>(raw: unknown, d: T, userId?: string): Stall {
  const o = obj(raw);
  return {
    on: bool(o.on, d.on),
    title: line(o.title, LIM.title, d.title),
    how: line(o.how, LIM.how, d.how),
    color: color(o.color, d.color),
    bg: ownFile(o.bg, "invite-media", userId),
  };
}

/**
 * Accepts anything (the database's JSON, a form's JSON) and returns settings that are safe to store and
 * show: known fields only, text cut to length, choices from their lists, colours as #rrggbb, numbers in
 * range, and pictures and sounds only from our own buckets (with userId, from that host's folder).
 */
export function cleanExp(raw: unknown, userId?: string): Exp {
  let r = raw;
  if (typeof r === "string") {
    try {
      r = JSON.parse(r);
    } catch {
      r = {};
    }
  }
  const o = obj(r);
  const d = DEFAULT_EXP;

  const b = obj(o.brand);
  const brand: Exp["brand"] = {
    name: line(b.name, LIM.short, d.brand.name),
    sub: line(b.sub, LIM.short, d.brand.sub),
    tagline: line(b.tagline, LIM.line, d.brand.tagline),
    welcome: line(b.welcome, LIM.line, d.brand.welcome),
    ask: line(b.ask, LIM.short, d.brand.ask),
    enter: line(b.enter, LIM.button, d.brand.enter),
    arrived: line(b.arrived, LIM.line, d.brand.arrived),
    hold: line(b.hold, LIM.short, d.brand.hold),
    year: line(b.year, 9, d.brand.year),
  };

  const l = obj(o.letter);
  const letter: Exp["letter"] = {
    greeting: line(l.greeting, LIM.short, d.letter.greeting),
    heading: line(l.heading, 80, d.letter.heading),
    body: block(l.body, LIM.body, d.letter.body),
    signoff: line(l.signoff, LIM.short, d.letter.signoff),
    font: pick(l.font, ["fell", "josefin", "limelight"] as const, d.letter.font),
    size: pick(l.size, ["s", "m", "l"] as const, d.letter.size),
    align: pick(l.align, ["left", "center"] as const, d.letter.align),
    paper: pick(l.paper, ["ivory", "parchment", "night"] as const, d.letter.paper),
    deco: pick(l.deco, ["stars", "bulbs", "none"] as const, d.letter.deco),
  };

  const k = obj(o.look);
  const preset = PALETTES.find((p) => p.id === k.palette);
  const base = preset?.c ?? d.look.colors;
  const c = obj(k.colors);
  const fx = obj(k.fx);
  const look: Exp["look"] = {
    palette: preset ? preset.id : k.palette === "custom" ? "custom" : d.look.palette,
    colors: {
      night: color(c.night, base.night), velvet: color(c.velvet, base.velvet), gold: color(c.gold, base.gold),
      ivory: color(c.ivory, base.ivory), bulb: color(c.bulb, base.bulb),
    },
    backdrop: ownFile(k.backdrop, "invite-media", userId),
    logo: ownFile(k.logo, "invite-media", userId),
    photos: Array.isArray(k.photos) ? k.photos.map((p) => ownFile(p, "invite-media", userId)).filter(Boolean).slice(0, LIM.photos) : [],
    scenery: pick(k.scenery, ["fair", "skyline", "none"] as const, d.look.scenery),
    buttons: pick(k.buttons, ["ticket", "round", "square"] as const, d.look.buttons),
    fx: { confetti: bool(fx.confetti, true), fireworks: bool(fx.fireworks, true), sparkle: bool(fx.sparkle, true) },
  };

  const g = obj(o.games);
  const go = obj(g.oracle);
  const fo = obj(go.fortunes);
  const fortunes = {} as Record<FortuneCat, string[]>;
  for (const cat of FORTUNE_CATS) {
    fortunes[cat] = Array.isArray(fo[cat])
      ? (fo[cat] as unknown[]).map((x) => line(x, LIM.fortune, "")).filter(Boolean).slice(0, LIM.fortunes)
      : [...d.games.oracle.fortunes[cat]];
  }
  // With every category emptied there would be nothing to draw: the defaults come back.
  if (FORTUNE_CATS.every((cat) => fortunes[cat].length === 0)) for (const cat of FORTUNE_CATS) fortunes[cat] = [...d.games.oracle.fortunes[cat]];

  const gb = obj(g.balloons);
  const shots = int(gb.shots, LIM.shots, d.games.balloons.shots);
  const gr = obj(g.rings);
  const rings = int(gr.rings, LIM.rings, d.games.rings.rings);
  const gm = obj(g.mood);
  const games: Exp["games"] = {
    heading: line(g.heading, LIM.line, d.games.heading),
    oracle: { ...stall(go, d.games.oracle, userId), fortunes },
    balloons: {
      ...stall(gb, d.games.balloons, userId),
      prizes: list(gb.prizes, LIM.item, LIM.list, d.games.balloons.prizes),
      shots,
      pops: Math.min(shots, int(gb.pops, LIM.pops, d.games.balloons.pops)),
    },
    rings: {
      ...stall(gr, d.games.rings, userId),
      prizes: list(gr.prizes, LIM.item, LIM.list, d.games.rings.prizes),
      rings,
      wins: Math.min(rings, int(gr.wins, LIM.wins, d.games.rings.wins)),
    },
    mood: {
      ...stall(gm, d.games.mood, userId),
      moods: list(gm.moods, LIM.item, LIM.fortunes, d.games.mood.moods),
      colours: list(gm.colours, LIM.item, LIM.fortunes, d.games.mood.colours),
      months: list(gm.months, LIM.item, LIM.fortunes, d.games.mood.months),
      snacks: list(gm.snacks, LIM.item, LIM.fortunes, d.games.mood.snacks),
      resolutions: list(gm.resolutions, LIM.item, LIM.fortunes, d.games.mood.resolutions),
    },
  };

  const a = obj(o.audio);
  const s = obj(a.sounds);
  const sounds = {} as Record<SoundId, string>;
  for (const id of SOUND_IDS) sounds[id] = ownFile(s[id], "invite-audio", userId);
  const audio: Exp["audio"] = { on: bool(a.on, d.audio.on), music: ownFile(a.music, "invite-audio", userId), sounds };

  const w = obj(o.wall);
  const wall: Exp["wall"] = {
    on: bool(w.on, d.wall.on),
    title: line(w.title, LIM.title, d.wall.title),
    sub: line(w.sub, LIM.short, d.wall.sub),
    photos: bool(w.photos, d.wall.photos),
    approve: pick(w.approve, ["photos", "all"] as const, d.wall.approve),
    who: pick(w.who, ["all", "guests"] as const, d.wall.who),
  };

  const v = obj(o.rsvp);
  const rsvp: Exp["rsvp"] = {
    ask: line(v.ask, LIM.line, d.rsvp.ask),
    yes: line(v.yes, LIM.button, d.rsvp.yes),
    no: line(v.no, LIM.button, d.rsvp.no),
    later: line(v.later, LIM.button, d.rsvp.later),
    noTitle: line(v.noTitle, LIM.short, d.rsvp.noTitle),
    noLine: line(v.noLine, LIM.how, d.rsvp.noLine),
    maxGuests: int(v.maxGuests, LIM.guests, d.rsvp.maxGuests),
  };

  const f = obj(o.finale);
  const finale: Exp["finale"] = {
    haul: line(f.haul, LIM.short, d.finale.haul),
    title: line(f.title, LIM.short, d.finale.title),
    line: line(f.line, LIM.line, d.finale.line),
    share: line(f.share, LIM.button, d.finale.share),
    whatsapp: line(f.whatsapp, LIM.button, d.finale.whatsapp),
    again: line(f.again, LIM.button, d.finale.again),
  };

  return { v: 1, brand, letter, look, games, audio, wall, rsvp, finale };
}

// ---------------------------------------------------------------- words with blanks

/** Puts the guest's name where the text says {name} (no other markup or patterns are read). */
export function fillName(text: string, name: string): string {
  return fill(text, { name });
}

/** Fills {key} blanks; unknown blanks stay as written. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** A guest's name as typed: one line, at most NAME_MAX characters. */
export function cleanName(v: unknown): string {
  return line(v, NAME_MAX, "");
}

/** The name to greet a guest by when they have not given one. */
export const NO_NAME = "Dost";

// ---------------------------------------------------------------- the invitation's details

/** The parts of a public invitation row the experience reads. */
export type ClubRow = { slug: string; n1: string; venue: string; date_text?: string; time_text?: string; details?: unknown };

/** Builds what a guest sees about the event from the invitation's row (everything checked again). */
export function guestFrom(inv: ClubRow): Guest {
  const d = cleanDetails(inv.details);
  const venue = inv.venue?.trim() ?? "";
  const date = isDate(d.date) ? d.date : "";
  const time = isTime(d.time) ? d.time : "";
  const words = [inv.date_text?.trim() || formatDate(date, "en"), inv.time_text?.trim() || formatTime(time, "en")].filter(Boolean);
  return {
    slug: inv.slug,
    title: inv.n1?.trim() ?? "",
    hosts: d.hosts,
    date, time,
    when: words.join(", "),
    venue,
    address: d.address,
    map: d.map || (venue || d.address ? mapsSearch([venue, d.address.replace(/\n/g, ", ")].filter(Boolean).join(", ")) : ""),
    dress: d.dress,
    contactName: d.contact_name,
    contactPhone: d.contact_phone,
    rsvpBy: isDate(d.rsvp_by) ? d.rsvp_by : "",
  };
}

/** When the party starts, as a moment in time (the host's date and time are Indian Standard Time). */
export function startsAt(g: Pick<Guest, "date" | "time">): Date | null {
  if (!g.date) return null;
  const t = new Date(`${g.date}T${g.time || "20:00"}:00+05:30`);
  return Number.isNaN(t.getTime()) ? null : t;
}

// ---------------------------------------------------------------- the host's dashboard

/**
 * The dashboard's General section: the invitation's own columns and details, as the host edits them
 * (they stay in those columns, so the studio's lists, the admin pages and the exports keep working).
 */
export type General = {
  /** The host's own name for the party in the studio (kept in invites.n2); guests never get it. */
  project: string;
  /** The party's title (invites.n1). */
  title: string;
  hosts: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  map: string;
  dress: string;
  contactName: string;
  contactPhone: string;
  rsvpBy: string;
};

/** Lengths the columns take (the details' own are in lib/details.ts). */
export const GENERAL_MAX = { project: 80, title: 80, venue: 160 } as const;

/** The General section from an invitation's row. */
export function generalFrom(inv: { n1: string; n2: string; venue: string; details?: unknown }): General {
  const d = cleanDetails(inv.details);
  return {
    project: inv.n2 ?? "", title: inv.n1 ?? "", hosts: d.hosts, date: d.date, time: d.time, venue: inv.venue ?? "",
    address: d.address, map: d.map, dress: d.dress, contactName: d.contact_name, contactPhone: d.contact_phone, rsvpBy: d.rsvp_by,
  };
}

/** The General section's details, named as the details column names them (for detailProblems and cleanDetails). */
export function detailsOf(g: General): Record<string, string> {
  return {
    hosts: g.hosts, date: g.date, time: g.time, address: g.address, map: g.map, dress: g.dress,
    rsvp_by: g.rsvpBy, contact_name: g.contactName, contact_phone: g.contactPhone,
  };
}

/** What a guest would see of the General section (the dashboard's preview, before it is saved). */
export function guestOf(slug: string, g: General): Guest {
  return guestFrom({ slug, n1: g.title, venue: g.venue, details: detailsOf(g) });
}

/**
 * The host's own pictures the settings use (backdrop, logo, photos, the stalls' backgrounds), as paths in
 * the invite-media bucket ("<user id>/<file>"): the studio's housekeeping keeps these files.
 */
export function expPaths(raw: unknown): string[] {
  const o = obj(raw);
  const look = obj(o.look);
  const games = obj(o.games);
  const urls = [look.backdrop, look.logo, ...(Array.isArray(look.photos) ? look.photos : []), ...STALL_IDS.map((id) => obj(games[id]).bg)];
  return pathsIn("invite-media", urls);
}

/** The host's own music and moment sounds the settings use, as paths in the invite-audio bucket. */
export function expAudioPaths(raw: unknown): string[] {
  const a = obj(obj(raw).audio);
  const s = obj(a.sounds);
  return pathsIn(AUDIO_BUCKET, [a.music, ...SOUND_IDS.map((id) => s[id])]);
}

/** Those of `urls` that are files in one of our buckets, as "<user id>/<file>" paths, once each. */
function pathsIn(bucket: "invite-media" | "invite-audio", urls: unknown[]): string[] {
  const prefix = bucketPrefix(bucket);
  const out = new Set<string>();
  for (const u of urls) {
    if (typeof u === "string" && /^https?:\/\//.test(prefix) && u.startsWith(prefix)) {
      const p = u.slice(prefix.length);
      if (/^[0-9a-f-]{36}\/[\w-]+\.\w{2,5}$/i.test(p)) out.add(p);
    }
  }
  return Array.from(out);
}

const GENERAL_KEYS = ["project", "title", "hosts", "date", "time", "venue", "address", "map", "dress", "contactName", "contactPhone", "rsvpBy"] as const;

/**
 * A General section as the dashboard sends it to its preview: every field text, none longer than the
 * columns take (guestFrom cleans the details further, so only real maps links become links).
 */
export function asGeneral(raw: unknown): General {
  const o = obj(raw);
  const max = (k: (typeof GENERAL_KEYS)[number]) => (k === "project" || k === "title" || k === "venue" ? GENERAL_MAX[k] : 2000);
  const out = {} as General;
  for (const k of GENERAL_KEYS) {
    const v = o[k];
    out[k] = typeof v === "string" ? Array.from(v).slice(0, max(k)).join("") : "";
  }
  return out;
}
