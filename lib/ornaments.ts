/**
 * The ornament library: decorations drawn in code, so every template (and later the editor) can place
 * them at any size and in any colour, and they stay sharp on every screen. Each ornament draws itself
 * into a box w × h (artboard units, see lib/doc.ts) and returns SVG markup.
 *
 * c, c2, c3 are its colours (already resolved: a CSS colour or a gradient url), cs a palette for the
 * many-coloured ones (confetti, balloons, gulal), p its own settings, uid a prefix for any gradient
 * or pattern it defines, and seed makes its scattered pieces fall the same way every time.
 */
import { arcade, candelabra, chandelier, drape, festoon, roses, stairs, velvet } from "./hall";
export type OrnArgs = { w: number; h: number; c: string; c2: string; c3: string; cs: string[]; p: Record<string, number>; uid: string };
type Orn = (a: OrnArgs) => string;

// ---------------------------------------------------------------- helpers

const f = (n: number) => Math.round(n * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [f(cx + r * Math.cos(rad(deg))), f(cy + r * Math.sin(rad(deg)))];

/** Repeatable pseudo-random numbers, so scattered pieces land in the same places on every render. */
function rng(seed: number) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A petal or leaf pointing up from (0,0): length l, width wd; sharp gives a pointed tip. */
const petal = (l: number, wd: number, sharp = 0.5) =>
  `M0 0C${f(wd * 0.62)} ${f(-l * 0.18)} ${f(wd * sharp)} ${f(-l * 0.72)} 0 ${f(-l)}C${f(-wd * sharp)} ${f(-l * 0.72)} ${f(-wd * 0.62)} ${f(-l * 0.18)} 0 0Z`;

/** A four-pointed sparkle centred on (x, y). */
const sparkle = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${f(x)} ${f(y - r)}Q${f(x + r * 0.12)} ${f(y - r * 0.12)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.12)} ${f(y + r * 0.12)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.12)} ${f(y + r * 0.12)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.12)} ${f(y - r * 0.12)} ${f(x)} ${f(y - r)}Z" fill="${fill}"/>`;

/** A star with n points. */
const starPts = (cx: number, cy: number, ro: number, ri: number, n: number, rot = -90) =>
  Array.from({ length: n * 2 }, (_, i) => polar(cx, cy, i % 2 ? ri : ro, rot + (i * 180) / n).join(",")).join(" ");

/** A marigold seen from above: a ruffled disc in two shades. */
function marigold(cx: number, cy: number, r: number, c: string, c2: string): string {
  let s = "";
  for (let i = 0; i < 14; i++) {
    const [x, y] = polar(cx, cy, r * 0.78, i * (360 / 14));
    s += `<circle cx="${x}" cy="${y}" r="${f(r * 0.34)}"/>`;
  }
  let inner = "";
  for (let i = 0; i < 9; i++) {
    const [x, y] = polar(cx, cy, r * 0.46, 20 + i * 40);
    inner += `<circle cx="${x}" cy="${y}" r="${f(r * 0.26)}"/>`;
  }
  return `<g fill="${c}">${s}<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.8)}"/></g><g fill="${c2}" opacity=".55">${inner}</g><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.22)}" fill="${c2}"/>`;
}

/**
 * Marigolds drawn once and placed many times: a garland has dozens, and each flower is two dozen
 * shapes. flower() places one (each colour pair is drawn once); defs() returns the drawings.
 */
function garland(uid: string) {
  const ids = new Map<string, string>();
  let defs = "";
  const flower = (x: number, y: number, r: number, c: string, c2: string) => {
    const key = `${c}|${c2}`;
    let id = ids.get(key);
    if (!id) {
      id = `${uid}-f${ids.size}`;
      ids.set(key, id);
      defs += `<g id="${id}">${marigold(0, 0, 20, c, c2)}</g>`;
    }
    return `<use href="#${id}" transform="translate(${f(x)} ${f(y)}) scale(${(r / 20).toFixed(3)})"/>`;
  };
  return { flower, defs: () => (defs ? `<defs>${defs}</defs>` : "") };
}

/** A mango leaf hanging from (x, y), tilted by deg. */
const mangoLeaf = (x: number, y: number, l: number, deg: number, c: string, vein: string) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(180 + deg)})"><path d="${petal(l, l * 0.34, 0.42)}" fill="${c}"/><path d="M0 0L0 ${f(-l * 0.9)}" stroke="${vein}" stroke-width="${f(Math.max(1, l * 0.025))}" opacity=".45"/></g>`;

/** A small temple bell: top ring at (x, y), size s (height). */
function bell(x: number, y: number, s: number, c: string): string {
  const w = s * 0.78;
  return (
    `<g transform="translate(${f(x)} ${f(y)})" fill="${c}">` +
    `<circle cx="0" cy="${f(s * 0.06)}" r="${f(s * 0.06)}" fill="none" stroke="${c}" stroke-width="${f(s * 0.03)}"/>` +
    `<path d="M${f(-w * 0.2)} ${f(s * 0.16)}C${f(-w * 0.3)} ${f(s * 0.36)} ${f(-w * 0.34)} ${f(s * 0.62)} ${f(-w / 2)} ${f(s * 0.82)}H${f(w / 2)}C${f(w * 0.34)} ${f(s * 0.62)} ${f(w * 0.3)} ${f(s * 0.36)} ${f(w * 0.2)} ${f(s * 0.16)}Z"/>` +
    `<rect x="${f(-w * 0.55)}" y="${f(s * 0.8)}" width="${f(w * 1.1)}" height="${f(s * 0.07)}" rx="${f(s * 0.03)}"/>` +
    `<circle cx="0" cy="${f(s * 0.95)}" r="${f(s * 0.07)}"/>` +
    `</g>`
  );
}

/** A gradient that fades one colour out to nothing, for glows. */
const glowDef = (id: string, c: string, o = 0.85) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".45" stop-color="${c}" stop-opacity="${f(o * 0.35)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

/**
 * Seeded positions in a box, keeping clear of a centred ellipse (hole = share of the box), or, with band,
 * kept to two side strips that share of the width wide, clear of a centred column of text.
 */
function scatter(n: number, w: number, h: number, seed: number, hole = 0, margin = 0, band = 0): [number, number, number][] {
  const r = rng(seed);
  const out: [number, number, number][] = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 30) {
    const u = r();
    const x = band > 0
      ? (u < 0.5 ? margin + u * 2 * (w * band - margin) : w - margin - (u - 0.5) * 2 * (w * band - margin))
      : margin + u * (w - 2 * margin);
    const y = margin + r() * (h - 2 * margin);
    if (hole > 0) {
      const dx = (x - w / 2) / ((w / 2) * hole);
      const dy = (y - h / 2) / ((h / 2) * hole);
      if (dx * dx + dy * dy < 1) continue;
    }
    out.push([f(x), f(y), r()]);
  }
  return out;
}

const pick = (cs: string[], i: number, fallback: string) => (cs.length ? cs[i % cs.length] : fallback);

// ---------------------------------------------------------------- frames and structure

