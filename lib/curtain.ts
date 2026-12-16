/**
 * Stage velvet drawn in code: hanging panels, curtains held back with a cord, swagged valances with
 * fringe and tassels. The palace template's artwork (lib/ornaments.ts) and the curtain that opens a
 * card for its guests (components/CurtainReveal.tsx) both use it, so they are the same cloth.
 *
 * The cloth is one colour shaped by soft shadow in its creases and sheen along its ridges: blurred
 * strokes that follow each fold, clipped to the cloth's outline. That reads as velvet at any size, and
 * the folds can curve (a curtain gathered into a tie-back, a swag sagging between two pins).
 */

const f = (n: number) => Math.round(n * 10) / 10;

/** Repeatable pseudo-random numbers, so the folds fall the same way on every render. */
export function rng(seed: number) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Velvet colours: shadow in the folds, the cloth itself, light on its ridges, and the sheen where they turn to the light. */
export type Velvet = { dark: string; mid: string; light: string; sheen: string };
export const CRIMSON: Velvet = { dark: "#2a0207", mid: "#7c0b1b", light: "#c0253a", sheen: "#f07d8b" };
/** The same red further back in the room, in less light. */
export const CRIMSON_DEEP: Velvet = { dark: "#1c0104", mid: "#560712", light: "#8f1526", sheen: "#c84a5a" };

/** Gold for braid, fringe, cords and tassels: light, body and shadow. */
export type Gold = { light: string; mid: string; dark: string };
export const BRAID: Gold = { light: "#f8de8e", mid: "#cf9c3c", dark: "#7f5614" };

/** A line along the cloth (a crease or a ridge), how wide its shadow or light is, and how strong (0–1). */
type Stroke = { d: string; w: number; o?: number };

/**
 * A piece of cloth: its outline filled with the colour, shadow along the creases and light along the
 * ridges, all kept inside the outline. blur is the softness of the shadows in artboard units.
 */
function cloth(uid: string, outline: string, v: Velvet, creases: Stroke[], ridges: Stroke[], blur: number, extra = ""): string {
  const strokes = (list: Stroke[], k = 1) =>
    list.map((s) => `<path d="${s.d}" stroke-width="${f(s.w * k)}"${s.o !== undefined && s.o < 1 ? ` stroke-opacity="${f(s.o * 100) / 100}"` : ""}/>`).join("");
  return (
    `<defs><clipPath id="${uid}c"><path d="${outline}"/></clipPath>` +
    `<filter id="${uid}s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(blur)}"/></filter>` +
    `<filter id="${uid}h" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(blur * 0.55)}"/></filter></defs>` +
    `<path d="${outline}" fill="${v.mid}"/>` +
    `<g clip-path="url(#${uid}c)" fill="none" stroke-linecap="round">` +
    `<g filter="url(#${uid}s)" stroke="${v.dark}" opacity=".92">${strokes(creases)}</g>` +
    `<g filter="url(#${uid}h)" stroke="${v.light}" opacity=".78">${strokes(ridges)}</g>` +
    `<g filter="url(#${uid}h)" stroke="${v.sheen}" opacity=".4">${strokes(ridges, 0.3)}</g>` +
    extra +
    `</g>`
  );
}

/** A vertical gradient laid over a piece of cloth: darker under what hangs above it and towards the floor. */
function shade(uid: string, outline: string, top: number, bottom: number): string {
  return (
    `<defs><linearGradient id="${uid}v" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#000" stop-opacity="${top}"/><stop offset=".22" stop-color="#000" stop-opacity="0"/>` +
    `<stop offset=".7" stop-color="#000" stop-opacity="${f(bottom * 0.35 * 100) / 100}"/><stop offset="1" stop-color="#000" stop-opacity="${bottom}"/>` +
    `</linearGradient></defs><path d="${outline}" fill="url(#${uid}v)"/>`
  );
}

/** Splits a width into n folds of uneven size (between 0.7 and 1.3 of the average). */
function foldEdges(w: number, n: number, r: () => number): number[] {
  const sizes = Array.from({ length: n }, () => 0.7 + r() * 0.6);
  const total = sizes.reduce((a, b) => a + b, 0);
  const xs = [0];
  for (const s of sizes) xs.push(xs[xs.length - 1] + (s / total) * w);
  return xs;
}

