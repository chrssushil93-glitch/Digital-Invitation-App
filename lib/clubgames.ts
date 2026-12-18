import { FORTUNE_CATS, FORTUNE_LABEL, LIM, STALL_IDS, defaultExp, line, type Exp, type Fortune, type FortuneCat, type Results, type StallId, type Ticket } from "./club";

/**
 * The Midnight Club's games as plain arithmetic: random draws, the clock, the balloons and the shooting
 * star, the hoops and the turning tray, the oracle's cards and the mood machine. The stalls
 * (components/club/stalls) draw and animate; everything that decides a result is here, so it can be
 * checked on its own and replayed from a seed.
 *
 * Positions are in "field" units: the play area is 1 wide and FIELD_H tall, y pointing down, whatever
 * its size on screen. The ring toss also uses the tray's own plane: its middle is 0,0, its rim is 1
 * away, and y points away from the guest.
 */

export type Pt = { x: number; y: number };
export type Rng = () => number;

/** A repeatable random source (mulberry32): the same seed, the same game. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickOne<T>(xs: readonly T[], r: Rng): T {
  return xs[Math.min(xs.length - 1, Math.floor(r() * xs.length))];
}

function shuffle<T>(xs: readonly T[], r: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** n prizes from a host's list: each once while the list lasts, then round again, each round shuffled. */
function deal(prizes: readonly string[], n: number, r: Rng): string[] {
  const list = prizes.length ? prizes : defaultExp().games.balloons.prizes;
  const out: string[] = [];
  while (out.length < n) out.push(...shuffle(list, r));
  return out.slice(0, n);
}

// ---------------------------------------------------------------- the clock and the stalls

/**
 * The clock tower: 11:00 PM before any stall, 15 minutes more for each finished one, and twelve once
 * every stall that is on has been played (so with a stall off it strikes twelve after three).
 */
export function clockAt(done: number, total: number): { h: number; m: number; label: string; midnight: boolean } {
  if (total <= 0 || done >= total) return { h: 0, m: 0, label: "12:00 AM", midnight: true };
  const m = Math.min(45, 15 * Math.max(0, Math.floor(done)));
  return { h: 23, m, label: `11:${String(m).padStart(2, "0")} PM`, midnight: false };
}

/** The stalls the host has left on, in the order of the midway. */
export function stallsOn(exp: Exp): StallId[] {
  return STALL_IDS.filter((s) => exp.games[s].on);
}

/** How many of the stalls that are on this guest has finished. */
export function doneCount(exp: Exp, done: readonly StallId[]): number {
  return stallsOn(exp).filter((s) => done.includes(s)).length;
}

/** The next stall to play after `from` (or the first, from the midway), skipping finished ones; null when none is left. */
export function nextStall(on: readonly StallId[], done: readonly StallId[], from?: StallId): StallId | null {
  const i = from ? on.indexOf(from) : -1;
  for (let k = 1; k <= on.length; k++) {
    const s = on[(i + k + on.length) % on.length];
    if (s !== from && !done.includes(s)) return s;
  }
  return null;
}

// ---------------------------------------------------------------- the oracle

/** The categories with at least one fortune: one card each in the oracle's deck. */
export function fortuneCats(exp: Exp): FortuneCat[] {
  return FORTUNE_CATS.filter((c) => exp.games.oracle.fortunes[c].length > 0);
}

/**
 * The oracle draws a card (a category, each as likely as the next) and reads one of its fortunes.
 * Given the card on the table (avoid), it draws a different one whenever there is another to draw.
 */
export function drawFortune(exp: Exp, r: Rng, avoid?: Fortune): Fortune {
  const f = exp.games.oracle.fortunes;
  const cats = fortuneCats(exp);
  if (!cats.length) return drawFortune(defaultExp(), r, avoid);
  const others = (cat: FortuneCat) => f[cat].filter((t) => !(avoid && avoid.cat === cat && avoid.text === t));
  const open = cats.filter((c) => others(c).length > 0);
  const cat = pickOne(open.length ? open : cats, r);
  const texts = others(cat);
  return { cat, text: pickOne(texts.length ? texts : f[cat], r) };
}

// ---------------------------------------------------------------- pop your bad luck