/** A rectangular frame: one line, or two (p.double), with concave corners on the inner one (p.notch). */
const frame: Orn = ({ w, h, c, p }) => {
  const sw = p.sw ?? 3;
  const gap = p.gap ?? 16;
  const r = p.r ?? 0;
  let s = `<rect x="${f(sw / 2)}" y="${f(sw / 2)}" width="${f(w - sw)}" height="${f(h - sw)}" rx="${r}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
  if (p.double ?? 1) {
    const x = gap;
    const y = gap;
    const x2 = w - gap;
    const y2 = h - gap;
    const n = p.notch ?? 0;
    const isw = f(sw * (p.inner ?? 0.45));
    s += n
      ? `<path d="M${x + n} ${y}H${x2 - n}A${n} ${n} 0 0 0 ${x2} ${y + n}V${y2 - n}A${n} ${n} 0 0 0 ${x2 - n} ${y2}H${x + n}A${n} ${n} 0 0 0 ${x} ${y2 - n}V${y + n}A${n} ${n} 0 0 0 ${x + n} ${y}Z" fill="none" stroke="${c}" stroke-width="${isw}"/>`
      : `<rect x="${x}" y="${y}" width="${f(x2 - x)}" height="${f(y2 - y)}" rx="${Math.max(0, r - gap)}" fill="none" stroke="${c}" stroke-width="${isw}"/>`;
  }
  return s;
};

/** One corner flourish in an s × s square at the top left; corners() mirrors it to all four. */
function cornerArt(s: number, style: number, c: string, c2: string): string {
  if (style === 1) {
    // scrolls running along both edges, curling at their ends
    const sw = f(s * 0.022);
    const scroll = `M${f(s * 0.08)} ${f(s * 0.08)}C${f(s * 0.45)} ${f(s * 0.02)} ${f(s * 0.7)} ${f(s * 0.12)} ${f(s * 0.86)} ${f(s * 0.08)}C${f(s * 0.98)} ${f(s * 0.05)} ${f(s * 0.98)} ${f(s * 0.2)} ${f(s * 0.88)} ${f(s * 0.21)}C${f(s * 0.8)} ${f(s * 0.22)} ${f(s * 0.79)} ${f(s * 0.13)} ${f(s * 0.86)} ${f(s * 0.13)}`;
    const mirror = `<path d="${scroll}" transform="matrix(0 1 1 0 0 0)"/>`;
    return (
      `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"><path d="${scroll}"/>${mirror}` +
      `<path d="M${f(s * 0.08)} ${f(s * 0.08)}C${f(s * 0.3)} ${f(s * 0.18)} ${f(s * 0.34)} ${f(s * 0.34)} ${f(s * 0.28)} ${f(s * 0.44)}"/>` +
      `<path d="M${f(s * 0.08)} ${f(s * 0.08)}C${f(s * 0.18)} ${f(s * 0.3)} ${f(s * 0.34)} ${f(s * 0.34)} ${f(s * 0.44)} ${f(s * 0.28)}"/></g>` +
      `<g transform="translate(${f(s * 0.17)} ${f(s * 0.17)}) rotate(-45)" fill="${c2}"><path d="${petal(s * 0.2, s * 0.1)}"/></g>` +
      `<circle cx="${f(s * 0.08)}" cy="${f(s * 0.08)}" r="${f(s * 0.035)}" fill="${c}"/>`
    );
  }
  if (style === 2) {
    // art deco: stepped lines
    const sw = f(s * 0.018);
    const steps = [0.06, 0.16, 0.26];
    return (
      `<g fill="none" stroke="${c}" stroke-width="${sw}">` +
      steps.map((t, i) => `<path d="M${f(s * t)} ${f(s * (0.95 - i * 0.12))}V${f(s * t)}H${f(s * (0.95 - i * 0.12))}"/>`).join("") +
      `</g><path d="M${f(s * 0.36)} ${f(s * 0.36)}l${f(s * 0.07)} ${f(-s * 0.07)} ${f(s * 0.07)} ${f(s * 0.07)} ${f(-s * 0.07)} ${f(s * 0.07)}Z" fill="${c}" transform="translate(${f(-s * 0.07)} 0)"/>`
    );
  }
  // style 0: a quarter mandala growing from the corner
  const sw = f(s * 0.014);
  let petals = "";
  for (let i = 0; i < 6; i++) {
    const deg = 7.5 + i * 15;
    petals += `<path d="${petal(s * 0.3, s * 0.11)}" transform="translate(0 0) rotate(${f(deg + 90)}) translate(0 ${f(-s * 0.36)})" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
  }
  let dots = "";
  for (let i = 0; i < 7; i++) {
    const [x, y] = polar(0, 0, s * 0.78, i * 15);
    dots += `<circle cx="${x}" cy="${y}" r="${f(s * 0.018)}"/>`;
  }
  let small = "";
  for (let i = 0; i < 4; i++) small += `<path d="${petal(s * 0.12, s * 0.07)}" transform="rotate(${f(101.25 + i * 22.5)}) translate(0 ${f(-s * 0.14)})"/>`;
  return (
    `<g fill="none" stroke="${c}" stroke-width="${sw}"><path d="M${f(s * 0.32)} 0A${f(s * 0.32)} ${f(s * 0.32)} 0 0 1 0 ${f(s * 0.32)}"/>` +
    `<path d="M${f(s * 0.36)} 0A${f(s * 0.36)} ${f(s * 0.36)} 0 0 1 0 ${f(s * 0.36)}"/></g>` +
    `<path d="M${f(s * 0.12)} 0A${f(s * 0.12)} ${f(s * 0.12)} 0 0 1 0 ${f(s * 0.12)}L0 0Z" fill="${c}"/>` +
    petals +
    `<g fill="${c2}">${small}</g>` +
    `<g fill="${c}">${dots}</g>`
  );
}

/** The same flourish in the corners of the box (p.s its size, p.style 0 mandala, 1 scrolls, 2 deco; p.top or p.bottom 0 leaves those out). */
const corners: Orn = ({ w, h, c, c2, p }) => {
  const s = p.s ?? 150;
  const art = cornerArt(s, p.style ?? 0, c, c2);
  return (
    (p.top === 0 ? "" : `<g>${art}</g><g transform="translate(${w} 0) scale(-1 1)">${art}</g>`) +
    (p.bottom === 0 ? "" : `<g transform="translate(0 ${h}) scale(1 -1)">${art}</g><g transform="translate(${w} ${h}) scale(-1 -1)">${art}</g>`)
  );
};

/** A horizontal rule with a centrepiece: p.style 0 lotus, 1 diamond, 2 deco, 3 dots. */
const divider: Orn = ({ w, h, c, c2, p }) => {
  const cy = h / 2;
  const cx = w / 2;
  const gap = p.gap ?? h * 0.9;
  const sw = p.sw ?? Math.max(1.5, h * 0.05);
  const wedge = (x1: number, x2: number) =>
    `<path d="M${f(x1)} ${f(cy)}L${f(x2)} ${f(cy - sw)}L${f(x2)} ${f(cy + sw)}Z" fill="${c}"/>`;
  let mid = "";
  const st = p.style ?? 0;
  if (st === 0) {
    mid =
      `<g transform="translate(${f(cx)} ${f(cy + h * 0.32)})" fill="${c2}">` +
      [-55, -28, 0, 28, 55].map((d, i) => `<path d="${petal(h * (i === 2 ? 0.7 : 0.52), h * 0.26)}" transform="rotate(${d})" ${i === 2 ? `fill="${c}"` : ""}/>`).join("") +
      `</g>`;
  } else if (st === 1) {
    mid = `<path d="M${f(cx)} ${f(cy - h * 0.38)}L${f(cx + h * 0.3)} ${f(cy)}L${f(cx)} ${f(cy + h * 0.38)}L${f(cx - h * 0.3)} ${f(cy)}Z" fill="${c}"/>` +
      `<circle cx="${f(cx - h * 0.55)}" cy="${f(cy)}" r="${f(h * 0.08)}" fill="${c}"/><circle cx="${f(cx + h * 0.55)}" cy="${f(cy)}" r="${f(h * 0.08)}" fill="${c}"/>`;
  } else if (st === 2) {
    mid = `<g fill="none" stroke="${c}" stroke-width="${f(sw * 0.8)}"><path d="M${f(cx - h * 0.42)} ${f(cy)}L${f(cx)} ${f(cy - h * 0.42)}L${f(cx + h * 0.42)} ${f(cy)}L${f(cx)} ${f(cy + h * 0.42)}Z"/>` +
      `<path d="M${f(cx - h * 0.24)} ${f(cy)}L${f(cx)} ${f(cy - h * 0.24)}L${f(cx + h * 0.24)} ${f(cy)}L${f(cx)} ${f(cy + h * 0.24)}Z" fill="${c}"/></g>`;
  } else {
    mid = [-1, 0, 1].map((k) => `<circle cx="${f(cx + k * h * 0.4)}" cy="${f(cy)}" r="${f(h * (k ? 0.08 : 0.13))}" fill="${c}"/>`).join("");
  }
  return wedge(0, cx - gap) + wedge(w, cx + gap) + mid;
};

/** A round-topped arch (a doorway): one line or two. */
const archsimple: Orn = ({ w, h, c, p }) => {
  const sw = p.sw ?? 2;
  const r = w / 2;
  const line = (i: number) => `<path d="M${i} ${h}V${f(r)}A${f(r - i)} ${f(r - i)} 0 0 1 ${f(w - i)} ${f(r)}V${h}" fill="none" stroke="${c}" stroke-width="${i ? f(sw * 0.5) : sw}"/>`;
  return line(sw / 2) + (p.double ? line(p.gap ?? 18) : "");
};

/** A pointed Mughal arch with cusped inner edge and a finial: the frame of a jharokha. */
const arch: Orn = ({ w, h, c, c2, p }) => {
  const sw = p.sw ?? 3;
  const gap = p.gap ?? 22;
  const R = w * 0.72;
  const apex = (ww: number) => Math.sqrt(R * R - (R - ww / 2) ** 2);
  const top = p.top ?? 60; // room for the finial
  const spring = top + apex(w);
  const outer = `M0 ${h}V${f(spring)}A${f(R)} ${f(R)} 0 0 1 ${f(w / 2)} ${top}A${f(R)} ${f(R)} 0 0 1 ${w} ${f(spring)}V${h}`;
  // inner line, then cusps (small scallops) along its curved part
  const iw = w - 2 * gap;
  const iR = R - gap;
  const iApex = Math.sqrt(iR * iR - (iR - iw / 2) ** 2);
  const iTop = top + gap * 1.1;
  const iSpring = iTop + iApex;
  const inner = `M${gap} ${h}V${f(iSpring)}A${f(iR)} ${f(iR)} 0 0 1 ${f(w / 2)} ${f(iTop)}A${f(iR)} ${f(iR)} 0 0 1 ${f(w - gap)} ${f(iSpring)}V${h}`;
  // points along the inner curve (left half, then mirrored)
  const n = p.cusps ?? 5;
  const lcx = gap + iR;
  // the left curve runs from 180° (its springing point) to the apex, both seen from the centre of its circle
  const aApex = (Math.atan2(iTop - iSpring, w / 2 - lcx) * 180) / Math.PI + 360;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push(polar(lcx, iSpring, iR, 180 + ((aApex - 180) * i) / n));
  const cg = gap * 0.9;
  const cusp = (from: [number, number], to: [number, number]) => {
    const chord = Math.hypot(to[0] - from[0], to[1] - from[1]);
    // each lobe bulges out towards the arch line, so the points between lobes jut into the opening
    return `A${f(chord * 0.56)} ${f(chord * 0.56)} 0 0 1 ${to[0]} ${to[1]}`;
  };
  const shift = (q: [number, number]): [number, number] => {
    const dx = q[0] - lcx;
    const dy = q[1] - iSpring;
    const len = Math.hypot(dx, dy);
    return [f(q[0] - (dx / len) * cg), f(q[1] - (dy / len) * cg)];
  };
  const left = pts.map(shift);
  const right = left.map(([x, y]) => [f(w - x), y] as [number, number]).reverse();
  let cusps = `M${left[0][0]} ${left[0][1]}`;
  for (let i = 1; i < left.length; i++) cusps += cusp(left[i - 1], left[i]);
  for (let i = 1; i < right.length; i++) cusps += cusp(right[i - 1], right[i]);
  // finial: a small dome, a bead and a point
  const fx = w / 2;
  const finial =
    `<path d="M${f(fx - 16)} ${top}Q${f(fx - 16)} ${f(top - 22)} ${fx} ${f(top - 26)}Q${f(fx + 16)} ${f(top - 22)} ${f(fx + 16)} ${top}Z" fill="${c}"/>` +
    `<circle cx="${fx}" cy="${f(top - 34)}" r="6" fill="${c}"/><path d="M${fx} ${f(top - 58)}L${f(fx + 4)} ${f(top - 40)}H${f(fx - 4)}Z" fill="${c}"/>`;
  return (
    `<path d="${outer}" fill="none" stroke="${c}" stroke-width="${sw}"/>` +
    `<path d="${inner}" fill="none" stroke="${c}" stroke-width="${f(sw * 0.45)}"/>` +
    `<path d="${cusps}" fill="none" stroke="${c2}" stroke-width="${f(sw * 0.6)}"/>` +
    finial
  );
};

/** A lattice band of interlocking circles (jali), edged with two lines. */
const jali: Orn = ({ w, h, c, p, uid }) => {
  const s = p.s ?? 56;
  const sw = p.sw ?? 1.6;
  const id = `${uid}-jali`;
  return (
    `<defs><pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse">` +
    `<g fill="none" stroke="${c}" stroke-width="${sw}"><circle cx="0" cy="0" r="${s / 2}"/><circle cx="${s}" cy="0" r="${s / 2}"/><circle cx="0" cy="${s}" r="${s / 2}"/><circle cx="${s}" cy="${s}" r="${s / 2}"/><circle cx="${s / 2}" cy="${s / 2}" r="${s / 2}"/></g>` +
    `</pattern></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#${id})"/>` +
    `<path d="M0 ${f(sw)}H${w}M0 ${f(h - sw)}H${w}" stroke="${c}" stroke-width="${f(sw * 2)}"/>`
  );
};

// ---------------------------------------------------------------- scattered things

/** Sparkles and dots strewn over the box (p.n, p.seed, p.hole keeps a clear oval in the middle). */
const sparkles: Orn = ({ w, h, c, p }) =>
  scatter(p.n ?? 14, w, h, p.seed ?? 7, p.hole ?? 0, 10, p.band ?? 0)
    .map(([x, y, r], i) => (i % 3 === 2 ? `<circle cx="${x}" cy="${y}" r="${f(2 + r * 3)}" fill="${c}" opacity="${f(0.5 + r * 0.5)}"/>` : sparkle(x, y, (p.min ?? 8) + r * ((p.max ?? 22) - (p.min ?? 8)), c)))
    .join("");

/** Tiny foil dots of many sizes, thickest along the box's top and bottom edges (p.edge 1 top only, 2 bottom only). */
const glitter: Orn = ({ w, h, c, p }) => {
  const r = rng(p.seed ?? 3);
  let s = "";
  const n = p.n ?? 120;
  const edge = p.edge ?? 0;
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const t = r();
    const y =
      (edge === 1 ? Math.pow(t, 2.4) : edge === 2 ? 1 - Math.pow(t, 2.4) : t < 0.5 ? Math.pow(t * 2, 2.2) / 2 : 1 - Math.pow((1 - t) * 2, 2.2) / 2) * h;
    const size = 1.2 + Math.pow(r(), 3) * 7;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size)}"/>`;
  }
  return `<g fill="${c}">${s}</g>`;
};

