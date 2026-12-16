/**
 * The palace hall (the Rang Mahal template): velvet, a crystal chandelier, a marble arcade, a
 * candlelit staircase, a candelabrum and banks of roses, drawn in code like every other ornament
 * (lib/ornaments.ts registers them). Where candles and crystals stand comes from lib/palace.ts, which
 * the card's living layer reads too, so the flicker sits exactly on the flames drawn here.
 */
import type { OrnArgs } from "./ornaments";
import { CRIMSON, CRIMSON_DEEP, BRAID, drape as drapeCloth, panel, rosette, swags, swagPins, tassel, type Gold, type Velvet } from "./curtain";
import { candelabraPlan, chandelierPlan, stairPlan } from "./palace";

const f = (n: number) => Math.round(n * 10) / 10;

function rng(seed: number) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The velvet a piece is drawn in: cs as [shadow, cloth, light, sheen], else crimson (p.deep for the darker red further back). */
const velvetOf = (cs: string[], deep?: number): Velvet =>
  cs.length >= 4 ? { dark: cs[0], mid: cs[1], light: cs[2], sheen: cs[3] } : deep ? CRIMSON_DEEP : CRIMSON;
/** Gold for cords and fringe: c, c2 and c3 as light, body and shadow when they are plain colours. */
const goldOf = (c: string, c2: string, c3: string): Gold => (c.startsWith("#") && c2.startsWith("#") && c3.startsWith("#") ? { light: c, mid: c2, dark: c3 } : BRAID);

// ---------------------------------------------------------------- velvet

/** Velvet hanging in straight folds (p.n folds, p.hem, p.gather, p.deep for the red further back). */
export const velvet = ({ w, h, cs, p, uid }: OrnArgs) =>
  panel({ w, h, uid, v: velvetOf(cs, p.deep), n: p.n ?? 10, seed: p.seed ?? 3, hem: p.hem ?? 18, gather: p.gather ?? 0.25, top: p.top ?? 0.3, bottom: p.bottom ?? 0.5 });

/** A curtain held back to the left with a gold cord and tassel (p.tx, p.ty where it is gathered, p.hang how long its edge falls straight; flip for the right). */
export const drape = ({ w, h, c, c2, c3, cs, p, uid }: OrnArgs) =>
  drapeCloth({ w, h, uid, v: velvetOf(cs, p.deep), n: p.n ?? 9, seed: p.seed ?? 5, tieX: p.tx ?? 0.28, tieY: p.ty ?? 0.58, flare: p.flare ?? 0.5, hang: p.hang, gold: goldOf(c, c2, c3), cord: p.cord });

/** Velvet swags across the top (p.n swags, p.depth, p.rolls, p.fringe length), with rosettes (p.rosette) and tassels (p.tassel length) at the pins. */
export const festoon = ({ w, h, c, c2, c3, cs, p, uid }: OrnArgs) => {
  const v = velvetOf(cs, p.deep);
  const g = goldOf(c, c2, c3);
  const n = p.n ?? 3;
  let s = swags({ w, h, uid, v, n, seed: p.seed ?? 9, depth: p.depth ?? 0.78, rolls: p.rolls ?? 4, fringe: p.fringe ?? 0, gold: g, overlap: p.overlap ?? 0.08 });
  const pins = swagPins(w, n).slice(1, -1);
  const pinY = h * 0.08;
  if (p.tassel) s += pins.map((x, i) => tassel(x, pinY + 6, p.tassel, g, `${uid}t${i}`)).join("");
  if (p.rosette) s += pins.map((x, i) => rosette(x, pinY, p.rosette, `${uid}r${i}`, v, g)).join("");
  return s;
};

// ---------------------------------------------------------------- light

/** Gradients shared by everything with candles: wax lit from the flame, the flame, and its glow. */
function lightDefs(uid: string): string {
  return (
    `<linearGradient id="${uid}wx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9c99a"/><stop offset=".3" stop-color="#fbe6c2"/>` +
    `<stop offset=".7" stop-color="#ddb47e"/><stop offset="1" stop-color="#9c7246"/></linearGradient>` +
    `<radialGradient id="${uid}fl" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#fff2c2"/>` +
    `<stop offset=".7" stop-color="#ffc24d"/><stop offset="1" stop-color="#ff8a1f"/></radialGradient>` +
    `<radialGradient id="${uid}gl"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset=".25" stop-color="#ffb347" stop-opacity=".45"/>` +
    `<stop offset=".6" stop-color="#ff8c2a" stop-opacity=".12"/><stop offset="1" stop-color="#ff8c2a" stop-opacity="0"/></radialGradient>`
  );
}

/** A flame centred on (x, y), size tall, with its glow (glow 0 for none). */
function flame(x: number, y: number, size: number, uid: string, glow = 3.2): string {
  const s = size;
  const halo = glow ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * glow)}" fill="url(#${uid}gl)"/>` : "";
  const body = (k: number, dy: number) =>
    `M${f(x)} ${f(y + dy - s * 0.62 * k)}C${f(x + s * 0.3 * k)} ${f(y + dy - s * 0.18 * k)} ${f(x + s * 0.27 * k)} ${f(y + dy + s * 0.38 * k)} ${f(x)} ${f(y + dy + s * 0.38 * k)}` +
    `C${f(x - s * 0.27 * k)} ${f(y + dy + s * 0.38 * k)} ${f(x - s * 0.3 * k)} ${f(y + dy - s * 0.18 * k)} ${f(x)} ${f(y + dy - s * 0.62 * k)}Z`;
  return halo + `<path d="${body(1, 0)}" fill="url(#${uid}fl)"/><path d="${body(0.5, s * 0.12)}" fill="#fffdf2" opacity=".85"/>`;
}