export const BALLOONS = 12;
/** The play area is 1 wide and this tall. */
export const FIELD_H = 1.25;
/** Balloons above this line are in the sky and can be hit; below it is the ground with the slingshot. */
export const SKY_LINE = 1.0;
export const BALLOON_R = 0.062;
/** A balloon counts as hit a little beyond its painted edge (fingers are wider than stars). */
const HIT_R = BALLOON_R * 1.1;
/** Where every shooting star leaves from. */
export const SLING: Pt = { x: 0.5, y: 1.1 };
/** The lowest a star may fly: 8 degrees above the horizon. */
export const SHOT_MIN = (8 * Math.PI) / 180;
/** A pull shorter than this is a tap, not a shot. */
export const PULL_MIN = 0.035;
/** Field widths a second. */
export const STAR_SPEED = 2.6;
const WRAP_TOP = -0.12;
const WRAP_BOTTOM = SKY_LINE + 0.12;

export type Balloon = Pt & { id: number; vy: number; sway: number; phase: number; tint: number; prize: string; popped?: boolean };

/**
 * Twelve balloons spread over the sky in four loose columns, each carrying a prize: the host's prizes
 * once each while they last, then repeated (a short list still fills the sky; a long one gives twelve).
 */
export function layBalloons(prizes: readonly string[], r: Rng): Balloon[] {
  return deal(prizes, BALLOONS, r).map((prize, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    return {
      id: i,
      x: 0.14 + col * 0.24 + (r() - 0.5) * 0.06,
      y: 0.12 + row * 0.3 + (col % 2) * 0.12 + (r() - 0.5) * 0.06,
      vy: -(0.035 + r() * 0.03),
      sway: 0.012 + r() * 0.012,
      phase: r() * Math.PI * 2,
      tint: Math.floor(r() * 6),
      prize,
    };
  });
}

/** Where a balloon is after t seconds: rising, swaying, and back in at the bottom once it leaves the top. */
export function balloonAt(b: Balloon, t: number): Pt {
  const span = WRAP_BOTTOM - WRAP_TOP;
  const y = ((((b.y + b.vy * t - WRAP_TOP) % span) + span) % span) + WRAP_TOP;
  return { x: b.x + b.sway * Math.sin(b.phase + t * 0.9), y };
}

export type Target = Pt & { id: number; popped?: boolean };

/**
 * The first balloon a star meets flying from `from` along `dir` (straight: shooting stars do not fall),
 * among those in the sky and not yet popped; null when it meets none.
 */
export function hitBalloon<T extends Target>(list: readonly T[], from: Pt, dir: Pt, radius = HIT_R): T | null {
  const len = Math.hypot(dir.x, dir.y);
  if (!len) return null;
  const dx = dir.x / len;
  const dy = dir.y / len;
  let best: T | null = null;
  let bestT = Infinity;
  for (const b of list) {
    if (b.popped || b.y >= SKY_LINE || b.y < -radius) continue;
    const fx = from.x - b.x;
    const fy = from.y - b.y;
    const p = fx * dx + fy * dy;
    const disc = p * p - (fx * fx + fy * fy - radius * radius);
    if (disc < 0) continue;
    const t = -p - Math.sqrt(disc);
    if (t > 0 && t < bestT) {
      bestT = t;
      best = b;
    }
  }
  return best;
}

/** An aim as an angle: 0 to the right, π/2 straight up, π to the left. */
export const angleOf = (d: Pt) => Math.atan2(-d.y, d.x);
export const dirOf = (a: number): Pt => ({ x: Math.cos(a), y: -Math.sin(a) });

/** Keeps an aim above the horizon; one pointing down goes to the nearer end of the arc. */
export function clampAim(a: number): number {
  if (a < SHOT_MIN) return a < -Math.PI / 2 ? Math.PI - SHOT_MIN : SHOT_MIN;
  return Math.min(a, Math.PI - SHOT_MIN);
}

/** A slingshot fires the opposite way to the pull; null for a pull too short to be one. */
export function aimFromPull(pull: Pt): Pt | null {
  if (Math.hypot(pull.x, pull.y) < PULL_MIN) return null;
  return dirOf(clampAim(angleOf({ x: -pull.x, y: -pull.y })));
}

// ---------------------------------------------------------------- ring in your luck

export const BOTTLES = 9;
/** The outer eight bottles stand this far from the middle of the tray. */
export const TRAY_RING = 0.62;
/** A hoop that lands this close to a bottle's neck drops over it. */
export const RING_CATCH = 0.12;
/** Closer than this, but not close enough, it clinks off the glass. */
export const RING_NEAR = 0.22;
/** How fast the tray turns, in radians a second. */
export const TRAY_SPIN = 0.22;
/** A flick of strength 1 carries a hoop this far (tray radii): from the guest's hand to the middle of the tray. */
export const REACH = 1.8;
/** Seconds a hoop is in the air. */
export const RING_FLIGHT = 0.7;
/** How far from its aim a hoop tossed by button may land. */
export const RING_WOBBLE = 0.2;
/** Where the tray sits in the field and how it is seen: from the front, a little above. */
export const TRAY = { cx: 0.5, cy: 0.52, rx: 0.42, squash: 0.36 } as const;
/** Where the hoop is held before a toss, and the swipe that means strength 1. */
export const HOOP_HOME: Pt = { x: 0.5, y: 1.08 };
export const FLICK_REF = 0.45;