/** Five-pointed stars and twinkles. */
const stars: Orn = ({ w, h, c, p }) =>
  scatter(p.n ?? 12, w, h, p.seed ?? 11, p.hole ?? 0, 12, p.band ?? 0)
    .map(([x, y, r], i) => {
      const size = (p.min ?? 8) + r * ((p.max ?? 20) - (p.min ?? 8));
      return i % 4 === 3 ? sparkle(x, y, size * 0.8, c) : `<polygon points="${starPts(x, y, size, size * 0.45, 5, -90 + r * 30)}" fill="${c}" stroke="${c}" stroke-width="${f(size * 0.12)}" stroke-linejoin="round"/>`;
    })
    .join("");

/** Confetti: strips, dots, triangles and squiggles in the palette. */
const confetti: Orn = ({ w, h, c, cs, p }) =>
  scatter(p.n ?? 40, w, h, p.seed ?? 5, p.hole ?? 0, 6, p.band ?? 0)
    .map(([x, y, r], i) => {
      const col = pick(cs, i, c);
      const s = (p.size ?? 14) * (0.7 + r * 0.6);
      const rot = f(r * 360);
      switch (i % 4) {
        case 0:
          return `<rect x="${f(x - s / 2)}" y="${f(y - s * 0.22)}" width="${f(s)}" height="${f(s * 0.44)}" rx="${f(s * 0.1)}" fill="${col}" transform="rotate(${rot} ${x} ${y})"/>`;
        case 1:
          return `<circle cx="${x}" cy="${y}" r="${f(s * 0.32)}" fill="${col}"/>`;
        case 2:
          return `<polygon points="${f(x)},${f(y - s * 0.45)} ${f(x + s * 0.4)},${f(y + s * 0.3)} ${f(x - s * 0.4)},${f(y + s * 0.3)}" fill="${col}" transform="rotate(${rot} ${x} ${y})"/>`;
        default:
          return `<path d="M${f(x - s * 0.8)} ${f(y)}q${f(s * 0.2)} ${f(-s * 0.4)} ${f(s * 0.4)} 0t${f(s * 0.4)} 0t${f(s * 0.4)} 0t${f(s * 0.4)} 0" fill="none" stroke="${col}" stroke-width="${f(s * 0.16)}" stroke-linecap="round" transform="rotate(${rot} ${x} ${y})"/>`;
      }
    })
    .join("");

/** Bubbles rising: rings with a glint, more and smaller towards the top of the box. */
const bubbles: Orn = ({ w, h, c, p }) => {
  const r = rng(p.seed ?? 31);
  let s = "";
  for (let i = 0; i < (p.n ?? 26); i++) {
    const t = Math.pow(r(), 0.8);
    const y = h * (1 - t);
    const x = w * (0.08 + r() * 0.84);
    const size = (p.max ?? 18) * (1 - t * 0.7) * (0.5 + r() * 0.5);
    s +=
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size)}" fill="none" stroke="${c}" stroke-width="${f(Math.max(1.2, size * 0.12))}"/>` +
      `<path d="M${f(x - size * 0.5)} ${f(y - size * 0.2)}A${f(size * 0.55)} ${f(size * 0.55)} 0 0 1 ${f(x - size * 0.1)} ${f(y - size * 0.55)}" fill="none" stroke="${c}" stroke-width="${f(Math.max(1, size * 0.1))}" stroke-linecap="round" opacity=".8"/>`;
  }
  return s;
};

/** Snowflakes: six arms with small branches. */
const snow: Orn = ({ w, h, c, p }) =>
  scatter(p.n ?? 14, w, h, p.seed ?? 21, p.hole ?? 0, 10, p.band ?? 0)
    .map(([x, y, r]) => {
      const s = (p.min ?? 8) + r * ((p.max ?? 22) - (p.min ?? 8));
      const arm = `<path d="M0 0V${f(-s)}M0 ${f(-s * 0.55)}l${f(s * 0.22)} ${f(-s * 0.2)}M0 ${f(-s * 0.55)}l${f(-s * 0.22)} ${f(-s * 0.2)}"/>`;
      return `<g transform="translate(${x} ${y}) rotate(${f(r * 60)})" stroke="${c}" stroke-width="${f(Math.max(1.2, s * 0.09))}" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300].map((d) => `<g transform="rotate(${d})">${arm}</g>`).join("")}</g>`;
    })
    .join("");

/** Musical notes: single quavers and beamed pairs. */
const music: Orn = ({ w, h, c, p }) =>
  scatter(p.n ?? 8, w, h, p.seed ?? 9, p.hole ?? 0, 20, p.band ?? 0)
    .map(([x, y, r], i) => {
      const s = (p.min ?? 26) + r * ((p.max ?? 48) - (p.min ?? 26));
      const head = (hx: number, hy: number) => `<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(s * 0.2)}" ry="${f(s * 0.14)}" transform="rotate(-22 ${f(hx)} ${f(hy)})"/>`;
      const sw = f(s * 0.06);
      const rot = f((r - 0.5) * 24);
      if (i % 2) {
        return `<g transform="rotate(${rot} ${x} ${y})" fill="${c}">${head(x, y)}<rect x="${f(x + s * 0.15)}" y="${f(y - s * 0.85)}" width="${sw}" height="${f(s * 0.85)}"/>` +
          `<path d="M${f(x + s * 0.15)} ${f(y - s * 0.85)}c${f(s * 0.05)} ${f(s * 0.22)} ${f(s * 0.36)} ${f(s * 0.24)} ${f(s * 0.26)} ${f(s * 0.56)}c${f(s * 0.02)} ${f(-s * 0.22)} ${f(-s * 0.1)} ${f(-s * 0.32)} ${f(-s * 0.26)} ${f(-s * 0.36)}z"/></g>`;
      }
      return `<g transform="rotate(${rot} ${x} ${y})" fill="${c}">${head(x, y)}${head(x + s * 0.55, y - s * 0.12)}` +
        `<rect x="${f(x + s * 0.15)}" y="${f(y - s * 0.85)}" width="${sw}" height="${f(s * 0.85)}"/><rect x="${f(x + s * 0.7)}" y="${f(y - s * 0.97)}" width="${sw}" height="${f(s * 0.85)}"/>` +
        `<path d="M${f(x + s * 0.15)} ${f(y - s * 0.85)}L${f(x + s * 0.76)} ${f(y - s * 0.97)}V${f(y - s * 0.84)}L${f(x + s * 0.15)} ${f(y - s * 0.72)}Z"/></g>`;
    })
    .join("");

/** Mirror work: round mirrors ringed with stitches. */
const mirrors: Orn = ({ w, h, c, c2, p }) =>
  scatter(p.n ?? 10, w, h, p.seed ?? 13, p.hole ?? 0, 16, p.band ?? 0)
    .map(([x, y, r]) => {
      const s = (p.min ?? 10) + r * ((p.max ?? 18) - (p.min ?? 10));
      let st = "";
      for (let i = 0; i < 12; i++) {
        const [a, b] = polar(x, y, s * 1.45, i * 30);
        st += `<circle cx="${a}" cy="${b}" r="${f(s * 0.16)}"/>`;
      }
      return `<circle cx="${x}" cy="${y}" r="${f(s * 1.15)}" fill="none" stroke="${c2}" stroke-width="${f(s * 0.18)}"/><circle cx="${x}" cy="${y}" r="${f(s)}" fill="${c}"/>` +
        `<path d="M${f(x - s * 0.45)} ${f(y - s * 0.2)}q${f(s * 0.3)} ${f(-s * 0.35)} ${f(s * 0.7)} ${f(-s * 0.3)}" stroke="#fff" stroke-width="${f(s * 0.14)}" fill="none" opacity=".7" stroke-linecap="round"/><g fill="${c2}">${st}</g>`;
    })
    .join("");

/** Holi colour: soft clouds of gulal in the palette, with a spray of droplets. */
const gulal: Orn = ({ w, h, cs, c, p, uid }) => {
  const r = rng(p.seed ?? 17);
  const n = p.n ?? 6;
  let defs = "";
  let s = "";
  for (let i = 0; i < n; i++) {
    const col = pick(cs, i, c);
    const id = `${uid}-g${i}`;
    defs += glowDef(id, col, 0.95);
    const cx = w * (0.15 + r() * 0.7);
    const cy = h * (0.15 + r() * 0.7);
    const rr = Math.min(w, h) * (0.32 + r() * 0.28);
    s += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rr * (1 + r() * 0.4))}" ry="${f(rr)}" fill="url(#${id})" transform="rotate(${f(r() * 180)} ${f(cx)} ${f(cy)})"/>`;
  }
  let drops = "";
  for (let i = 0; i < (p.drops ?? 26); i++) {
    drops += `<circle cx="${f(r() * w)}" cy="${f(r() * h)}" r="${f(2 + r() * 7)}" fill="${pick(cs, i + 1, c)}" opacity="${f(0.55 + r() * 0.4)}"/>`;
  }
  return `<defs>${defs}</defs>${s}${drops}`;
};

// ---------------------------------------------------------------- garlands and hangings

/** A toran: a cord of mango leaves with marigolds between them, across the top of a doorway. */
const toran: Orn = ({ w, h, c, c2, c3, p, uid }) => {
  const g = garland(uid);
  const n = p.n ?? 13;
  const y0 = p.y ?? 10;
  const sag = p.sag ?? 14;
  const yAt = (x: number) => y0 + sag * 4 * (x / w) * (1 - x / w);
  const leafL = h - y0 - 4;
  let leaves = "";
  let flowers = "";
  for (let i = 0; i < n; i++) {
    const x = (w * (i + 0.5)) / n;
    const tilt = (i % 2 ? 1 : -1) * 3 + ((i * 7) % 5) - 2;
    leaves += mangoLeaf(x, yAt(x), leafL * (i % 2 ? 0.88 : 1), tilt, c2, c);
    if (i < n - 1) {
      const fx = (w * (i + 1)) / n;
      flowers += g.flower(fx, yAt(fx) + 4, Math.min(leafL * 0.16, w / n / 2.4), c, c3);
    }
  }
  return `${g.defs()}<path d="M0 ${f(y0)}Q${f(w / 2)} ${f(y0 + sag * 2)} ${w} ${f(y0)}" fill="none" stroke="${c}" stroke-width="3"/>${leaves}${flowers}`;
};

/** Swags of marigolds across the top, with short strands and tassels where they meet (p.n swags). */
const swag: Orn = ({ w, h, c, c2, c3, p, uid }) => {
  const g = garland(uid);
  const n = p.n ?? 3;
  const r = p.r ?? 15;
  const depth = p.depth ?? h * 0.55;
  let s = "";
  const span = w / n;
  for (let k = 0; k < n; k++) {
    const x0 = k * span;
    const steps = Math.ceil((span * 1.15) / (r * 1.25));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + t * span;
      const y = r + depth * 4 * t * (1 - t);
      s += g.flower(x, y, r, i % 2 ? c3 : c, c2);
    }
  }
  // strands hanging where the swags meet
  for (let k = 0; k <= n; k++) {
    const x = Math.min(w - r, Math.max(r, k * span));
    const len = h - r * 2;
    const count = Math.max(2, Math.floor(len / (r * 1.6)));
    for (let i = 1; i <= count; i++) s += g.flower(x, r + i * r * 1.55, r * 0.86, i % 2 ? c : c3, c2);
    s += `<path d="M${f(x - 6)} ${f(h - r * 0.6)}h12l-6 ${f(r * 0.9)}Z" fill="${c2}"/>`;
  }
  return g.defs() + s;
};

