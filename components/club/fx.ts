"use client";

/**
 * The night sky behind every scene: golden stars that twinkle and, when the host keeps it on, a few
 * pieces of confetti drifting down. With reduced motion the stars are drawn once and nothing moves.
 */
export type SkyOptions = { confetti: boolean; sparkle: boolean; reduced: boolean; gold: string; ivory: string; velvet: string };

type Star = { x: number; y: number; r: number; p: number; s: number };
type Bit = { x: number; y: number; w: number; h: number; vy: number; vx: number; a: number; va: number; c: string; ph: number };

export function startSky(canvas: HTMLCanvasElement, o: SkyOptions): () => void {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  let w = 0;
  let h = 0;
  let stars: Star[] = [];
  let bits: Bit[] = [];
  let raf = 0;
  let last = 0;
  const colors = [o.gold, o.ivory, o.velvet, "#46c2b6", o.gold];

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(220, (w * h) / 5200));
    stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h * 0.85, r: 0.4 + Math.random() * 1.3, p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.6 }));
    const m = o.confetti && !o.reduced ? Math.round(Math.min(26, w / 18)) : 0;
    bits = Array.from({ length: m }, () => newBit(true));
    if (o.reduced) draw(0);
  };

  const newBit = (anywhere: boolean): Bit => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -12,
    w: 4 + Math.random() * 4,
    h: 6 + Math.random() * 6,
    vy: 14 + Math.random() * 22,
    vx: -6 + Math.random() * 12,
    a: Math.random() * 6.28,
    va: -2 + Math.random() * 4,
    c: colors[Math.floor(Math.random() * colors.length)],
    ph: Math.random() * 6.28,
  });

  const draw = (t: number) => {
    g.clearRect(0, 0, w, h);
    for (const s of stars) {
      const tw = o.reduced || !o.sparkle ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(s.p + (t / 1000) * s.s));
      g.globalAlpha = tw;
      g.fillStyle = o.gold;
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, 6.283);
      g.fill();
      if (s.r > 1.45 && o.sparkle) {
        g.globalAlpha = tw * 0.5;
        g.fillRect(s.x - s.r * 3, s.y - 0.3, s.r * 6, 0.6);
        g.fillRect(s.x - 0.3, s.y - s.r * 3, 0.6, s.r * 6);
      }
    }
    g.globalAlpha = 0.85;
    for (const b of bits) {
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.scale(1, Math.cos(b.ph + t / 400));
      g.fillStyle = b.c;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      g.restore();
    }
    g.globalAlpha = 1;
  };

  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i];
      b.y += b.vy * dt;
      b.x += (b.vx + Math.sin(t / 900 + b.ph) * 10) * dt;
      b.a += b.va * dt;
      if (b.y > h + 12) bits[i] = newBit(false);
    }
    draw(t);
    raf = requestAnimationFrame(frame);
  };

  const onVis = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !o.reduced) raf = requestAnimationFrame(frame);
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVis);
  if (!o.reduced) raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVis);
  };
}

// ---------------------------------------------------------------- fireworks at midnight

export type FireworksOptions = {
  colors: string[];
  /** Called as each rocket bursts (for its sound). */
  onBurst?: (kind: Burst) => void;
  /** How long rockets keep going up; the last sparks fade a little after. */
  seconds?: number;
};
export type Burst = "peony" | "ring" | "willow";

type Rocket = { x: number; y: number; vx: number; vy: number; apex: number; color: string; kind: Burst };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; drag: number; fall: number };

/**
 * Fireworks over the finale: an opening volley, then a rocket every second or so until `seconds` have
 * passed. Each rocket climbs, slows and bursts: a peony (sparks every way), a ring, or a gold willow
 * that droops and lingers. The canvas stays clear between sparks, so the page shows through. Pauses
 * while the page is hidden; the returned function stops it.
 */
export function startFireworks(canvas: HTMLCanvasElement, o: FireworksOptions): () => void {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const seconds = o.seconds ?? 14;
  let w = 0;
  let h = 0;
  let unit = 1;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let nextLaunch = 0;
  let volley = 0;
  const rockets: Rocket[] = [];
  const sparks: Spark[] = [];
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = Math.max(0.6, Math.min(w, h * 0.75) / 600);
  };

  const launch = () => {
    const x = w * (0.15 + Math.random() * 0.7);
    const apex = h * (0.14 + Math.random() * 0.3);
    // Fast enough to reach the apex as gravity slows it.
    const vy = -Math.sqrt(2 * 520 * unit * (h - apex)) * (0.96 + Math.random() * 0.06);
    rockets.push({ x, y: h + 6, vx: (w / 2 - x) * 0.06 * Math.random(), vy, apex, color: pick(o.colors), kind: pick<Burst>(["peony", "peony", "ring", "willow"]) });
  };

  const burst = (r: Rocket) => {
    const n = r.kind === "ring" ? 46 : r.kind === "willow" ? 64 : 78;
    const second = r.kind === "peony" ? pick(o.colors) : r.color;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r.kind === "ring" ? 0 : Math.random() * 0.3);
      const sp = (r.kind === "ring" ? 210 : r.kind === "willow" ? 110 + Math.random() * 90 : 70 + Math.random() * 200) * unit;
      const willow = r.kind === "willow";
      sparks.push({
        x: r.x, y: r.y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0, max: willow ? 2.6 + Math.random() * 0.8 : 1.3 + Math.random() * 0.7,
        color: willow ? r.color : i % 3 === 0 ? second : r.color,
        size: (willow ? 1.6 : 2.2) * unit,
        drag: willow ? 1.6 : 2.4,
        fall: (willow ? 90 : 140) * unit,
      });
    }
    o.onBurst?.(r.kind);
  };

  const frame = (t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    clock += dt;
    // The opening volley, then one at a time.
    if (clock < seconds && clock >= nextLaunch) {
      launch();
      volley++;
      nextLaunch = clock + (volley < 5 ? 0.32 + Math.random() * 0.2 : 0.8 + Math.random() * 0.7);
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += 520 * unit * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.vy >= -30 * unit || r.y <= r.apex) {
        burst(r);
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const k = Math.exp(-s.drag * dt);
      s.vx *= k;
      s.vy = s.vy * k + s.fall * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life += dt;
      if (s.life >= s.max) sparks.splice(i, 1);
    }

    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const r of rockets) {
      g.strokeStyle = r.color;
      g.globalAlpha = 0.9;
      g.lineWidth = 2.2 * unit;
      g.beginPath();
      g.moveTo(r.x, r.y);
      g.lineTo(r.x - r.vx * 0.05, r.y - r.vy * 0.05);
      g.stroke();
    }
    for (const s of sparks) {
      const left = 1 - s.life / s.max;
      // Sparks flicker as they die.
      g.globalAlpha = Math.max(0, left * (left < 0.35 ? 0.5 + Math.random() * 0.5 : 1));
      g.strokeStyle = s.color;
      g.lineWidth = s.size;
      g.beginPath();
      g.moveTo(s.x, s.y);
      g.lineTo(s.x - s.vx * 0.045, s.y - s.vy * 0.045);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (clock >= seconds && !rockets.length && !sparks.length) {
      g.clearRect(0, 0, w, h);
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const onVis = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (!document.hidden && (clock < seconds || sparks.length)) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVis);
  raf = requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVis);
  };
}