/** A pillar candle standing at (x, y) (the middle of its foot), h tall and w wide; its flame drawn separately. */
function candle(x: number, y: number, h: number, w: number, uid: string, drip = 0): string {
  const top = y - h;
  const rx = w / 2;
  const ry = Math.max(1, w * 0.16);
  const d = drip ? `<path d="M${f(x - rx)} ${f(top + ry)}c0 ${f(h * 0.18)} ${f(w * 0.16)} ${f(h * 0.22)} ${f(w * 0.16)} ${f(h * 0.08)}v${f(-h * 0.1)}Z" fill="#fff8ea" opacity=".9"/>` : "";
  return (
    `<path d="M${f(x - rx)} ${f(top)}V${f(y)}A${f(rx)} ${f(ry)} 0 0 0 ${f(x + rx)} ${f(y)}V${f(top)}Z" fill="url(#${uid}wx)"/>` +
    `<ellipse cx="${f(x)}" cy="${f(top)}" rx="${f(rx)}" ry="${f(ry)}" fill="#fff4d6"/>` +
    `<ellipse cx="${f(x)}" cy="${f(top + ry * 0.2)}" rx="${f(rx * 0.62)}" ry="${f(ry * 0.55)}" fill="#ffd98c" opacity=".8"/>` +
    d +
    `<path d="M${f(x)} ${f(top)}v${f(-Math.max(1.2, w * 0.2))}" stroke="#3a2412" stroke-width="${f(Math.max(0.8, w * 0.07))}"/>`
  );
}

// ---------------------------------------------------------------- the chandelier

/** A gold gradient across a shape (light from the upper left). */
const goldGrad = (id: string, g: Gold, dir: "x" | "y" = "x") =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${dir === "x" ? 1 : 0}" y2="${dir === "y" ? 1 : 0}"><stop offset="0" stop-color="${g.dark}"/>` +
  `<stop offset=".35" stop-color="${g.light}"/><stop offset=".6" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.dark}"/></linearGradient>`;

/** A crystal drop: a faceted teardrop hanging from (x, y), len long. */
function drop(x: number, y: number, len: number, o = 1): string {
  const wd = len * 0.36;
  const mid = y + len * 0.62;
  return (
    `<g opacity="${o}"><path d="M${f(x)} ${f(y)}L${f(x + wd / 2)} ${f(mid)}L${f(x)} ${f(y + len)}L${f(x - wd / 2)} ${f(mid)}Z" fill="#fdf6ff" opacity=".88"/>` +
    `<path d="M${f(x)} ${f(y)}L${f(x + wd / 2)} ${f(mid)}L${f(x)} ${f(y + len)}Z" fill="#c9b8d6" opacity=".55"/>` +
    `<path d="M${f(x - wd * 0.18)} ${f(mid - len * 0.2)}L${f(x - wd * 0.05)} ${f(mid + len * 0.12)}" stroke="#fff" stroke-width="${f(Math.max(0.6, wd * 0.12))}" opacity=".9"/></g>`
  );
}

/** Beads strung along a quadratic curve. */
function beads(p0: number[], c: number[], p1: number[], r: number, step: number): string {
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.abs(c[1] - (p0[1] + p1[1]) / 2);
  const n = Math.max(3, Math.round(len / step));
  let s = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1];
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
  }
  return s;
}

/** A small four-pointed glint. */
const glint = (x: number, y: number, r: number) =>
  `<path d="M${f(x)} ${f(y - r)}Q${f(x + r * 0.14)} ${f(y - r * 0.14)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.14)} ${f(y + r * 0.14)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.14)} ${f(y + r * 0.14)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.14)} ${f(y - r * 0.14)} ${f(x)} ${f(y - r)}Z" fill="#fff"/>`;

