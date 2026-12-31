/**
 * The Midnight Club's poster for galleries and lists: a vintage carnival bill at night. Drawn in the
 * same 300 x 400 frame as the original designs' artwork, from constants only; with card, at the card's
 * 9:16 shape: the fair stands on the same ground, with more night sky above it.
 */

const NIGHT = "#0c1533";
const NIGHT2 = "#1a2a5e";
const VELVET = "#6a1629";
const GOLD = "#d4b06a";
const IVORY = "#f4ead5";
const BULB = "#ffd98a";

/** A small seeded random source, so the stars land in the same places every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const f = (n: number) => +n.toFixed(1);

function rays(cx: number, cy: number, n: number, r: number): string {
  let d = "";
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    d += `M${cx} ${cy}L${f(cx + r * Math.cos(a0))} ${f(cy + r * Math.sin(a0))}L${f(cx + r * Math.cos(a1))} ${f(cy + r * Math.sin(a1))}Z`;
  }
  return `<path d="${d}" fill="${NIGHT2}" opacity=".45"/>`;
}

/** Stars over the sky's top `h` units (n of them), with four sparkles near the top. */
function stars(n = 34, h = 250): string {
  const r = rng(2027);
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = f(12 + r() * 276);
    const y = f(10 + r() * h);
    out += `<circle cx="${x}" cy="${y}" r="${f(0.5 + r() * 1.2)}" fill="${GOLD}" opacity="${f(0.45 + r() * 0.55)}"/>`;
  }
  const spark = (x: number, y: number, s: number) =>
    `<path d="M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z" fill="${BULB}"/>`;
  return out + spark(36, 44, 7) + spark(268, 120, 5) + spark(28, 196, 4) + spark(250, 34, 4);
}

/** Bulbs around a rectangle, every `step` units. */
function bulbs(x: number, y: number, w: number, h: number, step: number): string {
  const pts: [number, number][] = [];
  for (let t = 0; t <= w; t += step) pts.push([x + t, y], [x + t, y + h]);
  for (let t = step; t < h; t += step) pts.push([x, y + t], [x + w, y + t]);
  return pts
    .map(([px, py], i) => `<circle cx="${f(px)}" cy="${f(py)}" r="2.6" fill="${i % 3 ? BULB : IVORY}"/>`)
    .join("");
}

function wheel(cx: number, cy: number, r: number): string {
  let spokes = "";
  let cars = "";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = f(cx + r * Math.cos(a));
    const y = f(cy + r * Math.sin(a));
    spokes += `M${cx} ${cy}L${x} ${y}`;
    cars += `<rect x="${f(x - 4)}" y="${f(y + 1)}" width="8" height="7" rx="2" fill="${VELVET}" stroke="${GOLD}" stroke-width=".8"/>`;
  }
  return (
    `<g fill="none" stroke="${GOLD}" stroke-width="1.2" opacity=".9"><circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${f(r * 0.7)}" opacity=".6"/><path d="${spokes}" opacity=".7"/>` +
    `<path d="M${cx} ${cy}L${cx - 30} ${cy + r + 34}M${cx} ${cy}L${cx + 30} ${cy + r + 34}" stroke-width="2"/></g>` +
    cars +
    `<circle cx="${cx}" cy="${cy}" r="4" fill="${GOLD}"/>`
  );
}

function tent(x: number, w: number, h: number, base: number): string {
  const top = base - h;
  const mid = x + w / 2;
  const stripes = [0.2, 0.4, 0.6, 0.8]
    .map((t) => `<path d="M${mid} ${top}L${f(x + w * t)} ${base}" stroke="${GOLD}" stroke-width="1" opacity=".55"/>`)
    .join("");
  let scallop = `M${x} ${base}`;
  const n = 6;
  for (let i = 0; i < n; i++) scallop += `q${f(w / n / 2)} 7 ${f(w / n)} 0`;
  return (
    `<path d="M${mid} ${top}L${x + w} ${base}L${x} ${base}Z" fill="${VELVET}"/>` + stripes +
    `<path d="${scallop}" fill="${VELVET}" stroke="${GOLD}" stroke-width="1"/>` +
    `<path d="M${mid} ${top}v-12" stroke="${GOLD}" stroke-width="1.2"/><path d="M${mid} ${top - 12}l9 3-9 3Z" fill="${BULB}"/>`
  );
}