/** One hanging string of marigolds ending in a bell (box width = flower size). */
const strand: Orn = ({ w, h, c, c2, c3, p, uid }) => {
  const g = garland(uid);
  const r = w / 2;
  const n = Math.max(2, Math.floor((h - r * 3) / (r * 1.55)));
  let s = `<path d="M${f(r)} 0V${f(h - r * 2)}" stroke="${c2}" stroke-width="2"/>`;
  for (let i = 0; i < n; i++) s += g.flower(r, r + i * r * 1.55, r * (i % 2 ? 0.9 : 1), i % 2 ? c3 : c, c2);
  if (p.leaf) s += mangoLeaf(r, r * 0.6, r * 2.2, 25, c2, c);
  return g.defs() + s + bell(r, h - r * 2.6, r * 2.4, c2);
};

/** Bells hanging on chains (p.n of them across the box). */
const bells: Orn = ({ w, h, c, p }) => {
  const n = p.n ?? 1;
  const s = p.s ?? Math.min(w / n, h) * 0.5;
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = (w * (i + 0.5)) / n;
    const chain = h - s - (i % 2 ? s * 0.4 : 0);
    let links = "";
    for (let y = 0; y < chain; y += 14) links += `<ellipse cx="${f(x)}" cy="${f(y + 7)}" rx="3.2" ry="6" fill="none" stroke="${c}" stroke-width="2"/>`;
    out += links + bell(x, chain, s, c);
  }
  return out;
};

/** Strings of light bulbs drooping across the box. */
const lights: Orn = ({ w, h, c, c2, cs, p, uid }) => {
  const sag = p.sag ?? h * 0.6;
  const n = p.n ?? 14;
  const id = `${uid}-lg`;
  let bulbs = "";
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = t * w;
    const y = 8 + sag * 4 * t * (1 - t);
    const col = pick(cs, i, c2);
    bulbs += `<circle cx="${f(x)}" cy="${f(y + 16)}" r="16" fill="url(#${id})" opacity=".7"/><rect x="${f(x - 3)}" y="${f(y)}" width="6" height="6" fill="${c}"/><ellipse cx="${f(x)}" cy="${f(y + 13)}" rx="5" ry="7" fill="${col}"/>`;
  }
  return `<defs>${glowDef(id, c2, 0.6)}</defs><path d="M0 8Q${f(w / 2)} ${f(8 + sag * 2)} ${w} 8" fill="none" stroke="${c}" stroke-width="2"/>${bulbs}`;
};

/** An akash kandil, the star lantern of Diwali, hanging on its cord. */
const kandil: Orn = ({ w, h, c, c2, c3, uid }) => {
  const R = w / 2;
  const cy = h - R * 1.5;
  const id = `${uid}-kg`;
  let tassels = "";
  for (let i = -3; i <= 3; i++) tassels += `<path d="M${f(R + i * R * 0.09)} ${f(cy + R * 0.62)}l${f(i * R * 0.03)} ${f(R * 0.7)}" stroke="${c3}" stroke-width="2.4" stroke-linecap="round"/>`;
  return (
    `<defs>${glowDef(id, c3, 0.7)}</defs>` +
    `<circle cx="${f(R)}" cy="${f(cy)}" r="${f(R * 1.7)}" fill="url(#${id})"/>` +
    `<path d="M${f(R)} 0V${f(cy - R)}" stroke="${c3}" stroke-width="2"/>` +
    tassels +
    `<polygon points="${starPts(R, cy, R, R * 0.48, 5)}" fill="${c}" stroke="${c2}" stroke-width="${f(R * 0.05)}" stroke-linejoin="round"/>` +
    `<polygon points="${starPts(R, cy, R * 0.62, R * 0.3, 5)}" fill="none" stroke="${c2}" stroke-width="${f(R * 0.03)}" stroke-linejoin="round"/>` +
    `<circle cx="${f(R)}" cy="${f(cy)}" r="${f(R * 0.18)}" fill="${c2}"/>`
  );
};

/** A fanoos, the lantern of Ramadan and Eid, hanging on a chain. */
const fanoos: Orn = ({ w, h, c, c2, uid }) => {
  const cx = w / 2;
  const bodyH = w * 1.25;
  const top = h - bodyH - w * 0.55;
  const id = `${uid}-fg`;
  const bw = w * 0.42;
  const y1 = top + w * 0.42; // body top
  const y2 = y1 + bodyH * 0.62; // body bottom
  let chain = "";
  for (let y = 0; y < top; y += 14) chain += `<ellipse cx="${f(cx)}" cy="${f(y + 7)}" rx="3" ry="6" fill="none" stroke="${c}" stroke-width="2"/>`;
  return (
    `<defs>${glowDef(id, c2, 0.85)}</defs>` +
    chain +
    `<ellipse cx="${f(cx)}" cy="${f((y1 + y2) / 2)}" rx="${f(w * 0.8)}" ry="${f(bodyH * 0.6)}" fill="url(#${id})"/>` +
    // cap: a dome with a finial
    `<path d="M${f(cx - bw * 0.8)} ${f(y1)}Q${f(cx - bw * 0.7)} ${f(top + w * 0.05)} ${f(cx)} ${f(top)}Q${f(cx + bw * 0.7)} ${f(top + w * 0.05)} ${f(cx + bw * 0.8)} ${f(y1)}Z" fill="${c}"/>` +
    // body: tapering panels with pointed arch windows
    `<path d="M${f(cx - bw * 0.8)} ${f(y1)}L${f(cx - bw)} ${f(y1 + (y2 - y1) * 0.35)}L${f(cx - bw * 0.55)} ${f(y2)}H${f(cx + bw * 0.55)}L${f(cx + bw)} ${f(y1 + (y2 - y1) * 0.35)}L${f(cx + bw * 0.8)} ${f(y1)}Z" fill="${c2}" fill-opacity=".9" stroke="${c}" stroke-width="${f(w * 0.035)}" stroke-linejoin="round"/>` +
    [-1, 0, 1].map((k) => {
      const x = cx + k * bw * 0.52;
      return `<path d="M${f(x - bw * 0.16)} ${f(y2 - 6)}V${f(y1 + (y2 - y1) * 0.36)}Q${f(x - bw * 0.16)} ${f(y1 + (y2 - y1) * 0.12)} ${f(x)} ${f(y1 + (y2 - y1) * 0.08)}Q${f(x + bw * 0.16)} ${f(y1 + (y2 - y1) * 0.12)} ${f(x + bw * 0.16)} ${f(y1 + (y2 - y1) * 0.36)}V${f(y2 - 6)}" fill="none" stroke="${c}" stroke-width="${f(w * 0.022)}"/>`;
    }).join("") +
    // base and drop
    `<path d="M${f(cx - bw * 0.6)} ${f(y2)}H${f(cx + bw * 0.6)}L${f(cx + bw * 0.3)} ${f(y2 + w * 0.14)}H${f(cx - bw * 0.3)}Z" fill="${c}"/>` +
    `<path d="M${f(cx)} ${f(y2 + w * 0.14)}l${f(w * 0.06)} ${f(w * 0.1)}l${f(-w * 0.06)} ${f(w * 0.16)}l${f(-w * 0.06)} ${f(-w * 0.16)}Z" fill="${c}"/>`
  );
};

/** A baby's mobile: a crescent moon, stars and a cloud on strings from the top edge. */
const mobile: Orn = ({ w, h, c, c2, c3 }) => {
  const items: [number, number, "moon" | "star" | "cloud", number][] = [
    [0.18, 0.5, "star", 30], [0.38, 0.82, "moon", 84], [0.62, 0.42, "cloud", 70], [0.82, 0.7, "star", 38], [0.52, 0.18, "star", 22],
  ];
  return items
    .map(([tx, ty, kind, s]) => {
      const x = tx * w;
      const y = ty * h;
      const str = `<path d="M${f(x)} 0V${f(y - s * (kind === "moon" ? 0.95 : 0.7))}" stroke="${c}" stroke-width="1.6" opacity=".7"/>`;
      if (kind === "moon")
        return str + `<path d="M${f(x + s * 0.2)} ${f(y - s)}A${f(s)} ${f(s)} 0 1 0 ${f(x + s * 0.9)} ${f(y + s * 0.55)}A${f(s * 0.82)} ${f(s * 0.82)} 0 1 1 ${f(x + s * 0.2)} ${f(y - s)}Z" fill="${c2}"/>`;
      if (kind === "cloud")
        return str + `<g fill="${c3}"><circle cx="${f(x - s * 0.35)}" cy="${f(y + s * 0.1)}" r="${f(s * 0.32)}"/><circle cx="${f(x + s * 0.05)}" cy="${f(y - s * 0.12)}" r="${f(s * 0.42)}"/><circle cx="${f(x + s * 0.45)}" cy="${f(y + s * 0.12)}" r="${f(s * 0.3)}"/><rect x="${f(x - s * 0.62)}" y="${f(y + s * 0.05)}" width="${f(s * 1.36)}" height="${f(s * 0.36)}" rx="${f(s * 0.18)}"/></g>`;
      return str + `<polygon points="${starPts(x, y, s * 0.72, s * 0.32, 5)}" fill="${c2}" stroke="${c2}" stroke-width="${f(s * 0.12)}" stroke-linejoin="round"/>`;
    })
    .join("");
};

/** Clouds along the bottom of the box: a soft back row and a brighter front row. */
const clouds: Orn = ({ w, h, c, c2 }) => {
  const row = (y: number, s: number, fill: string, op: number, offset: number) => {
    let out = "";
    for (let x = -s + offset; x < w + s; x += s * 1.6) {
      out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s)}"/><circle cx="${f(x + s * 0.8)}" cy="${f(y - s * 0.45)}" r="${f(s * 0.85)}"/>`;
    }
    return `<g fill="${fill}" opacity="${op}">${out}<rect x="0" y="${f(y)}" width="${w}" height="${f(h - y)}"/></g>`;
  };
  return row(h * 0.45, h * 0.3, c2, 0.55, 0) + row(h * 0.7, h * 0.28, c, 1, h * 0.35);
};

// ---------------------------------------------------------------- botanicals

/** A sprig of leaves on a curving stem, from the bottom left of the box to the top right. */
const leaves: Orn = ({ w, h, c, c2, p }) => {
  const n = p.n ?? 7;
  const L = p.l ?? Math.min(w, h) * 0.28;
  const stem = `M0 ${h}Q${f(w * 0.25)} ${f(h * 0.3)} ${w} 0`;
  const at = (t: number): [number, number, number] => {
    const x = 2 * (1 - t) * t * w * 0.25 + t * t * w;
    const y = (1 - t) * (1 - t) * h + 2 * (1 - t) * t * h * 0.3;
    const dx = 2 * (1 - t) * w * 0.25 + 2 * t * (w - w * 0.25);
    const dy = -2 * (1 - t) * (h - h * 0.3) - 2 * t * h * 0.3;
    return [x, y, (Math.atan2(dy, dx) * 180) / Math.PI];
  };
  let s = "";
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 0.6);
    const [x, y, a] = at(t);
    const side = i % 2 ? 1 : -1;
    const size = L * (1 - t * 0.45);
    s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a + 90 + side * 48)})"><path d="${petal(size, size * 0.36, 0.44)}" fill="${c2}"/><path d="M0 0V${f(-size * 0.85)}" stroke="${c}" stroke-width="1.4" opacity=".45"/></g>`;
  }
  const [tx, ty, ta] = at(1);
  s += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${f(ta + 90)})"><path d="${petal(L * 0.5, L * 0.2, 0.44)}" fill="${c2}"/></g>`;
  return `<path d="${stem}" fill="none" stroke="${c}" stroke-width="${p.sw ?? 2.4}" stroke-linecap="round"/>${s}`;
};