/** A crystal chandelier: chain, crown, a turned stem, two tiers of candle arms, strands of crystal beads and drops (c, c2, c3 its gold). */
export const chandelier = ({ w, h, c, c2, c3, uid }: OrnArgs) => {
  const g = goldOf(c, c2, c3);
  const plan = chandelierPlan(w, h);
  const cx = plan.cx;
  const sw = Math.max(2, w * 0.014);
  let s = `<defs>${lightDefs(uid)}${goldGrad(`${uid}g`, g)}${goldGrad(`${uid}gy`, g, "y")}` +
    `<radialGradient id="${uid}h"><stop offset="0" stop-color="#ffd27a" stop-opacity=".5"/><stop offset=".45" stop-color="#ff9e3d" stop-opacity=".16"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${uid}b" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#fbeedd" stop-opacity=".85"/><stop offset="1" stop-color="#d4a877" stop-opacity=".75"/></radialGradient></defs>`;
  // the warm light around it
  s += `<ellipse cx="${f(cx)}" cy="${f(h * 0.5)}" rx="${f(w * 0.75)}" ry="${f(h * 0.55)}" fill="url(#${uid}h)"/>`;
  // chain
  for (let y = 0, i = 0; y < h * 0.13; y += h * 0.032, i++)
    s += i % 2
      ? `<path d="M${f(cx)} ${f(y)}v${f(h * 0.032)}" stroke="${g.mid}" stroke-width="${f(sw * 0.8)}"/>`
      : `<ellipse cx="${f(cx)}" cy="${f(y + h * 0.016)}" rx="${f(w * 0.016)}" ry="${f(h * 0.018)}" fill="none" stroke="${g.mid}" stroke-width="${f(sw * 0.7)}"/>`;
  // crown: a bowl with beads swagged under it and small drops
  const cy = h * 0.14;
  s += `<path d="M${f(cx - w * 0.11)} ${f(cy)}Q${f(cx)} ${f(cy + h * 0.07)} ${f(cx + w * 0.11)} ${f(cy)}Z" fill="url(#${uid}g)"/>`;
  s += `<g fill="url(#${uid}b)">${beads([cx - w * 0.11, cy], [cx, cy + h * 0.09], [cx + w * 0.11, cy], w * 0.007, w * 0.016)}</g>`;
  for (const k of [-0.11, -0.055, 0, 0.055, 0.11]) s += drop(cx + w * k, cy + (Math.abs(k) < 0.01 ? h * 0.06 : h * 0.03), h * 0.035);
  const arm = (a: { dx: number; y: number; back: boolean }) => {
    const attach = a.y < h * 0.45 ? h * 0.4 : h * 0.66;
    const x = cx + a.dx;
    const o = a.back ? 0.78 : 1;
    const k = a.back ? 0.8 : 1;
    let t = `<g opacity="${o}">`;
    t += `<path d="M${f(cx)} ${f(attach)}C${f(cx + a.dx * 0.4)} ${f(attach + h * 0.07)} ${f(x)} ${f(attach + h * 0.05)} ${f(x)} ${f(a.y + h * 0.012)}" fill="none" stroke="url(#${uid}gy)" stroke-width="${f(sw * k)}" stroke-linecap="round"/>`;
    // a scroll under the cup
    t += `<path d="M${f(x)} ${f(a.y + h * 0.03)}c${f(-a.dx * 0.06)} ${f(h * 0.01)} ${f(-a.dx * 0.1)} ${f(h * 0.04)} ${f(-a.dx * 0.04)} ${f(h * 0.05)}" fill="none" stroke="${g.mid}" stroke-width="${f(sw * 0.6 * k)}"/>`;
    t += `<ellipse cx="${f(x)}" cy="${f(a.y)}" rx="${f(w * 0.04 * k)}" ry="${f(h * 0.011 * k)}" fill="url(#${uid}g)"/>`;
    t += candle(x, a.y, plan.stick * k, w * 0.026 * k, uid);
    t += drop(x, a.y + h * 0.018, h * 0.055 * k);
    t += `</g>`;
    return t;
  };
  plan.arms.filter((a) => a.back).forEach((a) => (s += arm(a)));
  // the stem: knop, urn, a crystal ball, a collar, a lower urn, the foot
  s += `<path d="M${f(cx)} ${f(cy + h * 0.02)}V${f(h * 0.8)}" stroke="${g.dark}" stroke-width="${f(sw * 0.9)}"/>`;
  s += `<ellipse cx="${f(cx)}" cy="${f(h * 0.21)}" rx="${f(w * 0.03)}" ry="${f(h * 0.016)}" fill="url(#${uid}g)"/>`;
  s += `<path d="M${f(cx - w * 0.025)} ${f(h * 0.23)}C${f(cx - w * 0.07)} ${f(h * 0.27)} ${f(cx - w * 0.06)} ${f(h * 0.33)} ${f(cx - w * 0.03)} ${f(h * 0.35)}H${f(cx + w * 0.03)}C${f(cx + w * 0.06)} ${f(h * 0.33)} ${f(cx + w * 0.07)} ${f(h * 0.27)} ${f(cx + w * 0.025)} ${f(h * 0.23)}Z" fill="url(#${uid}g)"/>`;
  s += `<ellipse cx="${f(cx)}" cy="${f(h * 0.4)}" rx="${f(w * 0.06)}" ry="${f(h * 0.022)}" fill="url(#${uid}g)"/>`;
  s += `<circle cx="${f(cx)}" cy="${f(h * 0.48)}" r="${f(w * 0.036)}" fill="url(#${uid}b)"/>${glint(cx - w * 0.013, h * 0.468, w * 0.016)}`;
  s += `<path d="M${f(cx - w * 0.03)} ${f(h * 0.54)}C${f(cx - w * 0.08)} ${f(h * 0.58)} ${f(cx - w * 0.07)} ${f(h * 0.63)} ${f(cx - w * 0.045)} ${f(h * 0.66)}H${f(cx + w * 0.045)}C${f(cx + w * 0.07)} ${f(h * 0.63)} ${f(cx + w * 0.08)} ${f(h * 0.58)} ${f(cx + w * 0.03)} ${f(h * 0.54)}Z" fill="url(#${uid}g)"/>`;
  s += `<ellipse cx="${f(cx)}" cy="${f(h * 0.665)}" rx="${f(w * 0.09)}" ry="${f(h * 0.02)}" fill="url(#${uid}g)"/>`;
  plan.arms.filter((a) => !a.back).forEach((a) => (s += arm(a)));
  // strands of crystal beads: swagged between the front cups, and gathered under the stem into a basket
  const front = plan.arms.filter((a) => !a.back && a.y > h * 0.45).sort((a, b) => a.dx - b.dx);
  let strands = "";
  for (let i = 0; i < front.length - 1; i++) {
    const a = front[i];
    const b = front[i + 1];
    const y0 = a.y + h * 0.016;
    const y1 = b.y + h * 0.016;
    if (a.dx < 0 !== b.dx < 0) continue;
    strands += beads([cx + a.dx, y0], [cx + (a.dx + b.dx) / 2, Math.max(y0, y1) + h * 0.08], [cx + b.dx, y1], w * 0.006, w * 0.014);
  }
  for (const a of front) strands += beads([cx + a.dx, a.y + h * 0.016], [cx + a.dx * 0.55, h * 0.84], [cx, h * 0.86], w * 0.006, w * 0.014);
  for (const k of [-0.22, 0.22]) strands += beads([cx + w * k * 0.4, h * 0.67], [cx + w * k * 0.5, h * 0.78], [cx, h * 0.86], w * 0.0055, w * 0.014);
  s += `<g fill="url(#${uid}b)">${strands}</g>`;
  s += `<circle cx="${f(cx)}" cy="${f(h * 0.865)}" r="${f(w * 0.022)}" fill="url(#${uid}g)"/>`;
  s += drop(cx, h * 0.88, h * 0.11);
  for (const [x, y, r] of plan.drops) s += glint(x, y, r * 0.6);
  // flames last, so their light sits over the brass
  for (const [x, y, size] of plan.flames) s += flame(x, y, size, uid, 2.6);
  return s;
};