export type PanelOpts = {
  w: number;
  h: number;
  uid: string;
  v?: Velvet;
  /** folds across the panel */
  n?: number;
  seed?: number;
  /** how far the hem rises between folds */
  hem?: number;
  /** 0–1: how much the folds bunch together at the heading */
  gather?: number;
  /** darkness under the heading and at the hem, 0–1 */
  top?: number;
  bottom?: number;
};

/** A curtain hanging straight down in vertical folds, with a softly scalloped hem. */
export function panel(o: PanelOpts): string {
  const { w, h, uid } = o;
  const v = o.v ?? CRIMSON;
  const n = o.n ?? 8;
  const r = rng(o.seed ?? 3);
  const hem = o.hem ?? 18;
  const gather = o.gather ?? 0.25;
  const xs = foldEdges(w, n, r);
  const fw = w / n;
  // a line down the cloth: bunched towards x at the heading, drifting a little on the way down
  const line = (x: number) => {
    const top = x + (Math.round(x / fw) * fw - x) * gather;
    const drift = (r() - 0.5) * fw * 0.22;
    return `M${f(top)} -20C${f(top + drift)} ${f(h * 0.3)} ${f(x - drift)} ${f(h * 0.68)} ${f(x + drift * 0.5)} ${f(h + 20)}`;
  };
  const creases: Stroke[] = [];
  const ridges: Stroke[] = [];
  for (let i = 0; i <= n; i++) creases.push({ d: line(xs[i]), w: fw * (0.42 + r() * 0.22) });
  for (let i = 0; i < n; i++) {
    const mid = xs[i] + (xs[i + 1] - xs[i]) * (0.4 + r() * 0.12); // the light comes a little from the left
    ridges.push({ d: line(mid), w: (xs[i + 1] - xs[i]) * (0.28 + r() * 0.12), o: 0.55 + r() * 0.45 });
  }
  // the hem: each fold's foot is lowest at its ridge and rises towards its creases
  let hemPath = `M${w} ${f(h - hem)}`;
  for (let i = n; i > 0; i--) {
    const mid = (xs[i] + xs[i - 1]) / 2;
    hemPath += `Q${f(mid)} ${f(h + hem * 0.35)} ${f(xs[i - 1])} ${f(h - hem * (0.6 + r() * 0.4))}`;
  }
  const outline = `M0 0H${w}V${f(h - hem)}${hemPath.slice(hemPath.indexOf("Q"))}Z`;
  return cloth(uid, outline, v, creases, ridges, fw * 0.16, shade(uid, outline, o.top ?? 0.3, o.bottom ?? 0.5));
}

export type DrapeOpts = {
  w: number;
  h: number;
  uid: string;
  v?: Velvet;
  n?: number;
  seed?: number;
  /** where the cord gathers the curtain: the bundle's inner edge (share of w) and its height (share of h) */
  tieX?: number;
  tieY?: number;
  /** how far the foot spreads beyond the bundle (share of its width) */
  flare?: number;
  /** how far the inner edge falls straight before it sweeps to the cord (share of the way down to it) */
  hang?: number;
  gold?: Gold;
  /** 0 leaves out the cord and tassel */
  cord?: number;
};

/**
 * A curtain held back to the left by a cord: hanging from the whole top edge, swept to the side and
 * gathered at the cord, then falling to the floor. Flip it for the right-hand side.
 */