/** A eucalyptus branch: round leaves on a long curving stem, from the top left of the box. */
const eucalyptus: Orn = ({ w, h, c, c2, p }) => {
  const n = p.n ?? 11;
  const bez = (t: number): [number, number, number] => {
    // cubic from (0,0) through (w*.55, h*.05), (w*.35, h*.7) to (w, h)
    const P = [[0, 0], [w * 0.55, h * 0.05], [w * 0.35, h * 0.7], [w, h]];
    const m = 1 - t;
    const x = m * m * m * P[0][0] + 3 * m * m * t * P[1][0] + 3 * m * t * t * P[2][0] + t * t * t * P[3][0];
    const y = m * m * m * P[0][1] + 3 * m * m * t * P[1][1] + 3 * m * t * t * P[2][1] + t * t * t * P[3][1];
    const dx = 3 * m * m * (P[1][0] - P[0][0]) + 6 * m * t * (P[2][0] - P[1][0]) + 3 * t * t * (P[3][0] - P[2][0]);
    const dy = 3 * m * m * (P[1][1] - P[0][1]) + 6 * m * t * (P[2][1] - P[1][1]) + 3 * t * t * (P[3][1] - P[2][1]);
    return [x, y, (Math.atan2(dy, dx) * 180) / Math.PI];
  };
  const R = p.r ?? Math.min(w, h) * 0.075;
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = 0.06 + (i / n) * 0.92;
    const [x, y, a] = bez(t);
    const side = i % 2 ? 1 : -1;
    const r = R * (1.15 - t * 0.55);
    const [lx, ly] = polar(x, y, r * 1.25, a + side * 70);
    s += `<path d="M${f(x)} ${f(y)}L${lx} ${ly}" stroke="${c}" stroke-width="1.6"/>` +
      `<ellipse cx="${lx}" cy="${ly}" rx="${f(r)}" ry="${f(r * 0.86)}" fill="${c2}" transform="rotate(${f(a + side * 70)} ${lx} ${ly})"/>` +
      `<path d="M${f(lx - r * 0.55)} ${f(ly)}H${f(lx + r * 0.55)}" stroke="${c}" stroke-width="1" opacity=".3" transform="rotate(${f(a + side * 70)} ${lx} ${ly})"/>`;
  }
  return `<path d="M0 0C${f(w * 0.55)} ${f(h * 0.05)} ${f(w * 0.35)} ${f(h * 0.7)} ${w} ${h}" fill="none" stroke="${c}" stroke-width="${p.sw ?? 2.2}" stroke-linecap="round"/>${s}`;
};

/** A five-petalled blossom. */
const blossom = (x: number, y: number, r: number, c: string, center: string, rot = 0) =>
  `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" fill="${c}">${[0, 72, 144, 216, 288].map((d) => `<ellipse cx="0" cy="${f(-r * 0.55)}" rx="${f(r * 0.38)}" ry="${f(r * 0.55)}" transform="rotate(${d})"/>`).join("")}<circle r="${f(r * 0.24)}" fill="${center}"/></g>`;

/** A rose seen from above: a cup of petals whose edges are short offset curves, closing to a curl. */
const rose = (x: number, y: number, r: number, c: string, line: string) => {
  const sw = f(Math.max(1.1, r * 0.055));
  // three rings of petal edges, each ring turned and drawn round a slightly offset centre
  let edges = "";
  [[0.86, 3, 20], [0.62, 3, 75], [0.4, 2, 140]].forEach(([k, n, turn], ring) => {
    const [ox, oy] = polar(0, 0, r * 0.06 * (ring + 1), turn + 40);
    for (let i = 0; i < n; i++) {
      const a0 = turn + (i * 360) / n;
      const a1 = a0 + 360 / n - 34;
      const [x0, y0] = polar(ox, oy, r * k, a0);
      const [x1, y1] = polar(ox, oy, r * k, a1);
      edges += `M${x0} ${y0}A${f(r * k)} ${f(r * k)} 0 0 1 ${x1} ${y1}`;
    }
  });
  const curl = `M${f(-r * 0.14)} ${f(r * 0.02)}c${f(r * 0.02)} ${f(-r * 0.16)} ${f(r * 0.24)} ${f(-r * 0.16)} ${f(r * 0.22)} ${f(r * 0.02)}`;
  return (
    `<g transform="translate(${f(x)} ${f(y)})"><circle r="${f(r)}" fill="${c}"/>` +
    `<circle cx="${f(-r * 0.12)}" cy="${f(-r * 0.14)}" r="${f(r * 0.62)}" fill="#fff" opacity=".12"/>` +
    `<path d="${edges}${curl}" fill="none" stroke="${line}" stroke-width="${sw}" stroke-linecap="round" opacity=".5"/></g>`
  );
};

/** A corner cluster of roses, blossoms, buds and leaves (drawn for the top left; flip for others). */
const florals: Orn = ({ w, h, c, c2, c3, p }) => {
  const s = Math.min(w, h);
  const r = rng(p.seed ?? 4);
  let lv = "";
  const leafAt = (x: number, y: number, a: number, l: number) =>
    `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})"><path d="${petal(l, l * 0.42, 0.46)}" fill="${c2}"/><path d="M0 0V${f(-l * 0.86)}" stroke="${c}" stroke-width="1.2" opacity=".35"/></g>`;
  // leaves fanning out along both edges
  for (let i = 0; i < 6; i++) {
    lv += leafAt(s * (0.18 + i * 0.13), s * (0.08 + r() * 0.06), 70 + r() * 40, s * (0.2 - i * 0.015));
    lv += leafAt(s * (0.08 + r() * 0.06), s * (0.18 + i * 0.13), 160 + r() * 40, s * (0.2 - i * 0.015));
  }
  let fl = rose(s * 0.18, s * 0.18, s * 0.14, c3, c) + rose(s * 0.42, s * 0.1, s * 0.09, c3, c) + rose(s * 0.1, s * 0.42, s * 0.085, c3, c);
  fl += blossom(s * 0.34, s * 0.3, s * 0.07, c3, c, 20) + blossom(s * 0.62, s * 0.06, s * 0.05, c3, c, 40) + blossom(s * 0.06, s * 0.62, s * 0.05, c3, c, 10);
  for (let i = 0; i < 9; i++) {
    const [x, y] = [s * (0.25 + r() * 0.55), s * (0.02 + r() * 0.2)];
    fl += `<circle cx="${f(i % 2 ? x : y)}" cy="${f(i % 2 ? y : x)}" r="${f(2 + r() * 3)}" fill="${c}"/>`;
  }
  return lv + fl;
};

/** A wreath: p.style 0 leaves and blossoms, open at the top; 1 pine with berries and a bow. */
const wreath: Orn = ({ w, h, c, c2, c3, p }) => {
  const cx = w / 2;
  const cy = h / 2;
  const R = (Math.min(w, h) / 2) * 0.82;
  const r = rng(p.seed ?? 8);
  let s = "";
  if ((p.style ?? 0) === 1) {
    // pine: clusters of needles around the ring, berries, and a bow at the bottom
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * 360 + r() * 4;
      const rr = R + (r() - 0.5) * R * 0.16;
      const [x, y] = polar(cx, cy, rr, a);
      let needles = "";
      for (let k = -3; k <= 3; k++) needles += `M0 0L${f(k * 4)} ${f(-R * 0.17 + Math.abs(k) * 2)}`;
      s += `<path d="${needles}" transform="translate(${x} ${y}) rotate(${f(a + 90 + (r() - 0.5) * 50)})" stroke="${i % 3 ? c : c2}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
    for (let i = 0; i < 16; i++) {
      const [x, y] = polar(cx, cy, R + (r() - 0.5) * R * 0.12, r() * 360);
      s += `<circle cx="${x}" cy="${y}" r="${f(6 + r() * 4)}" fill="${c3}"/><circle cx="${f(x - 2)}" cy="${f(y - 2)}" r="2" fill="#fff" opacity=".6"/>`;
    }
    const by = cy + R;
    s += `<g fill="${c3}"><path d="M${f(cx)} ${f(by)}C${f(cx - 40)} ${f(by - 46)} ${f(cx - 92)} ${f(by - 20)} ${f(cx - 76)} ${f(by + 14)}C${f(cx - 60)} ${f(by + 40)} ${f(cx - 24)} ${f(by + 18)} ${f(cx)} ${f(by)}Z"/>` +
      `<path d="M${f(cx)} ${f(by)}C${f(cx + 40)} ${f(by - 46)} ${f(cx + 92)} ${f(by - 20)} ${f(cx + 76)} ${f(by + 14)}C${f(cx + 60)} ${f(by + 40)} ${f(cx + 24)} ${f(by + 18)} ${f(cx)} ${f(by)}Z"/>` +
      `<path d="M${f(cx - 6)} ${f(by + 4)}L${f(cx - 44)} ${f(by + 96)}L${f(cx - 24)} ${f(by + 88)}L${f(cx - 14)} ${f(by + 104)}L${f(cx + 2)} ${f(by + 8)}Z"/>` +
      `<path d="M${f(cx + 6)} ${f(by + 4)}L${f(cx + 40)} ${f(by + 92)}L${f(cx + 20)} ${f(by + 86)}L${f(cx + 10)} ${f(by + 100)}L${f(cx - 2)} ${f(by + 8)}Z"/>` +
      `<ellipse cx="${f(cx)}" cy="${f(by + 2)}" rx="15" ry="13"/></g>`;
    return s;
  }
  // leaves and blossoms around the ring, leaving the top open
  const from = p.from ?? 300;
  const to = p.to ?? 600;
  for (let a = from; a < to; a += 9) {
    const [x, y] = polar(cx, cy, R, a);
    const l = R * (0.2 + r() * 0.08);
    s += `<g transform="translate(${x} ${y}) rotate(${f(a + 180 + (r() > 0.5 ? 40 : -40))})"><path d="${petal(l, l * 0.42, 0.46)}" fill="${c2}"/></g>`;
  }
  s = `<path d="M${polar(cx, cy, R, from).join(" ")}A${f(R)} ${f(R)} 0 1 1 ${polar(cx, cy, R, to).join(" ")}" fill="none" stroke="${c}" stroke-width="2"/>` + s;
  for (let a = from + 12; a < to; a += 38) {
    const [x, y] = polar(cx, cy, R + (r() - 0.5) * 10, a + r() * 10);
    s += blossom(x, y, R * (0.07 + r() * 0.04), c3, c, r() * 60);
  }
  return s;
};

/** A laurel wreath: two branches of paired leaves meeting at the bottom, open at the top. */
const laurel: Orn = ({ w, h, c, c2, p }) => {
  const cx = w / 2;
  const cy = h / 2;
  const R = (Math.min(w, h) / 2) * 0.86;
  const L = p.l ?? R * 0.2;
  let s = "";
  for (const side of [1, -1]) {
    const start = 98;
    const end = 250;
    const path = side === 1
      ? `M${polar(cx, cy, R, start).join(" ")}A${f(R)} ${f(R)} 0 0 1 ${polar(cx, cy, R, end).join(" ")}`
      : `M${polar(cx, cy, R, 180 - start).join(" ")}A${f(R)} ${f(R)} 0 0 0 ${polar(cx, cy, R, 180 - end).join(" ")}`;
    s += `<path d="${path}" fill="none" stroke="${c}" stroke-width="${f(L * 0.09)}" stroke-linecap="round"/>`;
    for (let a = start + 8; a < end; a += 13) {
      const ang = side === 1 ? a : 180 - a;
      const [x, y] = polar(cx, cy, R, ang);
      // the direction the branch grows in; a leaf drawn pointing up is turned to it by that angle + 90°
      const grow = side === 1 ? ang + 90 : ang - 90;
      const size = L * (1 - ((a - start) / (end - start)) * 0.35);
      s += `<g transform="translate(${x} ${y}) rotate(${f(grow + 90 - 34)})"><path d="${petal(size, size * 0.4, 0.42)}" fill="${c}"/></g>`;
      s += `<g transform="translate(${x} ${y}) rotate(${f(grow + 90 + 34)})"><path d="${petal(size, size * 0.4, 0.42)}" fill="${c2}"/></g>`;
    }
    const tip = side === 1 ? end : 180 - end;
    const [tx, ty] = polar(cx, cy, R, tip);
    s += `<g transform="translate(${tx} ${ty}) rotate(${f((side === 1 ? tip + 90 : tip - 90) + 90)})"><path d="${petal(L * 0.75, L * 0.32, 0.42)}" fill="${c}"/></g>`;
  }
  // a small tie at the bottom
  const [bx, by] = polar(cx, cy, R, 90);
  s += `<circle cx="${bx}" cy="${by}" r="${f(L * 0.22)}" fill="${c}"/><path d="M${bx} ${by}l${f(-L * 0.3)} ${f(L * 0.7)}M${bx} ${by}l${f(L * 0.3)} ${f(L * 0.7)}" stroke="${c}" stroke-width="${f(L * 0.08)}" stroke-linecap="round"/>`;
  return s;
};

/** A big bloom for haldi: two rings of petals around a seeded centre (box is square). */
const sunflower: Orn = ({ w, h, c, c2, p }) => {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) / 2;
  const n = p.n ?? 18;
  let s = "";
  for (let i = 0; i < n; i++) s += `<path d="${petal(R * 0.62, R * 0.2, 0.42)}" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(i * (360 / n) + 180 / n)}) translate(0 ${f(-R * 0.34)})" fill="${c}" opacity=".7"/>`;
  for (let i = 0; i < n; i++) s += `<path d="${petal(R * 0.56, R * 0.22, 0.42)}" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(i * (360 / n))}) translate(0 ${f(-R * 0.3)})" fill="${c}"/>`;
  let seeds = "";
  for (let i = 0; i < 60; i++) {
    const a = i * 137.5;
    const r = Math.sqrt(i / 60) * R * 0.27;
    const [x, y] = polar(cx, cy, r, a);
    seeds += `<circle cx="${x}" cy="${y}" r="${f(R * 0.018)}"/>`;
  }
  return s + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.31)}" fill="${c2}"/><g fill="${c}" opacity=".5">${seeds}</g>`;
};