// ---------------------------------------------------------------- candelabrum

/** A standing five-light candelabrum on a domed foot (c, c2, c3 its gold). */
export const candelabra = ({ w, h, c, c2, c3, uid }: OrnArgs) => {
  const g = goldOf(c, c2, c3);
  const plan = candelabraPlan(w, h);
  const cx = plan.cx;
  const sw = Math.max(2, w * 0.035);
  let s = `<defs>${lightDefs(uid)}${goldGrad(`${uid}g`, g)}${goldGrad(`${uid}gy`, g, "y")}` +
    `<radialGradient id="${uid}h"><stop offset="0" stop-color="#ffd27a" stop-opacity=".45"/><stop offset=".5" stop-color="#ff9e3d" stop-opacity=".12"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient></defs>`;
  s += `<ellipse cx="${f(cx)}" cy="${f(h * 0.3)}" rx="${f(w * 0.9)}" ry="${f(h * 0.4)}" fill="url(#${uid}h)"/>`;
  // arms (outer, then inner) curving up from the stem to their cups
  for (const cup of plan.cups) {
    if (cup.x === cx) continue;
    const from = Math.abs(cup.x - cx) > w * 0.3 ? h * 0.5 : h * 0.43;
    const dx = cup.x - cx;
    s += `<path d="M${f(cx)} ${f(from)}C${f(cx + dx * 0.45)} ${f(from + h * 0.08)} ${f(cup.x)} ${f(from + h * 0.05)} ${f(cup.x)} ${f(cup.y + h * 0.01)}" fill="none" stroke="url(#${uid}gy)" stroke-width="${f(sw * cup.s)}" stroke-linecap="round"/>`;
  }
  // stem with knops, on a domed foot
  s += `<path d="M${f(cx - sw * 0.45)} ${f(plan.cups[4].y)}H${f(cx + sw * 0.45)}V${f(h * 0.86)}H${f(cx - sw * 0.45)}Z" fill="url(#${uid}g)"/>`;
  for (const [y, r] of [[0.36, 0.07], [0.55, 0.09], [0.72, 0.075]] as const)
    s += `<ellipse cx="${f(cx)}" cy="${f(h * y)}" rx="${f(w * r)}" ry="${f(h * 0.022)}" fill="url(#${uid}g)"/>`;
  s += `<path d="M${f(cx - w * 0.06)} ${f(h * 0.86)}C${f(cx - w * 0.1)} ${f(h * 0.92)} ${f(cx - w * 0.3)} ${f(h * 0.93)} ${f(cx - w * 0.32)} ${f(h)}H${f(cx + w * 0.32)}C${f(cx + w * 0.3)} ${f(h * 0.93)} ${f(cx + w * 0.1)} ${f(h * 0.92)} ${f(cx + w * 0.06)} ${f(h * 0.86)}Z" fill="url(#${uid}g)"/>`;
  for (const cup of plan.cups) {
    s += `<ellipse cx="${f(cup.x)}" cy="${f(cup.y)}" rx="${f(w * 0.09 * cup.s)}" ry="${f(h * 0.016 * cup.s)}" fill="url(#${uid}g)"/>`;
    s += candle(cup.x, cup.y, plan.stick * cup.s, w * 0.07 * cup.s, uid);
    s += drop(cup.x - w * 0.06 * cup.s, cup.y + h * 0.01, h * 0.05 * cup.s, 0.9) + drop(cup.x + w * 0.06 * cup.s, cup.y + h * 0.01, h * 0.05 * cup.s, 0.9);
  }
  for (const [x, y, size] of plan.flames) s += flame(x, y, size, uid, 2.8);
  return s;
};

// ---------------------------------------------------------------- the arcade

/** Marble colours: highlight, body, shadow and the deepest shadow. */
const MARBLE = { hi: "#fcf1ec", body: "#ecd5cb", shadow: "#bd958b", deep: "#6e4440" };

/**
 * A marble arcade seen from the front: a tall central arch hung with festooned velvet, a smaller arch
 * each side lit from within, columns with Ionic capitals between them and a cornice above.
 */
