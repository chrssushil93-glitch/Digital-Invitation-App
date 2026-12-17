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