/** A lotus in full bloom, seen from the front, with a ripple under it. */
const lotus: Orn = ({ w, h, c, c2, p }) => {
  const cx = w / 2;
  const base = h * 0.82;
  const L = h * 0.72;
  const line = p.line ? `fill="none" stroke="${c}" stroke-width="${f(L * 0.018)}"` : "";
  const layer = (angles: number[], l: number, wd: number, fill: string) =>
    angles.map((a) => `<path d="${petal(l, wd, 0.5)}" transform="translate(${f(cx)} ${f(base)}) rotate(${a})" ${line || `fill="${fill}"`}/>`).join("");
  return (
    layer([-72, 72], L * 0.62, L * 0.3, c2) +
    layer([-48, 48], L * 0.82, L * 0.34, c) +
    layer([-22, 22], L * 0.95, L * 0.34, c2) +
    layer([0], L, L * 0.36, c) +
    `<path d="M${f(cx - w * 0.42)} ${f(base + h * 0.06)}Q${f(cx)} ${f(base + h * 0.16)} ${f(cx + w * 0.42)} ${f(base + h * 0.06)}" fill="none" stroke="${c}" stroke-width="${f(L * 0.02)}" stroke-linecap="round"/>` +
    `<path d="M${f(cx - w * 0.28)} ${f(base + h * 0.13)}Q${f(cx)} ${f(base + h * 0.2)} ${f(cx + w * 0.28)} ${f(base + h * 0.13)}" fill="none" stroke="${c}" stroke-width="${f(L * 0.016)}" stroke-linecap="round" opacity=".6"/>`
  );
};

/** A mandala: rings of petals, scallops and dots (box is square). */
const mandala: Orn = ({ w, h, c, c2, p }) => {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) / 2;
  const sw = f(p.sw ?? Math.max(1.4, R * 0.008));
  const ring = (n: number, r0: number, l: number, wd: number, fill: boolean, off = 0) =>
    Array.from({ length: n }, (_, i) => `<path d="${petal(l, wd, 0.5)}" transform="translate(${f(cx)} ${f(cy)}) rotate(${f(off + (i * 360) / n)}) translate(0 ${f(-r0)})" ${fill ? `fill="${c2}"` : `fill="none" stroke="${c}" stroke-width="${sw}"`}/>`).join("");
  let scallop = "";
  const n = p.n ?? 24;
  for (let i = 0; i < n; i++) {
    const a1 = (i * 360) / n;
    const a2 = ((i + 1) * 360) / n;
    const [x1, y1] = polar(cx, cy, R * 0.86, a1);
    const [x2, y2] = polar(cx, cy, R * 0.86, a2);
    scallop += `${i ? "" : `M${x1} ${y1}`}A${f(R * 0.12)} ${f(R * 0.12)} 0 0 1 ${x2} ${y2}`;
  }
  let dots = "";
  for (let i = 0; i < n; i++) {
    const [x, y] = polar(cx, cy, R * 0.97, (i + 0.5) * (360 / n));
    dots += `<circle cx="${x}" cy="${y}" r="${f(R * 0.018)}"/>`;
  }
  return (
    `<g fill="none" stroke="${c}" stroke-width="${sw}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.16)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.4)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.43)}"/><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.84)}"/><path d="${scallop}"/></g>` +
    ring(8, R * 0.17, R * 0.22, R * 0.1, true) +
    ring(16, R * 0.44, R * 0.36, R * 0.13, false) +
    ring(16, R * 0.47, R * 0.22, R * 0.06, true, 11.25) +
    `<g fill="${c}">${dots}</g><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(R * 0.06)}" fill="${c}"/>`
  );
};

/** A paisley (the mango motif), pointing up, with an inner echo and a dot. */
function paisley(x: number, y: number, s: number, rot: number, c: string, sw: number, fill = "none"): string {
  const d = "M0 -1C.6 -.78 .82 -.12 .5 .36C.22 .74 -.36 .78 -.52 .36C-.68 -.06 -.36 -.42 -.04 -.46C.14 -.48 .22 -.72 0 -1Z";
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})"><path d="${d}" fill="${fill}" stroke="${c}" stroke-width="${f(sw / s)}"/>` +
    `<path d="${d}" transform="translate(.02 .1) scale(.62)" fill="none" stroke="${c}" stroke-width="${f(sw / s / 0.62 * 0.8)}"/><circle cx=".05" cy=".18" r=".1" fill="${c}"/></g>`;
}

/** A band of mehendi: a winding vine with paisleys, curls and dotted edges (vertical box), repeating every two turns. */
const henna: Orn = ({ w, h, c, p, uid }) => {
  const sw = p.sw ?? 2;
  const cx = w / 2;
  const amp = w * 0.22;
  const step = p.step ?? w * 1.1;
  const period = step * 2;
  let vine = `M${f(cx)} 0`;
  let motifs = "";
  for (let k = 0; k < 2; k++) {
    const y = k * step;
    const side = k % 2 ? 1 : -1;
    vine += `C${f(cx + side * amp)} ${f(y + step * 0.3)} ${f(cx + side * amp)} ${f(y + step * 0.7)} ${f(cx)} ${f(y + step)}`;
    const py = y + step * 0.5;
    motifs += paisley(cx - side * w * 0.2, py, w * 0.2, side * 35, c, sw);
    motifs += `<path d="M${f(cx + side * amp * 0.9)} ${f(py)}c${f(side * w * 0.1)} ${f(-w * 0.12)} ${f(side * w * 0.26)} ${f(-w * 0.02)} ${f(side * w * 0.18)} ${f(w * 0.08)}c${f(-side * w * 0.05)} ${f(w * 0.06)} ${f(-side * w * 0.12)} ${f(w * 0.01)} ${f(-side * w * 0.08)} ${f(-w * 0.04)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`;
    motifs += [0, 1, 2].map((j) => `<circle cx="${f(cx + side * w * (0.3 + j * 0.06))}" cy="${f(y + step * (0.15 + j * 0.06))}" r="${f(sw * (1.6 - j * 0.3))}" fill="${c}"/>`).join("");
  }
  const dotsN = Math.max(1, Math.round(period / 14));
  let edge = "";
  for (let i = 0; i < dotsN; i++) {
    const y = ((i + 0.5) * period) / dotsN;
    edge += `<circle cx="3" cy="${f(y)}" r="${f(sw * 0.9)}"/><circle cx="${f(w - 3)}" cy="${f(y)}" r="${f(sw * 0.9)}"/>`;
  }
  const id = `${uid}-hn`;
  return (
    `<defs><pattern id="${id}" width="${w}" height="${f(period)}" patternUnits="userSpaceOnUse">` +
    `<path d="${vine}" fill="none" stroke="${c}" stroke-width="${f(sw * 1.2)}" stroke-linecap="round"/>${motifs}<g fill="${c}">${edge}</g></pattern></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#${id})"/>`
  );
};

/** Bandhani: clusters of tie-dye dots in a diamond lattice, one in three in the second colour (a repeating tile). */
const bandhani: Orn = ({ w, h, c, c2, p, uid }) => {
  const s = p.s ?? 44;
  const rowH = s * 0.6;
  const cluster = (x: number, y: number, col: string) => {
    let ring = "";
    for (let i = 0; i < 8; i++) {
      const [a, b] = polar(x, y, s * 0.2, i * 45);
      ring += `<circle cx="${a}" cy="${b}" r="${f(s * 0.045)}"/>`;
    }
    return `<g fill="${col}">${ring}<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.07)}"/></g>`;
  };
  // one tile: three columns, two rows, the second row offset by half a column
  let tile = "";
  for (let k = 0; k < 3; k++) {
    tile += cluster(s / 2 + k * s, rowH / 2, k === 0 ? c2 : c);
    tile += cluster(s + k * s, rowH * 1.5, k === 1 ? c2 : c);
  }
  tile += cluster(0, rowH * 1.5, c);
  const id = `${uid}-bh`;
  return `<defs><pattern id="${id}" width="${f(s * 3)}" height="${f(rowH * 2)}" patternUnits="userSpaceOnUse">${tile}</pattern></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>`;
};

/** A row of rangoli dots in three colours, largest in the middle. */
const dots: Orn = ({ w, h, c, c2, c3, p }) => {
  const n = p.n ?? 15;
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = t * w;
    const r = (h / 2) * (0.35 + 0.65 * Math.sin(Math.PI * t));
    s += `<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(r)}" fill="${[c, c2, c3][i % 3]}"/>`;
  }
  return s;
};

// ---------------------------------------------------------------- objects