export const arcade = ({ w, h, cs, uid }: OrnArgs) => {
  const v = velvetOf(cs);
  const kx = w / 900;
  const ky = h / 420;
  const X = (x: number) => w / 2 + x * kx;
  const Y = (y: number) => y * ky;
  // openings: centre offset, half width, crown of the arch (springing is crown + half width)
  const openings = [
    { o: 0, hw: 100, top: 118 },
    { o: -215, hw: 66, top: 162 }, { o: 215, hw: 66, top: 162 },
    { o: -372, hw: 56, top: 182 }, { o: 372, hw: 56, top: 182 },
  ];
  const archPath = (o: number, hw: number, top: number, grow = 0) => {
    const r = (hw + grow) * kx;
    const spring = Y(top) + hw * kx;
    return `M${f(X(o) - r)} ${f(h + 2)}V${f(spring)}A${f(r)} ${f(r * 1.0)} 0 0 1 ${f(X(o) + r)} ${f(spring)}V${f(h + 2)}Z`;
  };
  let s = `<defs>` +
    `<linearGradient id="${uid}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${MARBLE.hi}"/><stop offset=".55" stop-color="${MARBLE.body}"/><stop offset="1" stop-color="#cfa99f"/></linearGradient>` +
    `<linearGradient id="${uid}in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140103"/><stop offset=".7" stop-color="#3b0610"/><stop offset="1" stop-color="#5a0c16"/></linearGradient>` +
    `<linearGradient id="${uid}col" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${MARBLE.shadow}"/><stop offset=".3" stop-color="${MARBLE.hi}"/>` +
    `<stop offset=".62" stop-color="${MARBLE.body}"/><stop offset="1" stop-color="${MARBLE.deep}"/></linearGradient>` +
    `<radialGradient id="${uid}win" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".95"/><stop offset=".45" stop-color="#e0762c" stop-opacity=".55"/><stop offset="1" stop-color="#3b0610" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${uid}warm" cx=".5" cy="1" r=".75"><stop offset="0" stop-color="#ffb04a" stop-opacity=".42"/><stop offset=".6" stop-color="#ff8a3a" stop-opacity=".1"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${uid}sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1210" stop-opacity=".55"/><stop offset="1" stop-color="#3a1210" stop-opacity="0"/></linearGradient>` +
    `</defs>`;
  // the room beyond each opening
  for (const op of openings) s += `<path d="${archPath(op.o, op.hw, op.top)}" fill="url(#${uid}in)"/>`;
  // the centre: festooned velvet, three rows of shallow swags, lit warmly from below
  const c0 = openings[0];
  const cw = c0.hw * 2 * kx;
  const ctop = Y(c0.top);
  s += `<defs><clipPath id="${uid}cc"><path d="${archPath(0, c0.hw, c0.top)}"/></clipPath></defs><g clip-path="url(#${uid}cc)">`;
  const rows = 5;
  const rowH = (h - ctop) / (rows - 0.6);
  for (let i = rows - 1; i >= 0; i--)
    s += `<g transform="translate(${f(X(-c0.hw))} ${f(ctop - rowH * 0.25 + i * rowH * 0.78)})">${swags({ w: cw, h: rowH * 1.1, uid: `${uid}f${i}`, v, n: 2, seed: 30 + i, depth: 0.6, rolls: 2, overlap: 0.02 })}</g>`;
  s += `<rect x="${f(X(-c0.hw))}" y="${f(ctop)}" width="${f(cw)}" height="${f(h - ctop)}" fill="url(#${uid}warm)"/></g>`;
  // the side arches: a window glowing with candlelight, with gold glazing bars
  for (const op of openings.slice(1)) {
    const r = op.hw * kx * 0.7;
    const spring = Y(op.top) + op.hw * kx;
    const x = X(op.o);
    s += `<path d="M${f(x - r)} ${f(spring + r * 2.2)}V${f(spring)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(spring)}V${f(spring + r * 2.2)}Z" fill="url(#${uid}win)"/>`;
    s += `<path d="M${f(x)} ${f(spring - r)}V${f(spring + r * 2.2)}M${f(x - r)} ${f(spring + r * 0.6)}H${f(x + r)}M${f(x - r)} ${f(spring + r * 1.4)}H${f(x + r)}" stroke="#c99a3e" stroke-width="${f(1.6 * kx)}" opacity=".7"/>`;
  }
  // the wall, with the openings cut out of it
  const wall = `M0 ${f(Y(70))}H${w}V${h}H0Z` + openings.map((op) => archPath(op.o, op.hw, op.top)).join("");
  s += `<path d="${wall}" fill="url(#${uid}m)" fill-rule="evenodd"/>`;
  // courses of stone, faintly
  let joints = "";
  for (let y = 120; y < 420; y += 52) joints += `M0 ${f(Y(y))}H${w}`;
  s += `<path d="${joints}" stroke="${MARBLE.shadow}" stroke-width="${f(1 * kx)}" opacity=".35"/>`;
  // mouldings round each arch, with a keystone
  for (const op of openings) {
    const r = op.hw * kx;
    const spring = Y(op.top) + r;
    const x = X(op.o);
    const band = (grow: number) => `M${f(x - r - grow)} ${f(spring)}A${f(r + grow)} ${f(r + grow)} 0 0 1 ${f(x + r + grow)} ${f(spring)}`;
    s += `<path d="${band(3 * kx)}" fill="none" stroke="${MARBLE.deep}" stroke-width="${f(5 * kx)}" opacity=".55"/>`;
    s += `<path d="${band(10 * kx)}" fill="none" stroke="${MARBLE.hi}" stroke-width="${f(9 * kx)}"/>`;
    s += `<path d="${band(15 * kx)}" fill="none" stroke="${MARBLE.shadow}" stroke-width="${f(1.6 * kx)}"/>`;
    const kw = 13 * kx;
    const ktop = Y(op.top) - 22 * kx;
    s += `<path d="M${f(x - kw * 0.7)} ${f(Y(op.top) + 2)}L${f(x - kw)} ${f(ktop)}H${f(x + kw)}L${f(x + kw * 0.7)} ${f(Y(op.top) + 2)}Z" fill="${MARBLE.hi}" stroke="${MARBLE.shadow}" stroke-width="${f(1.2 * kx)}"/>`;
    // the shadow inside the arch's soffit
    s += `<path d="${archPath(op.o, op.hw, op.top)}" fill="none" stroke="#1a0204" stroke-width="${f(9 * kx)}" opacity=".5"/>`;
  }
  // columns between the arches
  const cols = [-124, 124, -298, 298, -440, 440];
  for (const o of cols) {
    const cwid = (Math.abs(o) > 400 ? 30 : Math.abs(o) > 200 ? 28 : 36) * kx;
    const x = X(o);
    const capY = Y(84);
    const baseY = h - 26 * ky;
    s += `<rect x="${f(x - cwid / 2)}" y="${f(capY)}" width="${f(cwid)}" height="${f(baseY - capY)}" fill="url(#${uid}col)"/>`;
    let flutes = "";
    for (const k of [-0.3, -0.1, 0.1, 0.3]) flutes += `M${f(x + cwid * k)} ${f(capY + 14 * ky)}V${f(baseY - 6 * ky)}`;
    s += `<path d="${flutes}" stroke="${MARBLE.shadow}" stroke-width="${f(1.4 * kx)}" opacity=".55"/>`;
    // Ionic capital: an abacus over two volutes
    const vr = cwid * 0.28;
    s += `<rect x="${f(x - cwid * 0.85)}" y="${f(capY - 6 * ky)}" width="${f(cwid * 1.7)}" height="${f(7 * ky)}" fill="${MARBLE.hi}" stroke="${MARBLE.shadow}" stroke-width="${f(kx)}"/>`;
    s += `<path d="M${f(x - cwid * 0.62)} ${f(capY + 4 * ky)}H${f(x + cwid * 0.62)}" stroke="${MARBLE.shadow}" stroke-width="${f(5 * ky)}"/>`;
    for (const side of [-1, 1]) {
      const vx = x + side * cwid * 0.58;
      const vy = capY + 6 * ky;
      s += `<circle cx="${f(vx)}" cy="${f(vy)}" r="${f(vr)}" fill="${MARBLE.body}" stroke="${MARBLE.shadow}" stroke-width="${f(1.4 * kx)}"/><circle cx="${f(vx)}" cy="${f(vy)}" r="${f(vr * 0.35)}" fill="${MARBLE.shadow}"/>`;
    }
    // base: torus and plinth
    s += `<rect x="${f(x - cwid * 0.68)}" y="${f(baseY)}" width="${f(cwid * 1.36)}" height="${f(8 * ky)}" rx="${f(4 * ky)}" fill="${MARBLE.hi}" stroke="${MARBLE.shadow}" stroke-width="${f(kx)}"/>`;
    s += `<rect x="${f(x - cwid * 0.78)}" y="${f(baseY + 8 * ky)}" width="${f(cwid * 1.56)}" height="${f(18 * ky)}" fill="${MARBLE.body}" stroke="${MARBLE.shadow}" stroke-width="${f(kx)}"/>`;
  }
  // the entablature: cornice, dentils, frieze and architrave
  s += `<rect x="0" y="0" width="${w}" height="${f(Y(72))}" fill="url(#${uid}m)"/>`;
  s += `<rect x="0" y="${f(Y(0))}" width="${w}" height="${f(Y(16))}" fill="${MARBLE.hi}"/>`;
  s += `<path d="M0 ${f(Y(16))}H${w}" stroke="${MARBLE.deep}" stroke-width="${f(3 * ky)}" opacity=".6"/>`;
  let dentils = "";
  for (let x = 4 * kx; x < w; x += 15 * kx) dentils += `<rect x="${f(x)}" y="${f(Y(20))}" width="${f(8 * kx)}" height="${f(Y(11))}"/>`;
  s += `<g fill="${MARBLE.hi}" stroke="${MARBLE.shadow}" stroke-width="${f(0.8 * kx)}">${dentils}</g>`;
  s += `<rect x="0" y="${f(Y(34))}" width="${w}" height="${f(Y(14))}" fill="url(#${uid}sh)"/>`;
  s += `<path d="M0 ${f(Y(54))}H${w}M0 ${f(Y(63))}H${w}" stroke="${MARBLE.shadow}" stroke-width="${f(1.4 * ky)}"/>`;
  s += `<path d="M0 ${f(Y(72))}H${w}" stroke="${MARBLE.deep}" stroke-width="${f(2.4 * ky)}" opacity=".6"/>`;
  // a shadow cast down the wall by the cornice, and candlelight rising from below
  s += `<rect x="0" y="${f(Y(72))}" width="${w}" height="${f(Y(40))}" fill="url(#${uid}sh)"/>`;
  s += `<rect x="0" y="${f(h * 0.35)}" width="${w}" height="${f(h * 0.65)}" fill="url(#${uid}warm)"/>`;
  return s;
};

