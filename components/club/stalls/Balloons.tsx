"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  BALLOONS, BALLOON_R, FIELD_H, SHOT_MIN, SKY_LINE, SLING, STAR_SPEED,
  aimFromPull, angleOf, balloonAt, clampAim, dirOf, hitBalloon, layBalloons, resultLine, seeded,
  type Balloon, type Pt, type Rng,
} from "@/lib/clubgames";
import StallShell, { PrizeCards, type StallProps } from "../StallShell";
import { gameRng, testing } from "../play";
import { sound } from "../sound";
import { useRepeat } from "./hold";

const TINTS = ["#e4533d", "#f2b134", "#38b6a8", "#9a6ad8", "#e9719b", "#4a86e0"];
const STEP = (4 * Math.PI) / 180;
/** How far the pouch follows a pull before the band is at full stretch. */
const PULL_MAX = 0.12;

type Opts = {
  prizes: readonly string[]; shots: number; pops: number; reduced: boolean; rng: Rng; stall: string;
  onShots: (n: number) => void; onPop: (prize: string, total: number) => void; onMiss: () => void; onEnd: (won: string[]) => void;
};
type Engine = {
  destroy: () => void; fire: () => void; turn: (by: number) => void;
  down: (e: RPointerEvent) => void; move: (e: RPointerEvent) => void; up: (e: RPointerEvent) => void; cancel: () => void;
};
type Star = { t0: number; dir: Pt; target: Balloon | null; hitT: number; life: number };
type Burst = { p: Pt; t0: number; tint: string };

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = k > 0 ? 255 : 0;
  const f = Math.abs(k);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  g.closePath();
}

/**
 * The balloon sky on a canvas: twelve balloons rising and swaying, a slingshot on the counter, and the
 * shooting stars. Drawn in field units (the canvas is scaled so its width is 1). Each shot is decided
 * when it leaves the slingshot (hitBalloon against where the balloons are then); the star then flies to
 * meet it. One star flies at a time.
 */