export function drape(o: DrapeOpts): string {
  const { w, h, uid } = o;
  const v = o.v ?? CRIMSON;
  const n = o.n ?? 9;
  const r = rng(o.seed ?? 5);
  const tx = w * (o.tieX ?? 0.28);
  const ty = h * (o.tieY ?? 0.58);
  const bx = tx * (1 + (o.flare ?? 0.5));
  const hang = o.hang ?? 0.42;
  // fold line k (0 = the wall side, 1 = the inner edge): from the top, swept into the cord, down to the floor
  const upper = (k: number, j = 0) => {
    const x0 = w * k + j;
    const xg = tx * k;
    return `M${f(x0)} -10C${f(x0)} ${f(ty * hang)} ${f(xg + (x0 - xg) * 0.14)} ${f(ty * 0.86)} ${f(xg)} ${f(ty)}`;
  };
  const lower = (k: number, j = 0) => {
    const xg = tx * k;
    const xb = bx * k + j;
    return `C${f(xg + (xb - xg) * 0.15)} ${f(ty + (h - ty) * 0.32)} ${f(xb)} ${f(h - (h - ty) * 0.42)} ${f(xb)} ${f(h + 10)}`;
  };
  const line = (k: number, j = 0) => upper(k, j) + lower(k, j);
  const edges = [0];
  for (let i = 1; i < n; i++) edges.push(i / n + (r() - 0.5) * (0.5 / n));
  edges.push(1);
  const creases: Stroke[] = [];
  const ridges: Stroke[] = [];
  const fw = w / n;
  for (let i = 1; i < n; i++) creases.push({ d: line(edges[i], (r() - 0.5) * 6), w: fw * (0.36 + r() * 0.2) });
  creases.push({ d: line(1, -fw * 0.1), w: fw * 0.3 });
  for (let i = 0; i < n; i++) {
    const k = edges[i] + (edges[i + 1] - edges[i]) * (0.42 + r() * 0.1);
    ridges.push({ d: line(k), w: fw * (edges[i + 1] - edges[i]) * n * (0.22 + r() * 0.08) });
  }
  // the outline: the top, the inner edge down to the floor, a softly waved hem back to the wall
  let foot = "";
  const steps = 5;
  for (let i = steps; i > 0; i--) {
    const x0 = (bx * i) / steps;
    const x1 = (bx * (i - 1)) / steps;
    foot += `Q${f((x0 + x1) / 2)} ${f(h + 8)} ${f(x1)} ${f(h - 6 - r() * 6)}`;
  }
  const outline = `M0 0H${w}${upper(1).replace(/^M[^C]+/, "")}${lower(1)}L${f(bx)} ${h}${foot}Z`;
  // a soft shadow the curtain throws on what is behind it, along its inner edge
  const cast = `<path d="${upper(1, 10)}${lower(1, 14)}" fill="none" stroke="#000" stroke-width="${f(fw * 0.9)}" opacity=".45" filter="url(#${uid}s)"/>`;
  const g = o.gold ?? BRAID;
  const cord = o.cord === 0 ? "" : tieback(uid, tx, ty, fw, g);
  return cast + cloth(uid, outline, v, creases, ridges, fw * 0.17, shade(uid, outline, 0.25, 0.45)) + cord;
}

/** The cord holding a curtain back, with a tassel hanging from its end. */
function tieback(uid: string, tx: number, ty: number, fw: number, g: Gold): string {
  const cw = Math.max(9, fw * 0.32);
  const band = `M${f(-12)} ${f(ty - cw * 0.9)}Q${f(tx * 0.55)} ${f(ty + cw * 0.5)} ${f(tx + cw * 0.5)} ${f(ty - cw * 0.1)}`;
  return (
    `<defs><linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g.light}"/><stop offset=".55" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></linearGradient></defs>` +
    `<path d="${band}" fill="none" stroke="${g.dark}" stroke-width="${f(cw + 4)}" stroke-linecap="round" opacity=".6"/>` +
    `<path d="${band}" fill="none" stroke="url(#${uid}g)" stroke-width="${f(cw)}" stroke-linecap="round"/>` +
    `<path d="${band}" fill="none" stroke="${g.dark}" stroke-width="${f(cw)}" stroke-dasharray="2 ${f(cw * 0.45)}" opacity=".55"/>` +
    tassel(tx + cw * 0.4, ty, fw * 1.9, g, `${uid}t`)
  );
}