// ---------------------------------------------------------------- the staircase

/**
 * A grand staircase seen from its foot: stone steps narrowing into the distance, a velvet runner up the
 * middle with gold stair rods, marble balustrades and pillar candles along both sides (p.n steps).
 */
export const stairs = ({ w, h, cs, p, uid }: OrnArgs) => {
  const plan = stairPlan(w, h, p.n ?? 12, p.seed ?? 17);
  const { cx, steps, half, carpet, near } = plan;
  const v = velvetOf(cs);
  let s = `<defs>${lightDefs(uid)}` +
    `<linearGradient id="${uid}t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3d1013"/><stop offset=".5" stop-color="#7a3a35"/><stop offset="1" stop-color="#3d1013"/></linearGradient>` +
    `<linearGradient id="${uid}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1e0507"/><stop offset=".5" stop-color="#4a1618"/><stop offset="1" stop-color="#1e0507"/></linearGradient>` +
    `<linearGradient id="${uid}ct" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${v.mid}"/><stop offset=".5" stop-color="${v.light}"/><stop offset="1" stop-color="${v.mid}"/></linearGradient>` +
    `<linearGradient id="${uid}rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${MARBLE.hi}"/><stop offset=".6" stop-color="${MARBLE.body}"/><stop offset="1" stop-color="${MARBLE.shadow}"/></linearGradient>` +
    `<linearGradient id="${uid}post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${MARBLE.shadow}"/><stop offset=".35" stop-color="${MARBLE.hi}"/><stop offset="1" stop-color="${MARBLE.deep}"/></linearGradient>` +
    `<radialGradient id="${uid}pool"><stop offset="0" stop-color="#ffb04a" stop-opacity=".55"/><stop offset=".5" stop-color="#ff8a3a" stop-opacity=".16"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>` +
    `</defs>`;
  const quad = (y0: number, y1: number, a: (y: number) => number) =>
    `M${f(cx - a(y0))} ${f(y0)}H${f(cx + a(y0))}L${f(cx + a(y1))} ${f(y1)}H${f(cx - a(y1))}Z`;
  for (const st of steps) {
    s += `<path d="${quad(st.y0, st.tread, half)}" fill="url(#${uid}t)"/>`;
    s += `<path d="${quad(st.tread, st.y1, half)}" fill="url(#${uid}r)"/>`;
    s += `<path d="M${f(cx - half(st.y0))} ${f(st.y0)}H${f(cx + half(st.y0))}" stroke="#c8796c" stroke-width="${f(1.6 * near(st.y0))}" opacity=".75"/>`;
    // the runner, lit along its middle, with a gold rod where each tread meets its riser
    s += `<path d="${quad(st.y0, st.tread, carpet)}" fill="url(#${uid}ct)"/>`;
    s += `<path d="${quad(st.tread, st.y1, carpet)}" fill="${v.dark}"/>`;
    s += `<path d="${quad(st.tread, st.y1, carpet)}" fill="url(#${uid}ct)" opacity=".45"/>`;
    s += `<path d="M${f(cx - carpet(st.tread) - 3)} ${f(st.tread)}H${f(cx + carpet(st.tread) + 3)}" stroke="#e9c46a" stroke-width="${f(2.4 * near(st.tread))}"/>`;
  }
  // warm pools of light on the stone around each candle
  for (const c of plan.candles) s += `<ellipse cx="${f(c.x)}" cy="${f(c.y)}" rx="${f(c.w * 3.4)}" ry="${f(c.w * 1.3)}" fill="url(#${uid}pool)"/>`;
  // balustrades down both sides: a rail on vase-shaped balusters, ending in a newel post at the foot
  for (const side of [-1, 1]) {
    const edge = (y: number) => cx + side * half(y);
    const railH = (y: number) => 66 * near(y);
    const railW = (y: number) => 13 * near(y);
    let balusters = "";
    for (let i = 0; i < steps.length; i++) {
      const y = steps[i].tread;
      const x = edge(y) - side * 3 * near(y);
      const bh = railH(y) - railW(y);
      const bw = 6.5 * near(y);
      balusters += `<path d="M${f(x - bw * 0.4)} ${f(y)}C${f(x - bw * 1.1)} ${f(y - bh * 0.35)} ${f(x - bw * 0.3)} ${f(y - bh * 0.7)} ${f(x - bw * 0.35)} ${f(y - bh)}H${f(x + bw * 0.35)}C${f(x + bw * 0.3)} ${f(y - bh * 0.7)} ${f(x + bw * 1.1)} ${f(y - bh * 0.35)} ${f(x + bw * 0.4)} ${f(y)}Z"/>`;
    }
    s += `<g fill="url(#${uid}post)" stroke="${MARBLE.shadow}" stroke-width=".8">${balusters}</g>`;
    const y0 = 0;
    const y1 = h;
    const top = (y: number) => y - railH(y);
    s += `<path d="M${f(edge(y0))} ${f(top(y0))}L${f(edge(y1))} ${f(top(y1))}L${f(edge(y1))} ${f(top(y1) + railW(y1))}L${f(edge(y0))} ${f(top(y0) + railW(y0))}Z" fill="url(#${uid}rail)" stroke="${MARBLE.shadow}" stroke-width="1"/>`;
    // newel posts: a pedestal at the foot and a smaller one at the head of the flight
    const post = (y: number, k: number) => {
      const pw = 46 * k;
      const ph = 112 * k;
      const x = edge(y) + side * pw * 0.1;
      return (
        `<rect x="${f(x - pw / 2)}" y="${f(y - ph)}" width="${f(pw)}" height="${f(ph)}" fill="url(#${uid}post)" stroke="${MARBLE.shadow}" stroke-width="1"/>` +
        `<rect x="${f(x - pw * 0.62)}" y="${f(y - ph - 10 * k)}" width="${f(pw * 1.24)}" height="${f(12 * k)}" fill="${MARBLE.hi}" stroke="${MARBLE.shadow}" stroke-width="1"/>` +
        `<rect x="${f(x - pw * 0.34)}" y="${f(y - ph * 0.72)}" width="${f(pw * 0.68)}" height="${f(ph * 0.5)}" fill="none" stroke="${MARBLE.shadow}" stroke-width="${f(1.4 * k)}" opacity=".7"/>`
      );
    };
    s += post(0, near(0)) + post(h, 1);
  }
  // candles, far ones first, each with its flame
  for (const c of plan.candles) s += candle(c.x, c.y, c.h, c.w, uid, c.h > 45 ? 1 : 0);
  for (const [x, y, size] of plan.flames) s += flame(x, y, size, uid, 3);
  return s;
};

