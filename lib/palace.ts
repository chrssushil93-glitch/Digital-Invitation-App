/**
 * Where things stand in the palace hall's artwork (lib/ornaments.ts: stairs, chandelier, candelabra):
 * steps, candles and flames worked out once, so the drawing and the card's living layer (candle
 * flicker, glinting crystals; DocCard's fx) put them in exactly the same places.
 * Positions are inside the ornament's own box (w × h); the template adds the box's x and y.
 */

/** Repeatable pseudo-random numbers, so candles stand in the same places on every render. */
function rng(seed: number) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A flame: where its centre is and how big it is (its height), in the box's units. */
export type Flame = [x: number, y: number, size: number];

export type Step = { y0: number; y1: number; tread: number };
export type Candle = { x: number; y: number; h: number; w: number };

export type StairPlan = {
  cx: number;
  /** the steps, far (top) to near (bottom): where each starts and ends, and where its tread meets its riser */
  steps: Step[];
  /** half the width of the flight at height y, of its carpet, and how near that height is (0.32 far to 1 near) */
  half: (y: number) => number;
  carpet: (y: number) => number;
  near: (y: number) => number;
  /** the candles on each side, far ones first so near ones are drawn over them */
  candles: Candle[];
  flames: Flame[];
};

/** A flight of steps seen from its foot: n steps, narrowing into the distance, candles along both sides. */
export function stairPlan(w: number, h: number, n = 12, seed = 17): StairPlan {
  const cx = w / 2;
  const near = (y: number) => 0.32 + 0.68 * Math.min(1, Math.max(0, y / h));
  // the foot of the flight stops short of the box's sides, leaving room for the newel posts
  const half = (y: number) => w * 0.44 * near(y);
  const carpet = (y: number) => half(y) * 0.4;
  const ys = Array.from({ length: n + 1 }, (_, i) => h * Math.pow(i / n, 1.3));
  const steps = ys.slice(0, -1).map((y0, i) => ({ y0, y1: ys[i + 1], tread: y0 + (ys[i + 1] - y0) * 0.34 }));
  const r = rng(seed);
  const candles: Candle[] = [];
  steps.forEach((s, i) => {
    if (i < 1) return;
    const y = s.y0 + (s.tread - s.y0) * 0.75;
    const nr = near(y);
    for (const side of [-1, 1]) {
      // a cluster of two or three candles of different heights, near the balustrade; now and then a step is left bare
      if (i > 1 && r() < 0.14) continue;
      const k = r() < 0.45 ? 2 : 3;
      const outer = half(y) * 0.86;
      const gapX = 19 * nr;
      const start = outer - (r() * 0.35 + 0.05) * (half(y) - carpet(y)) * 0.5;
      for (let j = 0; j < k; j++) {
        const x = cx + side * (start - j * gapX * (0.9 + r() * 0.4));
        const tall = j === 1 ? 1.25 : j === 0 ? 0.95 : 0.7;
        const ch = 58 * nr * tall * (0.75 + r() * 0.5);
        candles.push({ x, y: y + (r() - 0.5) * 3 * nr, h: ch, w: Math.max(5, 15.5 * nr) });
      }
    }
  });
  // far candles (higher up) first; at the same height, outer ones first
  candles.sort((a, b) => a.y - b.y || Math.abs(b.x - cx) - Math.abs(a.x - cx));
  const flames: Flame[] = candles.map((c) => [c.x, c.y - c.h - c.w * 0.55, c.w * 0.95]);
  return { cx, steps, half, carpet, near, candles, flames };
}

/** One arm of the chandelier: where its candle cup is (dx from the centre, y), and whether it is at the back. */
export type Arm = { dx: number; y: number; back: boolean };

export type ChandelierPlan = {
  cx: number;
  stick: number;
  arms: Arm[];
  flames: Flame[];
  /** crystal drops hanging under the cups and at the foot, for the glints */
  drops: Flame[];
};

/** A crystal chandelier in a box w × h: two tiers of candle arms around a turned stem. */
export function chandelierPlan(w: number, h: number): ChandelierPlan {
  const cx = w / 2;
  const stick = h * 0.07;
  const arms: Arm[] = [
    // upper tier, then lower; back arms before front ones
    { dx: -0.13, y: 0.32, back: true }, { dx: 0.13, y: 0.32, back: true },
    { dx: -0.29, y: 0.35, back: false }, { dx: 0.29, y: 0.35, back: false },
    { dx: -0.22, y: 0.55, back: true }, { dx: 0.22, y: 0.55, back: true },
    { dx: -0.36, y: 0.59, back: false }, { dx: 0.36, y: 0.59, back: false },
    { dx: -0.47, y: 0.555, back: false }, { dx: 0.47, y: 0.555, back: false },
  ].map((a) => ({ dx: a.dx * w, y: a.y * h, back: a.back }));
  const flames: Flame[] = arms.map((a) => {
    const s = a.back ? 0.8 : 1;
    return [cx + a.dx, a.y - stick * s - h * 0.024 * s, h * 0.05 * s];
  });
  const drops: Flame[] = [
    ...arms.filter((a) => !a.back).map((a): Flame => [cx + a.dx, a.y + h * 0.06, h * 0.03]),
    [cx, h * 0.93, h * 0.045],
    [cx - w * 0.12, h * 0.78, h * 0.028],
    [cx + w * 0.12, h * 0.78, h * 0.028],
  ];
  return { cx, stick, arms, flames, drops };
}

export type CandelabraPlan = { cx: number; cups: { x: number; y: number; s: number }[]; stick: number; flames: Flame[] };

/** A standing five-light candelabrum in a box w × h. */
export function candelabraPlan(w: number, h: number): CandelabraPlan {
  const cx = w / 2;
  const stick = h * 0.12;
  const cups = [
    { x: cx - w * 0.42, y: h * 0.38, s: 0.9 },
    { x: cx + w * 0.42, y: h * 0.38, s: 0.9 },
    { x: cx - w * 0.22, y: h * 0.3, s: 0.95 },
    { x: cx + w * 0.22, y: h * 0.3, s: 0.95 },
    { x: cx, y: h * 0.19, s: 1 },
  ];
  const flames: Flame[] = cups.map((c) => [c.x, c.y - stick * c.s - h * 0.03 * c.s, h * 0.06 * c.s]);
  return { cx, cups, stick, flames };
}