function startBalloons(canvas: HTMLCanvasElement, o: Opts): Engine {
  const g = canvas.getContext("2d");
  const balloons = layBalloons(o.prizes, o.rng);
  const decor = seeded(2027);
  const sky = Array.from({ length: 34 }, () => ({ x: decor(), y: decor() * 0.95, r: 0.0015 + decor() * 0.0025, p: decor() * 6.28 }));
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  const bt = () => (o.reduced ? 0 : now());
  let W = 0;
  let dpr = 1;
  let sprites: HTMLCanvasElement[] = [];
  let aim = Math.PI / 2;
  let start: Pt | null = null;
  let pull: Pt | null = null;
  let pointer = -1;
  let shots = o.shots;
  const won: string[] = [];
  let star: Star | null = null;
  const bursts: Burst[] = [];
  let ended = false;
  let raf = 0;
  let timer = 0;
  let alive = true;

  const sprite = (tint: string) => {
    const rx = BALLOON_R * W * dpr;
    const ry = rx * 1.16;
    const c = document.createElement("canvas");
    c.width = Math.ceil(rx * 2.4);
    c.height = Math.ceil(ry * 2.5);
    const s = c.getContext("2d");
    if (!s) return c;
    const cx = c.width / 2;
    const cy = ry * 1.1;
    const grad = s.createRadialGradient(cx - rx * 0.35, cy - ry * 0.42, rx * 0.08, cx, cy, ry * 1.15);
    grad.addColorStop(0, shade(tint, 0.45));
    grad.addColorStop(0.5, tint);
    grad.addColorStop(1, shade(tint, -0.4));
    s.fillStyle = grad;
    s.beginPath();
    s.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    s.fill();
    s.fillStyle = shade(tint, -0.3);
    s.beginPath();
    s.moveTo(cx - rx * 0.13, cy + ry + rx * 0.14);
    s.lineTo(cx, cy + ry - rx * 0.05);
    s.lineTo(cx + rx * 0.13, cy + ry + rx * 0.14);
    s.closePath();
    s.fill();
    s.fillStyle = "rgba(255,255,255,0.5)";
    s.beginPath();
    s.ellipse(cx - rx * 0.4, cy - ry * 0.42, rx * 0.16, ry * 0.27, -0.55, 0, Math.PI * 2);
    s.fill();
    return c;
  };

  const resize = () => {
    W = canvas.clientWidth;
    if (!W) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(W * FIELD_H * dpr);
    sprites = TINTS.map(sprite);
  };

  const field = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.width };
  };
  const client = (p: Pt) => {
    const r = canvas.getBoundingClientRect();
    return { x: r.left + p.x * r.width, y: r.top + p.y * r.width };
  };
  const at = (t: number) => balloons.map((b) => ({ ...balloonAt(b, t), id: b.id, popped: b.popped }));

  const finish = (delay: number) => {
    ended = true;
    timer = window.setTimeout(() => alive && o.onEnd([...won]), delay);
  };
  const check = () => {
    if (ended) return;
    if (won.length >= o.pops) finish(o.reduced ? 300 : 950);
    else if (shots <= 0) finish(o.reduced ? 300 : 700);
  };

  const fire = (dir?: Pt) => {
    if (ended || star || shots <= 0) return;
    sound.unlock();
    const d = dir ?? dirOf(aim);
    shots -= 1;
    o.onShots(shots);
    const hit = hitBalloon(at(bt()), SLING, d);
    const target = hit ? balloons[hit.id] : null;
    const along = hit ? (hit.x - SLING.x) * d.x + (hit.y - SLING.y) * d.y : 0;
    star = {
      t0: now(), dir: d, target,
      hitT: o.reduced ? 0 : Math.max(0, along - BALLOON_R) / STAR_SPEED,
      life: o.reduced ? 0 : 1.75 / STAR_SPEED,
    };
    sound.sfx("whoosh");
  };

  const update = () => {
    if (!star) return;
    const el = now() - star.t0;
    if (star.target && el >= star.hitT) {
      const b = star.target;
      b.popped = true;
      won.push(b.prize);
      if (!o.reduced) bursts.push({ p: balloonAt(b, bt()), t0: now(), tint: TINTS[b.tint % TINTS.length] });
      star = null;
      sound.sfx("pop");
      o.onPop(b.prize, won.length);
      check();
    } else if (!star.target && el >= star.life) {
      star = null;
      sound.sfx("miss");
      o.onMiss();
      check();
    }
  };

  const draw = () => {
    if (!g || !W) return;
    const t = now();
    const tb = bt();
    g.setTransform(W * dpr, 0, 0, W * dpr, 0, 0);
    g.clearRect(0, 0, 1, FIELD_H);

    // the night over the fair
    const night = g.createLinearGradient(0, 0, 0, SKY_LINE);
    night.addColorStop(0, "rgba(6,10,30,0.92)");
    night.addColorStop(1, "rgba(40,30,70,0.85)");
    g.fillStyle = night;
    g.fillRect(0, 0, 1, SKY_LINE);
    g.fillStyle = "#ffe7a8";
    for (const s of sky) {
      g.globalAlpha = o.reduced ? 0.7 : 0.35 + 0.45 * Math.abs(Math.sin(s.p + t * 1.3));
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // balloons: strings first, then the balloons over them
    const rx = BALLOON_R;
    const ry = rx * 1.16;
    g.strokeStyle = "rgba(255,240,215,0.55)";
    g.lineWidth = 0.0028;
    const pos = balloons.map((b) => balloonAt(b, tb));
    balloons.forEach((b, i) => {
      if (b.popped) return;
      const p = pos[i];
      const k = p.y + ry + rx * 0.14;
      const sway = o.reduced ? 0 : Math.sin(b.phase + tb * 1.7) * 0.012;
      g.beginPath();
      g.moveTo(p.x, k);
      g.quadraticCurveTo(p.x + sway, k + 0.06, p.x - sway * 0.6, k + 0.12);
      g.stroke();
    });
    balloons.forEach((b, i) => {
      if (b.popped) return;
      const p = pos[i];
      const sp = sprites[b.tint % sprites.length];
      if (!sp) return;
      const w = sp.width / (W * dpr);
      const h = sp.height / (W * dpr);
      g.drawImage(sp, p.x - w / 2, p.y - ry * 1.1, w, h);
    });

    // pops: shards flying out and a ring of light
    for (let i = bursts.length - 1; i >= 0; i--) {
      const u = bursts[i];
      const e = t - u.t0;
      if (e > 0.6) {
        bursts.splice(i, 1);
        continue;
      }
      g.globalAlpha = Math.max(0, 1 - e / 0.6);
      g.strokeStyle = "#fff3c9";
      g.lineWidth = 0.004;
      g.beginPath();
      g.arc(u.p.x, u.p.y, rx * (1 + e * 3), 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = u.tint;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + 0.3;
        const d = rx * 0.6 + e * 0.42;
        g.save();
        g.translate(u.p.x + Math.cos(a) * d, u.p.y + Math.sin(a) * d + e * e * 0.3);
        g.rotate(a + e * 9);
        g.fillRect(-0.007, -0.0035, 0.014, 0.007);
        g.restore();
      }
      g.globalAlpha = 1;
    }

    // the counter, with pennants along its edge
    const wood = g.createLinearGradient(0, SKY_LINE, 0, FIELD_H);
    wood.addColorStop(0, "#5a1d26");
    wood.addColorStop(1, "#2a0c12");
    g.fillStyle = wood;
    g.fillRect(0, SKY_LINE, 1, FIELD_H - SKY_LINE);
    for (let i = 0; i < 20; i++) {
      g.fillStyle = i % 2 ? "#f4ead5" : o.stall;
      g.beginPath();
      g.moveTo(i * 0.05, SKY_LINE);
      g.lineTo(i * 0.05 + 0.05, SKY_LINE);
      g.lineTo(i * 0.05 + 0.025, SKY_LINE + 0.034);
      g.closePath();
      g.fill();
    }
    g.fillStyle = "#c9a45c";
    g.fillRect(0, SKY_LINE - 0.003, 1, 0.006);

    // the aim: a trail of dots from the slingshot
    if (!ended && !star && shots > 0) {
      const d = dirOf(aim);
      g.fillStyle = "#ffd98a";
      for (let i = 1; i <= 9; i++) {
        g.globalAlpha = 0.85 * (1 - i / 10);
        g.beginPath();
        g.arc(SLING.x + d.x * 0.065 * i, SLING.y + d.y * 0.065 * i, 0.0055, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    // the slingshot: fork, bands and the pouch (pulled back while the guest drags)
    const pl = pull ? Math.hypot(pull.x, pull.y) : 0;
    const k = pl > PULL_MAX ? PULL_MAX / pl : 1;
    const pouch = pull ? { x: SLING.x + pull.x * k, y: SLING.y + pull.y * k } : { x: SLING.x, y: SLING.y + 0.012 };
    const tipL = { x: SLING.x - 0.048, y: SLING.y - 0.032 };
    const tipR = { x: SLING.x + 0.048, y: SLING.y - 0.032 };
    g.lineCap = "round";
    g.strokeStyle = "#3b160e";
    g.lineWidth = 0.006;
    g.beginPath();
    g.moveTo(tipL.x, tipL.y);
    g.lineTo(pouch.x, pouch.y);
    g.stroke();
    g.strokeStyle = "#8a5a2b";
    g.lineWidth = 0.019;
    g.beginPath();
    g.moveTo(SLING.x, FIELD_H - 0.012);
    g.lineTo(SLING.x, SLING.y + 0.06);
    g.moveTo(SLING.x, SLING.y + 0.062);
    g.quadraticCurveTo(SLING.x - 0.046, SLING.y + 0.03, tipL.x, tipL.y);
    g.moveTo(SLING.x, SLING.y + 0.062);
    g.quadraticCurveTo(SLING.x + 0.046, SLING.y + 0.03, tipR.x, tipR.y);
    g.stroke();
    g.strokeStyle = "#c08a4e";
    g.lineWidth = 0.005;
    g.beginPath();
    g.moveTo(SLING.x - 0.004, FIELD_H - 0.02);
    g.lineTo(SLING.x - 0.004, SLING.y + 0.06);
    g.stroke();
    g.strokeStyle = "#3b160e";
    g.lineWidth = 0.006;
    g.beginPath();
    g.moveTo(tipR.x, tipR.y);
    g.lineTo(pouch.x, pouch.y);
    g.stroke();
    if (!ended && !star && shots > 0) {
      g.fillStyle = "#ffd98a";
      starPath(g, pouch.x, pouch.y, 0.016);
      g.fill();
    }

    // the shooting star in flight, with its trail
    if (star) {
      const e = Math.min(now() - star.t0, star.target ? star.hitT : star.life);
      const p = { x: SLING.x + star.dir.x * STAR_SPEED * e, y: SLING.y + star.dir.y * STAR_SPEED * e };
      const tail = { x: p.x - star.dir.x * 0.16, y: p.y - star.dir.y * 0.16 };
      const tr = g.createLinearGradient(tail.x, tail.y, p.x, p.y);
      tr.addColorStop(0, "rgba(255,217,138,0)");
      tr.addColorStop(1, "rgba(255,236,190,0.9)");
      g.strokeStyle = tr;
      g.lineWidth = 0.012;
      g.beginPath();
      g.moveTo(tail.x, tail.y);
      g.lineTo(p.x, p.y);
      g.stroke();
      const glow = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 0.05);
      glow.addColorStop(0, "rgba(255,230,160,0.75)");
      glow.addColorStop(1, "rgba(255,230,160,0)");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(p.x, p.y, 0.05, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff6d8";
      starPath(g, p.x, p.y, 0.018);
      g.fill();
    }
  };

  const frame = () => {
    if (!alive) return;
    update();
    draw();
    raf = requestAnimationFrame(frame);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  raf = requestAnimationFrame(frame);

  // Tests aim through this: where the balloons are, and the drag that hits one or misses them all.
  const drag = (d: Pt) => {
    const from = { x: 0.5, y: 0.62 };
    return { from: client(from), to: client({ x: from.x - d.x * 0.2, y: from.y - d.y * 0.2 }) };
  };
  const hook = {
    kind: "balloons",
    /** The aim in radians (π/2 straight up), and whether a star is still in the air. */
    aim: () => aim,
    busy: () => !!star,
    targets: () => at(bt()).map((b) => ({ ...b, sky: b.y < SKY_LINE - BALLOON_R })),
    aimAt: (id: number) => {
      const p = balloonAt(balloons[id], bt() + (o.reduced ? 0 : 0.3));
      return drag({ x: p.x - SLING.x, y: p.y - SLING.y });
    },
    aimMiss: () => {
      for (let k = 0; k <= 60; k++) {
        for (const a of [SHOT_MIN + k * 0.02, Math.PI - SHOT_MIN - k * 0.02]) {
          const d = dirOf(a);
          if ([0, 0.3, 0.6, 0.9].every((dt) => !hitBalloon(at(bt() + (o.reduced ? 0 : dt)), SLING, d, BALLOON_R * 2.2))) return drag(d);
        }
      }
      return drag(dirOf(SHOT_MIN));
    },
  };
  if (testing()) window.__clubGame = hook;

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      if (window.__clubGame === hook) delete window.__clubGame;
    },
    fire: () => fire(),
    turn(by) {
      aim = clampAim(aim + by);
    },
    down(e) {
      if (ended || pointer !== -1) return;
      pointer = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
      start = field(e);
      pull = { x: 0, y: 0 };
    },
    move(e) {
      if (e.pointerId !== pointer || !start) return;
      const p = field(e);
      pull = { x: p.x - start.x, y: p.y - start.y };
      const d = aimFromPull(pull);
      if (d) aim = angleOf(d);
    },
    up(e) {
      if (e.pointerId !== pointer || !start) return;
      const d = pull ? aimFromPull(pull) : null;
      start = null;
      pull = null;
      pointer = -1;
      if (d) {
        aim = angleOf(d);
        fire(d);
      }
    },
    cancel() {
      start = null;
      pull = null;
      pointer = -1;
    },
  };
}

/**
 * POP YOUR BAD LUCK. Twelve balloons drift up the night, each carrying a bit of 2026's bad luck (and a
 * prize). Pull back anywhere on the sky and let go to fire a shooting star the opposite way, or aim with
 * the arrows and press Fire. The round ends after the last shot or the last pop allowed.
 */
export default function Balloons({ exp, slug, reduced, clock, saved, onResult, nav }: StallProps<string[]>) {
  const cfg = exp.games.balloons;
  const maxShots = Math.max(1, cfg.shots);
  const maxPops = Math.max(1, Math.min(cfg.pops, BALLOONS));
  const [phase, setPhase] = useState<"play" | "result">(saved ? "result" : "play");
  const [round, setRound] = useState(0);
  const [shots, setShots] = useState(maxShots);
  const [pops, setPops] = useState(0);
  const [news, setNews] = useState("");
  const [won, setWon] = useState<string[]>(saved ?? []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const eng = useRef<Engine | null>(null);
  const report = useRef(onResult);
  report.current = onResult;
  const settings = JSON.stringify([cfg.prizes, maxShots, maxPops, cfg.color]);

  useEffect(() => {
    if (phase !== "play" || !canvas.current) return;
    setShots(maxShots);
    setPops(0);
    setNews("");
    const e = startBalloons(canvas.current, {
      prizes: cfg.prizes, shots: maxShots, pops: maxPops, reduced, rng: gameRng(10 + round), stall: cfg.color,
      onShots: setShots,
      onPop: (prize, n) => {
        setPops(n);
        setNews(`Popped! ${prize}`);
      },
      onMiss: () => setNews("Missed. Aim again."),
      onEnd: (list) => {
        setWon(list);
        setPhase("result");
        sound.sfx(list.length ? "win" : "miss");
        report.current(list);
      },
    });
    eng.current = e;
    return () => {
      e.destroy();
      eng.current = null;
    };
    // The round restarts when it is replayed or the host changes this stall's settings in the preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round, reduced, settings]);

  const left = useRepeat(() => eng.current?.turn(STEP));
  const right = useRepeat(() => eng.current?.turn(-STEP));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") eng.current?.turn(STEP);
    else if (e.key === "ArrowRight") eng.current?.turn(-STEP);
    else return;
    e.preventDefault();
  };

  // The counters start the new round straight away (not a frame later, when the new round's game starts).
  const again = () => {
    setWon([]);
    setShots(maxShots);
    setPops(0);
    setNews("");
    setRound((r) => r + 1);
    setPhase("play");
  };

  const result =
    phase === "result" &&
    (won.length ? (
      <div className="st-result">
        <p className="st-sum bl-sum">{won.length} popped</p>
        <p className="st-said">{won.length >= maxPops ? "That’s every pop allowed. 2027 starts spotless." : "Every balloon you popped left a prize behind."}</p>
        <PrizeCards prizes={won} label="What you won" />
      </div>
    ) : (
      <div className="st-result">
        <p className="st-sum bl-none">Your bad luck got away this time.</p>
        <p className="st-said">Play again and chase it down.</p>
      </div>
    ));

  return (
    <StallShell
      exp={exp}
      id="balloons"
      slug={slug}
      clock={clock}
      reduced={reduced}
      finished={phase === "result"}
      result={result}
      share={resultLine("balloons", { balloons: won }, exp)}
      again="Play again"
      onAgain={again}
      nav={nav}
    >
      {phase === "play" && (
        <div className="bl">
          <div className="st-hud">
            <p className="bl-shots"><b>{shots}</b> {shots === 1 ? "shooting star" : "shooting stars"} left</p>
            <p className="bl-pops"><b>{pops}</b> of {maxPops} popped</p>
          </div>
          <div className="bl-field">
            <canvas
              ref={canvas}
              className="bl-canvas"
              aria-hidden="true"
              onPointerDown={(e) => eng.current?.down(e)}
              onPointerMove={(e) => eng.current?.move(e)}
              onPointerUp={(e) => eng.current?.up(e)}
              onPointerCancel={() => eng.current?.cancel()}
            />
          </div>
          <div className="st-controls" onKeyDown={onKey}>
            <button type="button" className="st-turn bl-left" aria-label="Aim left" {...left}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="club-btn bl-fire" onClick={() => eng.current?.fire()}>Fire</button>
            <button type="button" className="st-turn bl-right" aria-label="Aim right" {...right}>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <p className="st-news" role="status">{news}</p>
        </div>
      )}
    </StallShell>
  );
}