// ---------------------------------------------------------------- roses

/**
 * One rose (radius 50, centred on 0,0) and a leaf, defined once and placed many times. The rose is a
 * spiral of petals, each a disc lit at its rim and shaded towards its heart, laid smaller and turning
 * on top of the last, so only their curled edges show, over a ring of open outer petals.
 */
function roseDefs(uid: string, c: string, c2: string, c3: string): string {
  const outer = "M0 0C30 -4 48 -26 38 -46C28 -60 -28 -60 -38 -46C-48 -26 -30 -4 0 0Z";
  let ring = "";
  for (let i = 0; i < 6; i++) ring += `<path d="${outer}" transform="rotate(${i * 60 + 12}) scale(${i % 2 ? 0.98 : 1.04})" fill="url(#${uid}po)"/>`;
  let spiral = "";
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const rad = 41 * (1 - 0.8 * t);
    const off = 8 * (1 - 0.45 * t);
    const a = (i * 137.5 * Math.PI) / 180;
    const x = f(Math.cos(a) * off);
    const y = f(Math.sin(a) * off);
    spiral += `<circle cx="${f(x + 1.5)}" cy="${f(y + 2.5)}" r="${f(rad)}" fill="#1a0103" opacity=".35"/>`;
    spiral += `<circle cx="${x}" cy="${y}" r="${f(rad)}" fill="url(#${uid}pc)"/>`;
  }
  return (
    `<radialGradient id="${uid}pc"><stop offset=".45" stop-color="${c2}"/><stop offset=".82" stop-color="${c}"/><stop offset=".96" stop-color="${c3}"/><stop offset="1" stop-color="${c3}"/></radialGradient>` +
    `<radialGradient id="${uid}po" cx=".5" cy="1" r="1" fx=".5" fy="1"><stop offset=".1" stop-color="${c2}"/><stop offset=".75" stop-color="${c}"/><stop offset="1" stop-color="${c3}"/></radialGradient>` +
    `<linearGradient id="${uid}lf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f5a28"/><stop offset="1" stop-color="#11260f"/></linearGradient>` +
    `<g id="${uid}R">${ring}${spiral}` +
    `<path d="M-3 -3C4 -6 7 2 1 5C-6 7 -8 -2 -2 -6" fill="none" stroke="#1f0104" stroke-width="2.6" stroke-linecap="round" opacity=".8"/></g>` +
    `<g id="${uid}L"><path d="M0 0C14 -10 18 -34 0 -56C-18 -34 -14 -10 0 0Z" fill="url(#${uid}lf)"/><path d="M0 -2V-50" stroke="#4c7a3f" stroke-width="2" opacity=".7"/></g>`
  );
}

