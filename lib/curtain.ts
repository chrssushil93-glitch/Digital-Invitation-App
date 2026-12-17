/**
 * Stage velvet drawn in code: hanging panels, curtains held back with a cord, swagged valances with
 * fringe and tassels. The palace template's artwork (lib/ornaments.ts) and the curtain that opens a
 * card for its guests (components/CurtainReveal.tsx) both use it, so they are the same cloth.
 *
 * The cloth is one colour shaped by soft shadow in its creases and light along its ridges: blurred
 * strokes that follow each fold, clipped to the cloth's outline. Velvet's own sheen sits where a fold
 * turns away from the eye, so a pale glow runs either side of each crease while the ridges facing the
 * eye stay deep and rich. That reads as velvet at any size, and the folds can curve (a curtain gathered
 * into a tie-back, a swag sagging between two pins).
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
    // the pile catching the light where each fold turns away: a pale glow wider than the crease's shadow
    `<g filter="url(#${uid}s)" stroke="${v.sheen}" opacity=".24">${strokes(creases, 1.9)}</g>` +
    `<g filter="url(#${uid}s)" stroke="${v.dark}" opacity=".92">${strokes(creases)}</g>` +
    `<g filter="url(#${uid}h)" stroke="${v.light}" opacity=".72">${strokes(ridges)}</g>` +
    `<g filter="url(#${uid}h)" stroke="${v.sheen}" opacity=".24">${strokes(ridges, 0.22)}</g>` +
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

/**
 * A tassel hanging from (x, y), len long: a twisted cord, a ball, a waisted head wound with thread, a
 * collar of beads and a full skirt of threads whose ends are cut a little unevenly. Drawn about its own
 * hanging point, so two tassels of the same length are the same markup and cost almost nothing twice.
 */