export type Bottle = Pt & { id: number; prize: string; won?: boolean };

/** Nine bottles on the tray, one in the middle and eight around it, each with a prize (repeated if the list is short). */
export function layBottles(prizes: readonly string[], r: Rng): Bottle[] {
  return deal(prizes, BOTTLES, r).map((prize, i) => {
    if (i === 0) return { id: 0, x: 0, y: 0, prize };
    const a = ((i - 1) / (BOTTLES - 1)) * Math.PI * 2;
    return { id: i, x: TRAY_RING * Math.cos(a), y: TRAY_RING * Math.sin(a), prize };
  });
}

/** Where a bottle stands once the tray has turned by `spin`. */
export function bottleAt(b: Pt, spin: number): Pt {
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return { x: b.x * c - b.y * s, y: b.x * s + b.y * c };
}

/**
 * Where a flicked hoop comes down on the tray's plane. The flick is the swipe in units of FLICK_REF,
 * y negative for upward (away from the guest): strength 1 straight up lands in the middle.
 */
export function ringLanding(flick: Pt): Pt {
  return { x: flick.x * REACH, y: -REACH - flick.y * REACH };
}

/** The flick that lands a hoop at `land` (ringLanding backwards). */
export function flickFor(land: Pt): Pt {
  return { x: land.x / REACH, y: -(land.y + REACH) / REACH };
}

export const onTray = (p: Pt) => Math.hypot(p.x, p.y) <= 1;