/**
 * A bank of roses with a few leaves: p.rows rows from the back (top, smaller, in shade) to the front
 * (bottom, larger), p.min and p.max the roses' radius, p.lean raising the bank towards its left edge
 * (flip it for the right). c is the petals, c2 their shadow, c3 the light on their edges.
 */
export const roses = ({ w, h, c, c2, c3, p, uid }: OrnArgs) => {
  const r = rng(p.seed ?? 21);
  const rmin = p.min ?? 22;
  const rmax = p.max ?? 46;
  const lean = p.lean ?? 0;
  // rows from the back (top) to the front (bottom), close enough that every rose overlaps the row behind
  const yBack = rmin * 0.9;
  const yFront = h - rmax * 0.55;
  const rows = p.rows ?? Math.max(2, Math.ceil((yFront - yBack) / (((rmin + rmax) / 2) * 0.95)) + 1);
  // rows further back sit in shade: each darker than the one in front of it
  const shadeDefs = Array.from({ length: rows - 1 }, (_, j) => {
    const k = f((0.45 + (0.45 * j) / Math.max(1, rows - 1)) * 100) / 100;
    return `<filter id="${uid}d${j}"><feColorMatrix type="matrix" values="${k} 0 0 0 0 0 ${k} 0 0 0 0 0 ${k} 0 0 0 0 0 1 0"/></filter>`;
  }).join("");
  let s = `<defs>${roseDefs(uid, c, c2, c3)}${shadeDefs}</defs>`;
  for (let j = 0; j < rows; j++) {
    const t = rows === 1 ? 1 : j / (rows - 1);
    const rad = rmin + (rmax - rmin) * t;
    const baseY = yBack + (yFront - yBack) * t;
    const n = Math.ceil(w / (rad * 1.55)) + 1;
    const cell = w / n;
    let leaves = "";
    let heads = "";
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 + (j % 2 ? 0.5 : 0) + (r() - 0.5) * 0.45) * cell - cell * 0.25;
      // with a lean, the bank rises towards the left edge and thins out to the right
      const rise = lean * Math.max(0, 1 - x / w);
      if (lean && j < rows - 1 && r() > 0.25 + rise * 1.1) continue;
      const y = baseY - rise * (h - rmax) * 0.9 * (1 - t * 0.6) + (r() - 0.5) * rad * 0.35;
      const k = (rad / 50) * (0.85 + r() * 0.3);
      if (r() < 0.6)
        leaves += `<use href="#${uid}L" transform="translate(${f(x + (r() - 0.5) * rad * 1.2)} ${f(y + rad * 0.2)}) rotate(${f((r() - 0.5) * 200)}) scale(${f(k * 1.15)})"/>`;
      heads += `<use href="#${uid}R" transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 360)}) scale(${f(k)} ${f(k * (0.78 + r() * 0.22))})"/>`;
    }
    s += j < rows - 1 ? `<g filter="url(#${uid}d${j})">${leaves}${heads}</g>` : leaves + heads;
  }
  return s;
};