/** A tassel hanging from (x, y), len long: a knot, a waisted head, and a skirt of threads. */
export function tassel(x: number, y: number, len: number, g: Gold, uid: string): string {
  const hw = len * 0.2;
  const headY = y + len * 0.14;
  const skirtTop = y + len * 0.36;
  let threads = "";
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    const xt = x - hw * 0.55 + hw * 1.1 * k;
    const xb = x - hw * 1.05 + hw * 2.1 * k;
    threads += `<path d="M${f(xt)} ${f(skirtTop)}Q${f(xt + (xb - xt) * 0.3)} ${f(y + len * 0.7)} ${f(xb)} ${f(y + len * (0.97 + (i % 3) * 0.015))}" stroke="${i % 2 ? g.mid : g.light}" stroke-width="${f(Math.max(1.2, len * 0.022))}" fill="none"/>`;
  }
  return (
    `<defs><radialGradient id="${uid}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${g.light}"/><stop offset=".6" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></radialGradient></defs>` +
    `<path d="M${f(x)} ${f(y - len * 0.06)}V${f(y + len * 0.06)}" stroke="${g.mid}" stroke-width="${f(len * 0.04)}"/>` +
    `<circle cx="${f(x)}" cy="${f(y + len * 0.06)}" r="${f(hw * 0.42)}" fill="url(#${uid})"/>` +
    `<path d="M${f(x - hw * 0.5)} ${f(headY)}Q${f(x)} ${f(headY - hw * 0.45)} ${f(x + hw * 0.5)} ${f(headY)}L${f(x + hw * 0.62)} ${f(skirtTop)}H${f(x - hw * 0.62)}Z" fill="url(#${uid})"/>` +
    `<path d="M${f(x - hw * 0.66)} ${f(skirtTop)}H${f(x + hw * 0.66)}" stroke="${g.dark}" stroke-width="${f(len * 0.03)}"/>` +
    threads
  );
}