/** The bottle a hoop landing at `land` drops over (the tray turned by `spin`), or null. Ringed bottles are full. */
export function ringer<T extends Bottle>(bottles: readonly T[], land: Pt, spin: number): T | null {
  let best: T | null = null;
  let bestD = RING_CATCH;
  for (const b of bottles) {
    if (b.won) continue;
    const p = bottleAt(b, spin);
    const d = Math.hypot(p.x - land.x, p.y - land.y);
    if (d <= bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Whether a hoop that rang nothing came down close enough to a bottle to clink off it. */
export function nearMiss(bottles: readonly Bottle[], land: Pt, spin: number): boolean {
  return bottles.some((b) => {
    const p = bottleAt(b, spin);
    return Math.hypot(p.x - land.x, p.y - land.y) <= RING_NEAR;
  });
}

/** The tray's plane as drawn in the field, and back. */
export function trayToField(p: Pt): Pt {
  return { x: TRAY.cx + p.x * TRAY.rx, y: TRAY.cy - p.y * TRAY.rx * TRAY.squash };
}
export function fieldToTray(p: Pt): Pt {
  return { x: (p.x - TRAY.cx) / TRAY.rx, y: (TRAY.cy - p.y) / (TRAY.rx * TRAY.squash) };
}

/** A point somewhere within `radius` of p, any direction equally likely. */
export function wobble(p: Pt, r: Rng, radius: number): Pt {
  const a = r() * Math.PI * 2;
  const d = Math.sqrt(r()) * radius;
  return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
}

// ---------------------------------------------------------------- the mood machine

/** The machine's six dials, in order, with the words printed beside each on the ticket. */
export const DIALS: readonly { key: Exclude<keyof Ticket, "no">; label: string }[] = [
  { key: "mood", label: "Mood" },
  { key: "colour", label: "Lucky colour" },
  { key: "number", label: "Lucky number" },
  { key: "month", label: "Your month" },
  { key: "snack", label: "Snack of the year" },
  { key: "resolution", label: "Resolution" },
];

/** One of each list, a lucky number from 1 to 99 and a ticket number. */
export function drawMood(exp: Exp, r: Rng): Ticket {
  const m = exp.games.mood;
  const one = (xs: readonly string[]) => pickOne(xs.length ? xs : [""], r);
  return {
    mood: one(m.moods),
    colour: one(m.colours),
    number: 1 + Math.floor(r() * 99),
    month: one(m.months),
    snack: one(m.snacks),
    resolution: one(m.resolutions),
    no: String(1 + Math.floor(r() * 9999)).padStart(4, "0"),
  };
}

const SWATCH: Record<string, string> = {
  "midnight blue": "#1d2a6b", marigold: "#f2a516", emerald: "#1f9e6b", "ruby red": "#b3132f", "champagne gold": "#d8b46a",
  lavender: "#a68bd6", "peacock teal": "#0f7f86", saffron: "#f08a1c", "rose pink": "#e8708f", ivory: "#f6eedb",
  red: "#c8202f", blue: "#2456c8", green: "#2f9a4a", yellow: "#f3cf2a", orange: "#ee7b1f", purple: "#7a3fb0", pink: "#ec7aa6",
  black: "#141414", white: "#fafafa", gold: "#cfa443", silver: "#b9bec6", maroon: "#7a1426", navy: "#1b2a5c", teal: "#14857f",
  turquoise: "#2bc1b4", peach: "#f7b58e", mint: "#9fe0c0", coral: "#f2735a", magenta: "#c2287e", indigo: "#3c2d8f",
  violet: "#8a4fd0", brown: "#7b4b2a", grey: "#8a8f98", gray: "#8a8f98", beige: "#e5d6b8", cream: "#f6ecd2", lilac: "#c6a2dc",
  mustard: "#d1a02a", wine: "#6d1830", olive: "#7a7f2a", "sky blue": "#7cc4ee",
};

/** A colour to show beside a colour's name, for names we know; null for the rest (shown as words only). */
export function swatch(name: string): string | null {
  return SWATCH[name.trim().toLowerCase()] ?? null;
}

// ---------------------------------------------------------------- what a guest keeps and shares

/** Longest wish kept with a guest's results. */
export const WISH_MAX = 200;

/**
 * Results as a browser sent them, cut down to what a stall could have produced: known stalls only,
 * text cut to the settings' lengths, a ticket only when all of it is there. An empty prize list stays
 * (it means "played, nothing won").
 */
export function cleanResults(v: unknown): Results {
  const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const out: Results = {};
  const f = o.oracle && typeof o.oracle === "object" ? (o.oracle as Record<string, unknown>) : null;
  if (f && typeof f.cat === "string" && (FORTUNE_CATS as readonly string[]).includes(f.cat)) {
    const text = line(f.text, LIM.fortune, "");
    if (text) out.oracle = { cat: f.cat as FortuneCat, text };
  }
  const prizes = (x: unknown, n: number) => (Array.isArray(x) ? x.map((p) => line(p, LIM.item, "")).filter(Boolean).slice(0, n) : null);
  const b = prizes(o.balloons, BALLOONS);
  if (b) out.balloons = b;
  const g = prizes(o.rings, BOTTLES);
  if (g) out.rings = g;
  const m = o.mood && typeof o.mood === "object" ? (o.mood as Record<string, unknown>) : null;
  if (m) {
    const t: Ticket = {
      mood: line(m.mood, LIM.item, ""), colour: line(m.colour, LIM.item, ""), number: typeof m.number === "number" ? m.number : NaN,
      month: line(m.month, LIM.item, ""), snack: line(m.snack, LIM.item, ""), resolution: line(m.resolution, LIM.item, ""),
      no: typeof m.no === "string" ? m.no : "",
    };
    const full = t.mood && t.colour && t.month && t.snack && t.resolution;
    if (full && Number.isInteger(t.number) && t.number >= 1 && t.number <= 99 && /^\d{4}$/.test(t.no)) out.mood = t;
  }
  const w = line(o.wish, WISH_MAX, "");
  if (w) out.wish = w;
  return out;
}

/** A stall's result in a sentence, for sharing; "" when the stall has not been played. */
export function resultLine(stall: StallId, r: Results, exp: Exp): string {
  const title = exp.games[stall].title;
  switch (stall) {
    case "oracle":
      return r.oracle ? `${title} drew my card: ${FORTUNE_LABEL[r.oracle.cat]}. “${r.oracle.text}”` : "";
    case "balloons":
      if (!r.balloons) return "";
      return r.balloons.length
        ? `${title}: I popped ${r.balloons.length} ${r.balloons.length === 1 ? "bit" : "bits"} of bad luck and won ${r.balloons.join("; ")}.`
        : `${title}: my bad luck got away this time.`;
    case "rings":
      if (!r.rings) return "";
      return r.rings.length
        ? `${title}: ${r.rings.length} ${r.rings.length === 1 ? "ringer" : "ringers"}! I won ${r.rings.join("; ")}.`
        : `${title}: no ringers this time.`;
    case "mood": {
      const t = r.mood;
      if (!t) return "";
      return `${title} printed my ticket No. ${t.no}: ${t.mood}. Lucky colour ${t.colour}, lucky number ${t.number}, my month ${t.month}, snack of the year ${t.snack}. Resolution: ${t.resolution}.`;
    }
  }
}