/** Two rings, interlinked, with a stone on one and a few sparkles. */
const rings: Orn = ({ w, h, c, c2, p }) => {
  const r = Math.min(w / 2.7, h / 2.3);
  const sw = p.sw ?? r * 0.09;
  const y = h - r - sw;
  const x1 = w / 2 - r * 0.52;
  const x2 = w / 2 + r * 0.52;
  const ring = (x: number) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${f(sw)}"/>`;
  // the left ring passes over the right one at the bottom crossing
  const [ax, ay] = polar(x1, y, r, 30);
  const [bx, by] = polar(x1, y, r, 75);
  const over = `<path d="M${ax} ${ay}A${f(r)} ${f(r)} 0 0 1 ${bx} ${by}" fill="none" stroke="${c}" stroke-width="${f(sw)}"/>`;
  const gx = x2 + r * 0.32;
  const gy = y - r * 0.95;
  const g = r * 0.2;
  const gem =
    `<path d="M${f(gx - g)} ${f(gy)}L${f(gx - g * 0.55)} ${f(gy - g * 0.6)}H${f(gx + g * 0.55)}L${f(gx + g)} ${f(gy)}L${f(gx)} ${f(gy + g * 1.1)}Z" fill="${c2}" stroke="${c}" stroke-width="${f(sw * 0.35)}" stroke-linejoin="round" transform="rotate(20 ${f(gx)} ${f(gy)})"/>` +
    `<path d="M${f(gx - g)} ${f(gy)}H${f(gx + g)}M${f(gx - g * 0.3)} ${f(gy - g * 0.6)}L${f(gx)} ${f(gy + g * 1.1)}L${f(gx + g * 0.3)} ${f(gy - g * 0.6)}" fill="none" stroke="${c}" stroke-width="${f(sw * 0.25)}" transform="rotate(20 ${f(gx)} ${f(gy)})"/>`;
  return ring(x2) + ring(x1) + over + gem + sparkle(w * 0.12, h * 0.28, r * 0.16, c) + sparkle(w * 0.9, h * 0.62, r * 0.12, c) + sparkle(w * 0.2, h * 0.9, r * 0.09, c);
};

/** Two coupe glasses touching rims, with bubbles and a burst where they meet. */
const glasses: Orn = ({ w, h, c, c2 }) => {
  const s = Math.min(w / 2.2, h);
  const glass = (x: number, rot: number) => {
    const bw = s * 0.48;
    const bh = s * 0.26;
    const top = h * 0.3;
    return (
      `<g transform="rotate(${rot} ${f(x)} ${f(top)})">` +
      `<path d="M${f(x - bw)} ${f(top)}Q${f(x - bw)} ${f(top + bh)} ${f(x)} ${f(top + bh)}Q${f(x + bw)} ${f(top + bh)} ${f(x + bw)} ${f(top)}Z" fill="${c2}" fill-opacity=".35"/>` +
      `<path d="M${f(x - bw)} ${f(top)}Q${f(x - bw)} ${f(top + bh)} ${f(x)} ${f(top + bh)}Q${f(x + bw)} ${f(top + bh)} ${f(x + bw)} ${f(top)}" fill="none" stroke="${c}" stroke-width="${f(s * 0.022)}"/>` +
      `<path d="M${f(x - bw)} ${f(top)}H${f(x + bw)}" stroke="${c}" stroke-width="${f(s * 0.022)}"/>` +
      `<path d="M${f(x)} ${f(top + bh)}V${f(top + bh + s * 0.42)}" stroke="${c}" stroke-width="${f(s * 0.022)}"/>` +
      `<path d="M${f(x - s * 0.2)} ${f(top + bh + s * 0.44)}Q${f(x)} ${f(top + bh + s * 0.38)} ${f(x + s * 0.2)} ${f(top + bh + s * 0.44)}" fill="none" stroke="${c}" stroke-width="${f(s * 0.022)}" stroke-linecap="round"/>` +
      [0.2, -0.15, 0.05].map((k, i) => `<circle cx="${f(x + k * bw)}" cy="${f(top + bh * (0.45 - i * 0.12))}" r="${f(s * 0.018)}" fill="none" stroke="${c}" stroke-width="1.4"/>`).join("") +
      `</g>`
    );
  };
  const mid = w / 2;
  let burst = "";
  for (let i = 0; i < 7; i++) {
    const a = -150 + i * 20;
    const [x1, y1] = polar(mid, h * 0.24, s * 0.12, a);
    const [x2, y2] = polar(mid, h * 0.24, s * 0.22, a);
    burst += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${f(s * 0.016)}" stroke-linecap="round"/>`;
  }
  return glass(mid - s * 0.46, 14) + glass(mid + s * 0.46, -14) + burst;
};

/** A house with an arched door, a toran over it and a lamp on either side. */
const house: Orn = ({ w, h, c, c2, c3 }) => {
  const sw = f(Math.max(2, w * 0.006));
  const wallTop = h * 0.36;
  const left = w * 0.12;
  const right = w * 0.88;
  const door = w * 0.12;
  const dTop = h * 0.56;
  let tor = "";
  for (let i = 0; i < 7; i++) {
    const x = w / 2 - door * 1.1 + (i * door * 2.2) / 6;
    tor += mangoLeaf(x, dTop - h * 0.05, h * 0.07, (i % 2 ? 1 : -1) * 4, c2, c);
  }
  const lamp = (x: number) =>
    `<path d="M${f(x - w * 0.035)} ${f(h * 0.93)}Q${f(x)} ${f(h * 0.99)} ${f(x + w * 0.035)} ${f(h * 0.93)}Z" fill="${c}"/><path d="M${f(x)} ${f(h * 0.86)}q${f(w * 0.014)} ${f(h * 0.03)} 0 ${f(h * 0.065)}q${f(-w * 0.014)} ${f(-h * 0.035)} 0 ${f(-h * 0.065)}Z" fill="${c3}"/>`;
  return (
    `<g fill="none" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">` +
    `<path d="M${f(left - w * 0.06)} ${f(wallTop + h * 0.02)}L${f(w / 2)} ${f(h * 0.06)}L${f(right + w * 0.06)} ${f(wallTop + h * 0.02)}"/>` +
    `<path d="M${f(left)} ${f(wallTop - h * 0.02)}V${f(h)}H${f(right)}V${f(wallTop - h * 0.02)}"/>` +
    `<path d="M${f(w / 2 - door)} ${f(h)}V${f(dTop + door)}A${f(door)} ${f(door)} 0 0 1 ${f(w / 2 + door)} ${f(dTop + door)}V${f(h)}"/>` +
    `<path d="M${f(w / 2)} ${f(dTop)}V${f(h)}"/>` +
    [0.25, 0.75].map((t) => {
      const x = left + (right - left) * t;
      return `<path d="M${f(x - w * 0.06)} ${f(h * 0.78)}V${f(h * 0.62)}A${f(w * 0.06)} ${f(w * 0.06)} 0 0 1 ${f(x + w * 0.06)} ${f(h * 0.62)}V${f(h * 0.78)}Z"/><path d="M${f(x)} ${f(h * 0.56)}V${f(h * 0.78)}M${f(x - w * 0.06)} ${f(h * 0.68)}H${f(x + w * 0.06)}"/>`;
    }).join("") +
    `<circle cx="${f(w / 2)}" cy="${f(h * 0.24)}" r="${f(w * 0.045)}"/>` +
    `</g>` +
    `<circle cx="${f(w / 2)}" cy="${f(h * 0.24)}" r="${f(w * 0.022)}" fill="${c3}"/>` +
    `<path d="M${f(w / 2 - door * 1.25)} ${f(dTop - h * 0.05)}Q${f(w / 2)} ${f(dTop - h * 0.03)} ${f(w / 2 + door * 1.25)} ${f(dTop - h * 0.05)}" fill="none" stroke="${c}" stroke-width="${sw}"/>` +
    tor +
    lamp(w / 2 - door * 1.6) + lamp(w / 2 + door * 1.6)
  );
};

/** A row of diyas with flames and a warm glow (p.n lamps). */
const diyas: Orn = ({ w, h, c, c2, c3, p, uid }) => {
  const n = p.n ?? 5;
  const id = `${uid}-dg`;
  const fid = `${uid}-df`;
  const s = Math.min(w / n, h * 1.3) * 0.8;
  let out = `<defs>${glowDef(id, c3, 0.75)}<linearGradient id="${fid}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c2}"/><stop offset=".6" stop-color="${c3}"/><stop offset="1" stop-color="#fff8dc"/></linearGradient></defs>`;
  for (let i = 0; i < n; i++) {
    const x = (w * (i + 0.5)) / n;
    const lift = (i % 2) * s * 0.08;
    const by = h - s * 0.08 - lift;
    const fy = by - s * 0.36;
    out +=
      `<circle cx="${f(x)}" cy="${f(fy)}" r="${f(s * 0.62)}" fill="url(#${id})"/>` +
      `<path d="M${f(x - s * 0.46)} ${f(by - s * 0.26)}Q${f(x)} ${f(by - s * 0.18)} ${f(x + s * 0.5)} ${f(by - s * 0.3)}Q${f(x + s * 0.36)} ${f(by + s * 0.06)} ${f(x)} ${f(by + s * 0.06)}Q${f(x - s * 0.4)} ${f(by + s * 0.06)} ${f(x - s * 0.46)} ${f(by - s * 0.26)}Z" fill="${c}"/>` +
      `<path d="M${f(x - s * 0.3)} ${f(by - s * 0.12)}Q${f(x)} ${f(by - s * 0.04)} ${f(x + s * 0.32)} ${f(by - s * 0.14)}" fill="none" stroke="${c3}" stroke-width="${f(s * 0.035)}" stroke-dasharray="${f(s * 0.02)} ${f(s * 0.06)}" stroke-linecap="round"/>` +
      `<path d="M${f(x)} ${f(fy - s * 0.32)}C${f(x + s * 0.16)} ${f(fy - s * 0.08)} ${f(x + s * 0.14)} ${f(fy + s * 0.1)} ${f(x)} ${f(fy + s * 0.12)}C${f(x - s * 0.14)} ${f(fy + s * 0.1)} ${f(x - s * 0.16)} ${f(fy - s * 0.08)} ${f(x)} ${f(fy - s * 0.32)}Z" fill="url(#${fid})"/>`;
  }
  return out;
};