/** A point on a quadratic curve. */
const quad = (p0: number[], c: number[], p1: number[], t: number) => [
  (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
  (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
];

/** Gold fringe hanging from a quadratic curve: a braid along it and threads below. */
function fringe(p0: number[], c: number[], p1: number[], len: number, g: Gold, step = 4.2): string {
  const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const count = Math.max(8, Math.round(span / step));
  let threads = "";
  for (let i = 0; i <= count; i++) {
    const [x, y] = quad(p0, c, p1, i / count);
    const l = len * (0.86 + ((i * 7) % 5) * 0.035);
    threads += `M${f(x)} ${f(y)}v${f(l)}`;
  }
  const curve = `M${f(p0[0])} ${f(p0[1])}Q${f(c[0])} ${f(c[1])} ${f(p1[0])} ${f(p1[1])}`;
  const bw = Math.max(3, len * 0.2);
  return (
    `<path d="${threads}" stroke="${g.mid}" stroke-width="${f(Math.max(1.3, step * 0.42))}" fill="none"/>` +
    `<path d="${threads}" stroke="${g.light}" stroke-width="${f(Math.max(0.6, step * 0.16))}" fill="none" opacity=".8" transform="translate(${f(step * 0.12)} 0)"/>` +
    `<path d="${curve}" stroke="${g.dark}" stroke-width="${f(bw + 2)}" fill="none" opacity=".7"/>` +
    `<path d="${curve}" stroke="${g.mid}" stroke-width="${f(bw)}" fill="none"/>` +
    `<path d="${curve}" stroke="${g.light}" stroke-width="${f(bw * 0.35)}" fill="none" stroke-dasharray="${f(bw * 0.9)} ${f(bw * 0.6)}"/>`
  );
}

export type SwagOpts = {
  w: number;
  h: number;
  uid: string;
  v?: Velvet;
  /** swags across the box */
  n?: number;
  seed?: number;
  /** how low each swag sags (share of h), and how many rolls of cloth it is made of */
  depth?: number;
  rolls?: number;
  /** gold fringe along the foot of each swag (its length; 0 for none) */
  fringe?: number;
  gold?: Gold;
  /** how far each swag reaches over its neighbours (share of its span) */
  overlap?: number;
};

/** Where each swag of a row hangs from: its pins, as x positions (the ends of the row included). */
export const swagPins = (w: number, n: number) => Array.from({ length: n + 1 }, (_, i) => (w * i) / n);

/**
 * A row of swags: cloth pinned at points along the top and sagging between them in rolls, each roll
 * lit on its upper side and in shadow beneath, with gold fringe along the foot.
 */
export function swags(o: SwagOpts): string {
  const { w, h, uid } = o;
  const v = o.v ?? CRIMSON;
  const n = o.n ?? 3;
  const r = rng(o.seed ?? 9);
  const rolls = o.rolls ?? 4;
  const depth = h * (o.depth ?? 0.78);
  const g = o.gold ?? BRAID;
  const fl = o.fringe ?? 0;
  const span = w / n;
  const ov = span * (o.overlap ?? 0.08);
  const pinY = h * 0.08;
  let out = "";
  for (let k = 0; k < n; k++) {
    const x0 = k * span - ov;
    const x1 = (k + 1) * span + ov;
    const mid = (x0 + x1) / 2;
    const sagOf = (t: number) => pinY + (depth - pinY) * Math.pow(t, 0.85);
    // roll boundaries: quadratic curves between the pins, sagging more the lower they are
    const curve = (t: number, lift = 0) => {
      const s = sagOf(t);
      return { p0: [x0, pinY - lift], c: [mid, 2 * s - pinY], p1: [x1, pinY - lift] };
    };
    const path = (t: number) => {
      const q = curve(t);
      return `M${f(q.p0[0])} ${f(q.p0[1])}Q${f(q.c[0])} ${f(q.c[1])} ${f(q.p1[0])} ${f(q.p1[1])}`;
    };
    const bottom = curve(1);
    const outline = `M${f(x0)} -4H${f(x1)}V${f(pinY)}Q${f(bottom.c[0])} ${f(bottom.c[1])} ${f(x0)} ${f(pinY)}Z`;
    const thick = (depth - pinY) / rolls;
    const creases: Stroke[] = [];
    const ridges: Stroke[] = [];
    for (let j = 0; j < rolls; j++) {
      const t0 = j / rolls;
      const t1 = (j + 1) / rolls;
      ridges.push({ d: path(t0 + (t1 - t0) * (0.38 + r() * 0.08)), w: thick * (0.34 + r() * 0.1) });
      creases.push({ d: path(t0 + (t1 - t0) * 0.96), w: thick * (0.42 + r() * 0.12) });
    }
    creases.push({ d: path(1), w: thick * 0.6 });
    out += `<g>${cloth(`${uid}${k}`, outline, v, creases, ridges, thick * 0.2, shade(`${uid}${k}`, outline, 0.35, 0.2))}`;
    if (fl) out += fringe(bottom.p0, bottom.c, bottom.p1, fl, g);
    out += `</g>`;
  }
  return out;
}

export type JabotOpts = { x: number; w: number; h: number; uid: string; v?: Velvet; seed?: number; side?: "left" | "right" };

/**
 * A cascade (tail): a narrow pleated length of the velvet hanging at the end of a valance, its hem
 * cut on a slant so it is longest at the outer edge.
 */
export function jabot(o: JabotOpts): string {
  const { x, w, h, uid } = o;
  const v = o.v ?? CRIMSON;
  const r = rng(o.seed ?? 2);
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const outer = o.side === "right" ? x1 : x0;
  const inner = o.side === "right" ? x0 : x1;
  // the slanted hem steps up from the outer edge in three pleats
  const pts = [0, 1, 2, 3].map((i) => [outer + (inner - outer) * (i / 3), h * (1 - i * 0.16) - (i % 2 ? h * 0.04 : 0)]);
  const outline = `M${f(x0)} 0H${f(x1)}` + (o.side === "right" ? pts : [...pts].reverse()).map(([px, py]) => `L${f(px)} ${f(py)}`).join("") + "Z";
  const creases: Stroke[] = [];
  const ridges: Stroke[] = [];
  for (const k of [1 / 3, 2 / 3]) creases.push({ d: `M${f(x0 + w * k)} -6V${f(h)}`, w: w * (0.16 + r() * 0.05) });
  creases.push({ d: `M${f(inner)} -6V${f(h)}`, w: w * 0.2 });
  for (const k of [1 / 6, 1 / 2, 5 / 6]) ridges.push({ d: `M${f(x0 + w * k)} -6V${f(h)}`, w: w * 0.13, o: 0.6 + r() * 0.4 });
  return `<g>${cloth(uid, outline, v, creases, ridges, w * 0.06, shade(uid, outline, 0.4, 0.3))}</g>`;
}

/** A rosette of the velvet where two swags are pinned, with a gold button at its heart. */
export function rosette(x: number, y: number, rad: number, uid: string, v: Velvet = CRIMSON, g: Gold = BRAID): string {
  let folds = "";
  for (let i = 0; i < 10; i++) {
    const a = (i * 36 * Math.PI) / 180;
    const a2 = a + 0.5;
    folds += `<path d="M${f(x + Math.cos(a) * rad * 0.28)} ${f(y + Math.sin(a) * rad * 0.28)}Q${f(x + Math.cos(a2) * rad * 0.8)} ${f(y + Math.sin(a2) * rad * 0.8)} ${f(x + Math.cos(a + 0.35) * rad * 1.02)} ${f(y + Math.sin(a + 0.35) * rad * 1.02)}"/>`;
  }
  return (
    `<defs><radialGradient id="${uid}" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="${v.light}"/><stop offset=".55" stop-color="${v.mid}"/><stop offset="1" stop-color="${v.dark}"/></radialGradient>` +
    `<radialGradient id="${uid}b" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="${g.light}"/><stop offset=".6" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></radialGradient></defs>` +
    `<circle cx="${f(x)}" cy="${f(y + rad * 0.12)}" r="${f(rad * 1.05)}" fill="#000" opacity=".35"/>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="url(#${uid})"/>` +
    `<g fill="none" stroke="${v.dark}" stroke-width="${f(rad * 0.09)}" stroke-linecap="round" opacity=".75">${folds}</g>` +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad * 0.3)}" fill="url(#${uid}b)"/>`
  );
}

/** A pelmet: a smooth band of the velvet along the top, lit along its middle and edged with gold braid. */
export function pelmet(w: number, h: number, uid: string, v: Velvet = CRIMSON, g: Gold = BRAID): string {
  return (
    `<defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v.dark}"/><stop offset=".45" stop-color="${v.light}"/>` +
    `<stop offset=".6" stop-color="${v.mid}"/><stop offset="1" stop-color="${v.dark}"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#${uid})"/>` +
    `<path d="M0 ${f(h - 5)}H${w}" stroke="${g.dark}" stroke-width="10"/>` +
    `<path d="M0 ${f(h - 5)}H${w}" stroke="${g.mid}" stroke-width="7"/>` +
    `<path d="M0 ${f(h - 5)}H${w}" stroke="${g.light}" stroke-width="2.4" stroke-dasharray="7 5"/>` +
    `<path d="M0 ${f(h * 0.18)}H${w}" stroke="${g.mid}" stroke-width="2.5" opacity=".8"/>`
  );
}

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none">${body}</svg>`;

/** Stage size of the curtain that opens a card: the card's own 900 × 1600 artboard. */
export const STAGE_W = 900;
export const STAGE_H = 1600;
/** Each half of the curtain is this wide, so the two overlap at the middle and never show a gap. */
export const LEAF_W = 500;
export const VALANCE_H = 360;

/**
 * The stage curtain that opens a card, as three standalone pictures the opening moves separately:
 * the left and right leaves and the valance across the top.
 */
export function stageCurtain(v: Velvet = CRIMSON, g: Gold = BRAID): { left: string; right: string; valance: string } {
  const leaf = (seed: number, uid: string) =>
    panel({ w: LEAF_W, h: STAGE_H, uid, v, n: 8, seed, hem: 16, gather: 0.3, top: 0.45, bottom: 0.55 });
  // the inner edge of each leaf (where they meet) turns away into shadow
  const edge = (uid: string, right: boolean) =>
    `<defs><linearGradient id="${uid}e" x1="${right ? 1 : 0}" y1="0" x2="${right ? 0 : 1}" y2="0">` +
    `<stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>` +
    `</linearGradient></defs><rect width="${LEAF_W}" height="${STAGE_H}" fill="url(#${uid}e)"/>`;
  const left = svg(LEAF_W, STAGE_H, leaf(11, "cl") + edge("cl", false));
  const right = svg(LEAF_W, STAGE_H, `<g transform="translate(${LEAF_W} 0) scale(-1 1)">${leaf(23, "cr")}</g>` + edge("cr", true));
  const pins = swagPins(STAGE_W, 3);
  const valance = svg(
    STAGE_W,
    VALANCE_H,
    swags({ w: STAGE_W, h: VALANCE_H - 40, uid: "vs", v, n: 3, seed: 4, depth: 0.8, rolls: 4, fringe: 36, gold: g }) +
      jabot({ x: 46, w: 92, h: VALANCE_H, uid: "vjl", v, seed: 7, side: "left" }) +
      jabot({ x: STAGE_W - 46, w: 92, h: VALANCE_H, uid: "vjr", v, seed: 8, side: "right" }) +
      pelmet(STAGE_W, 60, "vp", v, g) +
      pins.slice(1, -1).map((x, i) => tassel(x, 70, 150, g, `vt${i}`) + rosette(x, 66, 30, `vr${i}`, v, g)).join(""),
  );
  return { left, right, valance };
}