export function tassel(x: number, y: number, len: number, g: Gold, uid: string): string {
  const r = rng(Math.round(len * 13));
  const hw = len * 0.2;
  const y1 = len * 0.12; // the head starts under the ball
  const y2 = len * 0.34; // and gives way to the skirt here
  const yb = len * 0.9; // the skirt's body ends here; its threads run on a little past it
  const yB = y1 + (y2 - y1) * 0.55; // the head's widest point
  const [wN, wB, wW, wT, wF] = [hw * 0.2, hw * 0.62, hw * 0.5, hw * 0.56, hw * 1.1];
  const head =
    `M${f(-wN)} ${f(y1)}C${f(-wN * 1.6)} ${f(y1 + (yB - y1) * 0.45)} ${f(-wB)} ${f(yB - (yB - y1) * 0.5)} ${f(-wB)} ${f(yB)}` +
    `C${f(-wB)} ${f(yB + (y2 - yB) * 0.55)} ${f(-wW * 1.08)} ${f(y2 - (y2 - yB) * 0.2)} ${f(-wW)} ${f(y2)}H${f(wW)}` +
    `C${f(wW * 1.08)} ${f(y2 - (y2 - yB) * 0.2)} ${f(wB)} ${f(yB + (y2 - yB) * 0.55)} ${f(wB)} ${f(yB)}` +
    `C${f(wB)} ${f(yB - (yB - y1) * 0.5)} ${f(wN * 1.6)} ${f(y1 + (yB - y1) * 0.45)} ${f(wN)} ${f(y1)}Z`;
  // the skirt swells a little below the collar and is cut raggedly at the foot
  let cut = "";
  for (let i = 1; i < 18; i++) cut += `L${f(-wF + (2 * wF * i) / 18)} ${f(yb + len * (0.005 + r() * 0.04))}`;
  const skirt =
    `M${f(-wT)} ${f(y2)}C${f(-wT * 1.3)} ${f(y2 + (yb - y2) * 0.35)} ${f(-wF)} ${f(yb - (yb - y2) * 0.35)} ${f(-wF)} ${f(yb)}` +
    `${cut}L${f(wF)} ${f(yb)}C${f(wF)} ${f(yb - (yb - y2) * 0.35)} ${f(wT * 1.3)} ${f(y2 + (yb - y2) * 0.35)} ${f(wT)} ${f(y2)}Z`;
  // threads down the skirt, following its swell: light ones, and dark grooves between them
  const thread = (t: number) => `M${f(t * wT * 0.92)} ${f(y2 + len * 0.03)}Q${f(t * hw)} ${f((y2 + yb) / 2)} ${f(t * wF * 0.95)} ${f(yb)}`;
  const N = 16;
  let lights = "";
  let grooves = "";
  for (let i = 0; i <= N; i++) lights += thread(-1 + (2 * i) / N);
  for (let i = 0; i < N; i++) grooves += thread(-1 + (2 * i + 1) / N);
  // the loose ends below the skirt, each cut to its own length
  let ends = "";
  for (let i = 0; i <= 16; i++) {
    const t = -0.96 + (1.92 * i) / 16 + (r() - 0.5) * 0.05;
    ends += `M${f(t * wF * 0.92)} ${f(yb - len * 0.06)}L${f(t * wF * (0.98 + r() * 0.1))} ${f(yb + len * (0.02 + r() * 0.08))}`;
  }
  // rings round the head and the collar of beads bow upwards: the tassel hangs above the eye
  const bow = (yy: number, w: number) => `M${f(-w)} ${f(yy)}Q0 ${f(yy - w * 0.25)} ${f(w)} ${f(yy)}`;
  const rings = [y1 + (yB - y1) * 0.3, yB, y2 - (y2 - yB) * 0.35].map((yy) => bow(yy, hw)).join("");
  const collar = bow(y2, wT * 1.02);
  const bead = f(hw * 0.21);
  return (
    `<g transform="translate(${f(x)} ${f(y)})">` +
    `<defs><radialGradient id="${uid}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${g.light}"/><stop offset=".6" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></radialGradient>` +
    `<linearGradient id="${uid}h"><stop offset="0" stop-color="${g.dark}"/><stop offset=".14" stop-color="${g.mid}"/><stop offset=".33" stop-color="${g.light}"/><stop offset=".45" stop-color="${g.light}"/>` +
    `<stop offset=".72" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></linearGradient>` +
    `<clipPath id="${uid}c"><path d="${head}"/></clipPath><clipPath id="${uid}k"><path d="${skirt}"/></clipPath></defs>` +
    // a soft shadow on whatever it hangs in front of
    `<g transform="translate(${f(len * 0.03)} ${f(len * 0.035)})" opacity=".22"><path d="${head}"/><path d="${skirt}"/></g>` +
    `<path d="M0 ${f(-len * 0.07)}V${f(len * 0.05)}" stroke="${g.mid}" stroke-width="${f(len * 0.034)}"/>` +
    `<path d="M0 ${f(-len * 0.07)}V${f(len * 0.05)}" stroke="${g.dark}" stroke-width="${f(len * 0.034)}" stroke-dasharray="${f(len * 0.008)} ${f(len * 0.012)}" opacity=".55"/>` +
    `<path d="${ends}" stroke="${g.mid}" stroke-width="${f(Math.max(1, len * 0.011))}" stroke-linecap="round" fill="none"/>` +
    `<path d="${ends}" stroke="${g.light}" stroke-width="${f(Math.max(0.4, len * 0.004))}" fill="none" opacity=".7"/>` +
    `<path d="${skirt}" fill="url(#${uid}h)"/>` +
    `<g clip-path="url(#${uid}k)" fill="none">` +
    `<path d="${grooves}" stroke="${g.dark}" stroke-width="${f(Math.max(0.6, len * 0.008))}" opacity=".36"/>` +
    `<path d="${lights}" stroke="${g.light}" stroke-width="${f(Math.max(0.5, len * 0.008))}" opacity=".8"/>` +
    `<path d="M${f(-wF)} ${f(y2 + len * 0.035)}H${f(wF)}" stroke="#000" stroke-width="${f(len * 0.06)}" opacity=".24"/></g>` +
    `<path d="${head}" fill="url(#${uid}h)"/>` +
    `<g clip-path="url(#${uid}c)" fill="none"><path d="${rings}" stroke="${g.dark}" stroke-width="${f(Math.max(0.6, len * 0.009))}" opacity=".6"/>` +
    `<path d="${rings}" stroke="${g.light}" stroke-width="${f(Math.max(0.4, len * 0.005))}" opacity=".55" transform="translate(0 ${f(len * 0.008)})"/></g>` +
    `<path d="${collar}" stroke="${g.dark}" stroke-width="${f(hw * 0.27)}" stroke-linecap="round" fill="none"/>` +
    `<path d="${collar}" stroke="${g.mid}" stroke-width="${f(hw * 0.2)}" stroke-linecap="round" stroke-dasharray="0 ${bead}" fill="none"/>` +
    `<path d="${collar}" stroke="${g.light}" stroke-width="${f(hw * 0.07)}" stroke-linecap="round" stroke-dasharray="0 ${bead}" fill="none" transform="translate(${f(-hw * 0.03)} ${f(-hw * 0.035)})"/>` +
    `<circle cy="${f(len * 0.065)}" r="${f(hw * 0.33)}" fill="url(#${uid})"/>` +
    `</g>`
  );
}