/** The poster as SVG markup. */
export function clubPosterSvg(label = "The Midnight Club", opts: { card?: boolean } = {}): string {
  const sign =
    `<rect x="38" y="78" width="224" height="104" rx="8" fill="${VELVET}" stroke="${GOLD}" stroke-width="3"/>` +
    `<rect x="46" y="86" width="208" height="88" rx="5" fill="none" stroke="${GOLD}" stroke-width="1" opacity=".7"/>` +
    bulbs(38, 78, 224, 104, 14) +
    `<g text-anchor="middle" style="font-family:var(--f-playfair,Georgia,serif)" font-weight="900">` +
    `<text x="150" y="108" font-size="13" letter-spacing="5" fill="${GOLD}">THE</text>` +
    `<text x="150" y="139" font-size="31" letter-spacing="1" fill="${IVORY}" stroke="${GOLD}" stroke-width=".6">MIDNIGHT</text>` +
    `<text x="150" y="169" font-size="27" letter-spacing="7" fill="${IVORY}" stroke="${GOLD}" stroke-width=".6">CLUB</text>` +
    `</g>`;
  const ribbon =
    `<path d="M70 196h160l-10 11 10 11H70l10-11Z" fill="${GOLD}"/>` +
    `<text x="150" y="211.5" text-anchor="middle" style="font-family:var(--f-dmsans,Arial,sans-serif)" font-weight="700" font-size="9.5" letter-spacing="2.4" fill="${NIGHT}">NEW YEAR 2027</text>`;
  const lights = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const x = f(14 + t * 272);
    const y = f(258 + Math.sin(t * Math.PI) * 18);
    return `<circle cx="${x}" cy="${y}" r="2.2" fill="${i % 2 ? BULB : IVORY}"/>`;
  }).join("");
  // at 9:16 everything that stands on the ground moves down; the sky, its stars and the moon fill the top
  const h = opts.card ? 1600 / 3 : 400;
  const dy = +(h - 400).toFixed(2);
  const down = (svg: string) => (dy ? `<g transform="translate(0 ${dy})">${svg}</g>` : svg);
  return (
    `<svg viewBox="0 0 300 ${+h.toFixed(2)}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">` +
    `<defs><radialGradient id="mcsky" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="${NIGHT2}"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient></defs>` +
    `<rect width="300" height="${+h.toFixed(2)}" fill="url(#mcsky)"/>` +
    down(rays(150, 130, 28, 330)) +
    (dy ? stars(52, 380) : stars()) +
    `<path d="M246 52a18 18 0 1 0 14 29 15 15 0 1 1-14-29Z" fill="${IVORY}" opacity=".9"/>` +
    down(
      `<path d="M14 258Q150 294 286 258" fill="none" stroke="${GOLD}" stroke-width=".8" opacity=".7"/>` + lights +
      wheel(78, 306, 58) +
      tent(168, 74, 62, 372) + tent(222, 64, 48, 372) +
      `<rect y="370" width="300" height="30" fill="${NIGHT}"/>` +
      `<path d="M0 370h300" stroke="${GOLD}" stroke-width="1" opacity=".6"/>` +
      sign + ribbon +
      `<text x="150" y="390" text-anchor="middle" style="font-family:var(--f-dmsans,Arial,sans-serif)" font-weight="600" font-size="8.5" letter-spacing="2" fill="${GOLD}">ONE NIGHT. FOUR GAMES.</text>`,
    ) +
    `<rect x="7" y="7" width="286" height="${+(h - 14).toFixed(2)}" rx="6" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity=".55"/>` +
    `</svg>`
  );
}