/** A kalash: a brass pot with mango leaves and a coconut, tied with red thread. */
const kalash: Orn = ({ w, h, c, c2, c3 }) => {
  const cx = w / 2;
  const potTop = h * 0.5;
  const R = w * 0.3;
  let lv = "";
  for (const [a, l] of [[-62, 0.36], [-34, 0.42], [-8, 0.45], [8, 0.45], [34, 0.42], [62, 0.36]] as [number, number][]) {
    lv += `<g transform="translate(${f(cx)} ${f(potTop - h * 0.02)}) rotate(${a})"><path d="${petal(h * l, h * l * 0.3, 0.42)}" fill="${c2}"/><path d="M0 0V${f(-h * l * 0.9)}" stroke="${c}" stroke-width="1.6" opacity=".4"/></g>`;
  }
  const bodyY = potTop + h * 0.26;
  return (
    lv +
    // coconut with its tuft
    `<ellipse cx="${f(cx)}" cy="${f(potTop - h * 0.14)}" rx="${f(w * 0.13)}" ry="${f(h * 0.12)}" fill="#8a5a2b"/>` +
    `<path d="M${f(cx)} ${f(potTop - h * 0.26)}l${f(-w * 0.04)} ${f(-h * 0.06)}M${f(cx)} ${f(potTop - h * 0.26)}l${f(w * 0.04)} ${f(-h * 0.06)}M${f(cx)} ${f(potTop - h * 0.26)}v${f(-h * 0.07)}" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>` +
    // rim, neck and body
    `<rect x="${f(cx - w * 0.26)}" y="${f(potTop - h * 0.02)}" width="${f(w * 0.52)}" height="${f(h * 0.05)}" rx="${f(h * 0.02)}" fill="${c}"/>` +
    `<path d="M${f(cx - w * 0.17)} ${f(potTop + h * 0.03)}Q${f(cx - w * 0.15)} ${f(potTop + h * 0.1)} ${f(cx - R)} ${f(bodyY - h * 0.04)}A${f(R)} ${f(R * 0.9)} 0 0 0 ${f(cx + R)} ${f(bodyY - h * 0.04)}Q${f(cx + w * 0.15)} ${f(potTop + h * 0.1)} ${f(cx + w * 0.17)} ${f(potTop + h * 0.03)}Z" fill="${c}"/>` +
    // red thread and a band of dots
    `<path d="M${f(cx - w * 0.17)} ${f(potTop + h * 0.07)}Q${f(cx)} ${f(potTop + h * 0.1)} ${f(cx + w * 0.17)} ${f(potTop + h * 0.07)}" fill="none" stroke="${c3}" stroke-width="${f(h * 0.018)}"/>` +
    `<path d="M${f(cx - R * 0.92)} ${f(bodyY)}Q${f(cx)} ${f(bodyY + h * 0.06)} ${f(cx + R * 0.92)} ${f(bodyY)}" fill="none" stroke="${c3}" stroke-width="${f(h * 0.012)}" stroke-dasharray="${f(h * 0.004)} ${f(h * 0.03)}" stroke-linecap="round"/>` +
    `<circle cx="${f(cx)}" cy="${f(bodyY + h * 0.12)}" r="${f(w * 0.05)}" fill="none" stroke="${c3}" stroke-width="${f(h * 0.01)}"/>` +
    `<ellipse cx="${f(cx)}" cy="${f(h * 0.985)}" rx="${f(w * 0.2)}" ry="${f(h * 0.015)}" fill="${c}"/>`
  );
};

/** Two dandiya sticks crossed, with bands and tassels. */
const dandiya: Orn = ({ w, h, c, c2, c3 }) => {
  const sw = Math.min(w, h) * 0.055;
  const stick = (x1: number, y1: number, x2: number, y2: number) => {
    let bands = "";
    for (const t of [0.12, 0.2, 0.5, 0.8, 0.88]) {
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      bands += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(sw * 0.62)}" fill="${t === 0.5 ? c3 : c2}"/>`;
    }
    let tassel = "";
    for (let k = -2; k <= 2; k++) tassel += `<path d="M${f(x2)} ${f(y2)}l${f(k * sw * 0.18)} ${f(sw * 2.4)}" stroke="${c3}" stroke-width="${f(sw * 0.16)}" stroke-linecap="round"/>`;
    return `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${c}" stroke-width="${f(sw)}" stroke-linecap="round"/>${bands}${tassel}`;
  };
  return stick(w * 0.1, h * 0.08, w * 0.86, h * 0.84) + stick(w * 0.9, h * 0.08, w * 0.14, h * 0.84);
};

/** A crescent moon with a star in its arms. */
const crescent: Orn = ({ w, h, c, p, uid }) => {
  const R = Math.min(w, h) / 2;
  const id = `${uid}-cm`;
  return (
    `<defs><mask id="${id}"><rect width="${w}" height="${h}" fill="#fff"/><circle cx="${f(w / 2 + R * 0.38)}" cy="${f(h / 2 - R * 0.22)}" r="${f(R * 0.84)}" fill="#000"/></mask></defs>` +
    `<circle cx="${f(w / 2)}" cy="${f(h / 2)}" r="${f(R)}" fill="${c}" mask="url(#${id})"/>` +
    (p.star === 0 ? "" : `<polygon points="${starPts(w / 2 + R * 0.42, h / 2 - R * 0.05, R * 0.22, R * 0.09, 5, -70)}" fill="${c}"/>`)
  );
};

/** A band of eight-pointed stars joined by lines, edged above and below. */
const starband: Orn = ({ w, h, c, p }) => {
  const s = p.s ?? h * 0.7;
  const cy = h / 2;
  let out = `<path d="M0 2H${w}M0 ${h - 2}H${w}" stroke="${c}" stroke-width="2.5"/>`;
  const n = Math.max(1, Math.round(w / (s * 1.6)));
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const x = step * (i + 0.5);
    const sq = (rot: number) => `<rect x="${f(x - s * 0.33)}" y="${f(cy - s * 0.33)}" width="${f(s * 0.66)}" height="${f(s * 0.66)}" transform="rotate(${rot} ${f(x)} ${f(cy)})"/>`;
    out += `<g fill="none" stroke="${c}" stroke-width="2">${sq(0)}${sq(45)}<circle cx="${f(x)}" cy="${f(cy)}" r="${f(s * 0.16)}"/></g>`;
    if (i < n - 1) out += `<path d="M${f(x + s * 0.47)} ${f(cy)}H${f(x + step - s * 0.47)}" stroke="${c}" stroke-width="2"/><circle cx="${f(x + step / 2)}" cy="${f(cy)}" r="4" fill="${c}"/>`;
  }
  return out;
};

/** Stage spotlights: beams fanning down from lamps along the top (p.n beams). */
const spotlights: Orn = ({ w, h, c, c2, p, uid }) => {
  const n = p.n ?? 4;
  const id = `${uid}-sb`;
  let out = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}" stop-opacity=".55"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></linearGradient></defs>`;
  for (let i = 0; i < n; i++) {
    const x = (w * (i + 0.5)) / n;
    const lean = (i - (n - 1) / 2) * w * 0.12;
    const spread = w * 0.16;
    out += `<path d="M${f(x - 10)} 30L${f(x + 10)} 30L${f(x + lean + spread)} ${h}L${f(x + lean - spread)} ${h}Z" fill="url(#${id})"/>`;
    out += `<rect x="${f(x - 18)}" y="6" width="36" height="26" rx="6" fill="${c}"/><rect x="${f(x - 12)}" y="28" width="24" height="6" rx="2" fill="${c2}"/>`;
  }
  return out;
};

/** An art deco sunburst: rays and arcs fanning up from the middle of the bottom edge. */
const decofan: Orn = ({ w, h, c, p }) => {
  const cx = w / 2;
  const cy = h;
  const R = Math.min(w / 2, h);
  const sw = p.sw ?? 2;
  let rays = "";
  const n = p.n ?? 17;
  for (let i = 0; i < n; i++) {
    const a = 180 + ((i + 0.5) * 180) / n;
    const long = i % 2 === 0;
    const [x1, y1] = polar(cx, cy, R * 0.22, a);
    const [x2, y2] = polar(cx, cy, R * (long ? 1 : 0.82), a);
    rays += `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
    if (long) {
      const [dx, dy] = polar(cx, cy, R * 1.0, a);
      rays += `<circle cx="${dx}" cy="${dy}" r="${f(sw * 2.2)}" fill="${c}" stroke="none"/>`;
    }
  }
  const arc = (r: number) => `<path d="M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(cy)}"/>`;
  return `<g fill="none" stroke="${c}" stroke-width="${sw}">${rays}${arc(R * 0.22)}${arc(R * 0.62)}${arc(R * 0.66)}</g><path d="M${f(cx - R * 0.16)} ${f(cy)}A${f(R * 0.16)} ${f(R * 0.16)} 0 0 1 ${f(cx + R * 0.16)} ${f(cy)}Z" fill="${c}"/>`;
};

/** An art deco frame: a fine outer line and an inner one with stepped corners and diamonds top and bottom. */
const decoframe: Orn = ({ w, h, c, p }) => {
  const sw = p.sw ?? 2;
  const g = p.gap ?? 18;
  const st = p.step ?? 26;
  const x = g;
  const y = g;
  const x2 = w - g;
  const y2 = h - g;
  const inner = `M${x + st} ${y}H${x2 - st}V${y + st}H${x2}V${y2 - st}H${x2 - st}V${y2}H${x + st}V${y2 - st}H${x}V${y + st}H${x + st}Z`;
  const dia = (cx: number, cy: number) => `<path d="M${f(cx)} ${f(cy - 12)}L${f(cx + 12)} ${f(cy)}L${f(cx)} ${f(cy + 12)}L${f(cx - 12)} ${f(cy)}Z" fill="${c}"/>`;
  return (
    `<rect x="${f(sw / 2)}" y="${f(sw / 2)}" width="${f(w - sw)}" height="${f(h - sw)}" fill="none" stroke="${c}" stroke-width="${f(sw * 0.6)}"/>` +
    `<path d="${inner}" fill="none" stroke="${c}" stroke-width="${sw}"/>` +
    dia(w / 2, y) + dia(w / 2, y2)
  );
};

/** A cluster of balloons on curling strings gathered at the bottom. */
const balloons: Orn = ({ w, h, c, cs }) => {
  const knotX = w * 0.48;
  const knotY = h;
  const items: [number, number, number][] = [[0.3, 0.3, 0.2], [0.62, 0.22, 0.23], [0.45, 0.46, 0.19], [0.8, 0.44, 0.17], [0.16, 0.56, 0.15]];
  let strings = "";
  let shapes = "";
  items.forEach(([tx, ty, ts], i) => {
    const x = tx * w;
    const y = ty * h;
    const r = ts * w;
    const col = pick(cs, i, c);
    strings += `<path d="M${f(x)} ${f(y + r * 1.18)}C${f(x + r * 0.3)} ${f(y + r * 1.7)} ${f(knotX - (knotX - x) * 0.3)} ${f(knotY - h * 0.2)} ${f(knotX)} ${f(knotY)}" fill="none" stroke="${c}" stroke-width="1.6" opacity=".6"/>`;
    shapes +=
      `<path d="M${f(x)} ${f(y - r)}C${f(x + r * 1.05)} ${f(y - r)} ${f(x + r * 0.95)} ${f(y + r * 0.7)} ${f(x)} ${f(y + r * 1.1)}C${f(x - r * 0.95)} ${f(y + r * 0.7)} ${f(x - r * 1.05)} ${f(y - r)} ${f(x)} ${f(y - r)}Z" fill="${col}"/>` +
      `<path d="M${f(x - r * 0.12)} ${f(y + r * 1.22)}L${f(x)} ${f(y + r * 1.06)}L${f(x + r * 0.12)} ${f(y + r * 1.22)}Z" fill="${col}"/>` +
      `<path d="M${f(x - r * 0.55)} ${f(y - r * 0.25)}Q${f(x - r * 0.5)} ${f(y - r * 0.7)} ${f(x - r * 0.12)} ${f(y - r * 0.78)}" fill="none" stroke="#fff" stroke-width="${f(r * 0.1)}" stroke-linecap="round" opacity=".45"/>`;
  });
  return strings + shapes;
};

export const ORNAMENTS = {
  frame, corners, divider, archsimple, arch, jali,
  sparkles, glitter, stars, confetti, bubbles, snow, music, mirrors, gulal,
  toran, swag, strand, bells, lights, kandil, fanoos, mobile, clouds,
  leaves, eucalyptus, florals, wreath, laurel, sunflower, lotus, mandala, henna, bandhani, dots,
  rings, glasses, house, diyas, kalash, dandiya, crescent, starband, spotlights, decofan, decoframe, balloons,
  // the palace hall (lib/hall.ts)
  velvet, drape, festoon, chandelier, candelabra, arcade, stairs, roses,
} satisfies Record<string, Orn>;

export type OrnId = keyof typeof ORNAMENTS;
export const isOrnId = (v: unknown): v is OrnId => typeof v === "string" && v in ORNAMENTS;

/** A paisley on its own, for templates that want one as a motif. */
export const paisleyMotif = paisley;