/** A point on a quadratic curve. */
const quad = (p0: number[], c: number[], p1: number[], t: number) => [
  (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
  (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
];

/**
 * Gold fringe hanging from a quadratic curve: a twisted braid along it, a dense skirt of threads below
 * (drawn as a pattern, so it can be thick with threads for a few bytes), its ends cut a little unevenly,
 * and a small tassel every so often.
 */
function fringe(p0: number[], c: number[], p1: number[], len: number, g: Gold, uid: string): string {
  const r = rng(Math.round(p0[0] * 7 + p1[0] * 3 + len));
  const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const along = (dy: number) => `M${f(p0[0])} ${f(p0[1] + dy)}Q${f(c[0])} ${f(c[1] + dy)} ${f(p1[0])} ${f(p1[1] + dy)}`;
  // the threads hang straight down from every point of the curve
  const n = Math.max(12, Math.round(span / 6));
  let hem = "";
  for (let i = n; i >= 0; i--) {
    const [x, y] = quad(p0, c, p1, i / n);
    hem += `L${f(x)} ${f(y + len * (0.9 + r() * 0.12))}`;
  }
  const skirt = along(0) + hem + "Z";
  // small tassels hanging through the fringe, a little longer than it
  const L = len * 1.25;
  const m = Math.max(2, Math.round(span / (len * 1.6)));
  let minis = "";
  for (let j = 0; j < m; j++) {
    const [x, y] = quad(p0, c, p1, (j + 0.5) / m);
    minis += `<use href="#${uid}m" x="${f(x)}" y="${f(y)}"/>`;
  }
  const mw = L * 0.075;
  const mini =
    `<g id="${uid}m"><path d="M${f(-mw * 0.55)} ${f(L * 0.2)}L${f(-mw)} ${f(L * 0.33)}C${f(-mw * 1.5)} ${f(L * 0.6)} ${f(-mw * 1.7)} ${f(L * 0.85)} ${f(-mw * 1.6)} ${f(L)}` +
    `Q0 ${f(L * 1.05)} ${f(mw * 1.6)} ${f(L)}C${f(mw * 1.7)} ${f(L * 0.85)} ${f(mw * 1.5)} ${f(L * 0.6)} ${f(mw)} ${f(L * 0.33)}L${f(mw * 0.55)} ${f(L * 0.2)}Z" fill="url(#${uid}h)"/>` +
    `<path d="M${f(-mw * 0.5)} ${f(L * 0.36)}L${f(-mw * 0.9)} ${f(L)}M0 ${f(L * 0.36)}V${f(L * 1.02)}M${f(mw * 0.5)} ${f(L * 0.36)}L${f(mw * 0.9)} ${f(L)}" stroke="${g.dark}" stroke-width=".6" opacity=".5"/>` +
    `<path d="M${f(-mw * 1.1)} ${f(L * 0.33)}H${f(mw * 1.1)}" stroke="${g.dark}" stroke-width="${f(L * 0.035)}" opacity=".6"/>` +
    `<circle cy="${f(L * 0.11)}" r="${f(L * 0.085)}" fill="url(#${uid}b)"/></g>`;
  const P = 3;
  const bw = Math.max(3, len * 0.2);
  const twist = `stroke-dasharray="${f(bw * 0.5)} ${f(bw * 0.5)}"`;
  return (
    `<defs><pattern id="${uid}p" width="${P}" height="40" patternUnits="userSpaceOnUse">` +
    `<path d="M.75 0v40M2.25 0v40" stroke="${g.mid}" stroke-width="1.25"/><path d="M.5 0v40M2 0v40" stroke="${g.light}" stroke-width=".5" opacity=".9"/></pattern>` +
    `<pattern id="${uid}q" width="5.3" height="40" patternUnits="userSpaceOnUse"><path d="M1.6 0v40" stroke="${g.light}" stroke-width=".9" opacity=".6"/></pattern>` +
    `<linearGradient id="${uid}h"><stop offset="0" stop-color="${g.dark}"/><stop offset=".38" stop-color="${g.light}"/><stop offset="1" stop-color="${g.dark}"/></linearGradient>` +
    `<radialGradient id="${uid}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${g.light}"/><stop offset=".6" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></radialGradient>` +
    `<clipPath id="${uid}k"><path d="${skirt}"/></clipPath>${mini}</defs>` +
    // the depth of the fringe between its threads, the threads, and their shading: in the braid's shadow at the top, darker at the cut ends
    `<path d="${skirt}" fill="${g.dark}" opacity=".45"/>` +
    `<path d="${skirt}" fill="url(#${uid}p)"/><path d="${skirt}" fill="url(#${uid}q)"/>` +
    `<g clip-path="url(#${uid}k)" fill="none" stroke="#000"><path d="${along(len * 0.08)}" stroke-width="${f(len * 0.26)}" opacity=".3"/>` +
    `<path d="${along(len * 0.98)}" stroke-width="${f(len * 0.2)}" opacity=".16"/></g>` +
    minis +
    // the braid: two plies twisted together
    `<path d="${along(0)}" stroke="${g.dark}" stroke-width="${f(bw + 2.4)}" fill="none" opacity=".75"/>` +
    `<path d="${along(0)}" stroke="${g.mid}" stroke-width="${f(bw)}" fill="none"/>` +
    `<path d="${along(-bw * 0.2)}" stroke="${g.light}" stroke-width="${f(bw * 0.3)}" fill="none" ${twist}/>` +
    `<path d="${along(bw * 0.2)}" stroke="${g.light}" stroke-width="${f(bw * 0.3)}" fill="none" ${twist} stroke-dashoffset="${f(bw * 0.5)}" opacity=".6"/>`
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
    if (fl) out += fringe(bottom.p0, bottom.c, bottom.p1, fl, g, `${uid}${k}f`);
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
