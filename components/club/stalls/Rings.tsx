"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  BOTTLES, FIELD_H, FLICK_REF, HOOP_HOME, PULL_MIN, RING_CATCH, RING_FLIGHT, RING_WOBBLE, TRAY, TRAY_SPIN,
  bottleAt, flickFor, layBottles, nearMiss, onTray, resultLine, ringLanding, ringer, trayToField, wobble,
  type Bottle, type Pt, type Rng,
} from "@/lib/clubgames";
import StallShell, { PrizeCards, type StallProps } from "../StallShell";
import { gameRng, testing } from "../play";
import { sound } from "../sound";

const NEON = ["#5ef2e0", "#ff6fb5", "#ffd25e"];
const TRAY_RY = TRAY.rx * TRAY.squash;

type Opts = {
  prizes: readonly string[]; rings: number; wins: number; reduced: boolean; rng: Rng; stall: string;
  onHoops: (n: number) => void; onWin: (prize: string, total: number) => void; onMiss: (why: string) => void;
  onTarget: (id: number) => void; onEnd: (won: string[]) => void;
};
type Engine = {
  destroy: () => void; toss: () => void; pick: (step: 1 | -1) => void;
  down: (e: RPointerEvent) => void; move: (e: RPointerEvent) => void; up: (e: RPointerEvent) => void; cancel: () => void;
};
type Ring = Bottle & { at?: number; hoop?: string };
type Flight = { t0: number; land: Pt; from: Pt; color: string };
type Loose = { rel: Pt; t0: number; color: string; off: boolean };

/** The words for a bottle, as the target buttons announce it. */
export const bottleName = (id: number) => (id === 0 ? "the middle bottle" : `bottle ${id}`);

/**
 * The ring toss on a canvas: a velvet tray turning slowly with nine champagne bottles, drawn back to
 * front, and a neon hoop on the counter. A swipe up flicks the hoop (its length sets how far it flies;
 * a marker shows where it will come down); the target buttons and Toss throw at the chosen bottle with
 * a little wobble. Where a hoop lands is decided by ringLanding and ringer from lib/clubgames.
 */
function startRings(canvas: HTMLCanvasElement, o: Opts): Engine {
  const g = canvas.getContext("2d");
  const bottles: Ring[] = layBottles(o.prizes, o.rng);
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;
  const spinAt = (t: number) => (o.reduced ? 0 : TRAY_SPIN * t);
  let W = 0;
  let dpr = 1;
  let hoops = o.rings;
  const won: string[] = [];
  let flight: Flight | null = null;
  const loose: Loose[] = [];
  let start: Pt | null = null;
  let swipe: Pt | null = null;
  let pointer = -1;
  let target = 0;
  let thrown = 0;
  let ended = false;
  let raf = 0;
  let timer = 0;
  let alive = true;

  const resize = () => {
    W = canvas.clientWidth;
    if (!W) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(W * FIELD_H * dpr);
  };
  const field = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.width };
  };
  const client = (p: Pt) => {
    const r = canvas.getBoundingClientRect();
    return { x: r.left + p.x * r.width, y: r.top + p.y * r.width };
  };
  /** How big things look at a point on the tray: the back is a little smaller than the front. */
  const scaleAt = (p: Pt) => 0.8 + 0.25 * ((1 - p.y) / 2);
  const hand = (): Pt => {
    if (!swipe) return HOOP_HOME;
    const k = Math.min(1, 0.14 / Math.max(0.0001, Math.hypot(swipe.x, swipe.y)));
    return { x: HOOP_HOME.x + swipe.x * 0.6 * k, y: HOOP_HOME.y + swipe.y * 0.6 * k };
  };

  const finish = (delay: number) => {
    ended = true;
    timer = window.setTimeout(() => alive && o.onEnd([...won]), delay);
  };
  const check = () => {
    if (ended) return;
    if (won.length >= o.wins) finish(o.reduced ? 300 : 1000);
    else if (hoops <= 0) finish(o.reduced ? 300 : 800);
  };
  const retarget = () => {
    if (!bottles[target].won) return;
    const open = bottles.find((b) => !b.won);
    if (open) {
      target = open.id;
      o.onTarget(target);
    }
  };

  const launch = (land: Pt, from: Pt) => {
    if (ended || flight || hoops <= 0) return;
    sound.unlock();
    hoops -= 1;
    o.onHoops(hoops);
    flight = { t0: now(), land, from, color: NEON[thrown++ % NEON.length] };
    sound.sfx("whoosh");
  };

  const land = () => {
    if (!flight || now() - flight.t0 < (o.reduced ? 0 : RING_FLIGHT)) return;
    const f = flight;
    flight = null;
    const spin = spinAt(now());
    const b = ringer(bottles, f.land, spin);
    if (b) {
      b.won = true;
      b.at = now();
      b.hoop = f.color;
      won.push(b.prize);
      sound.sfx("clink");
      sound.sfx("win");
      o.onWin(b.prize, won.length);
      retarget();
    } else {
      const rel = bottleAt(f.land, -spin);
      const off = !onTray(f.land);
      loose.push({ rel, t0: now(), color: f.color, off });
      if (nearMiss(bottles, f.land, spin)) {
        sound.sfx("clink");
        o.onMiss("So close! It clinked off the glass.");
      } else {
        sound.sfx("miss");
        o.onMiss(
          !off ? "It missed the bottles. Lead the tray a little." :
          Math.abs(f.land.x) > Math.abs(f.land.y) ? "Wide of the tray. Flick a little straighter." :
          f.land.y < 0 ? "Too short. Flick a little harder." : "Too far. Flick a little softer.",
        );
      }
    }
    check();
  };

  const hoopShape = (x: number, y: number, rx: number, ry: number, color: string, a0 = 0, a1 = Math.PI * 2) => {
    if (!g) return;
    const alpha = g.globalAlpha;
    g.lineCap = "round";
    g.strokeStyle = color;
    g.globalAlpha = alpha * 0.28;
    g.lineWidth = rx * 0.42;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, a0, a1);
    g.stroke();
    g.globalAlpha = alpha;
    g.lineWidth = rx * 0.16;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, a0, a1);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = rx * 0.05;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, a0, a1);
    g.stroke();
  };

  const bottle = (b: Ring, p: Pt, t: number) => {
    if (!g) return;
    const f = trayToField(p);
    const s = scaleAt(p);
    const H = 0.2 * s;
    const w = 0.056 * s;
    const neck = w * 0.36;
    const shoulder = f.y - H * 0.55;
    const top = f.y - H;
    const ringY = f.y - H * 0.64;
    const drop = b.at === undefined ? 0 : Math.max(0, 1 - (t - b.at) / 0.3);
    const hy = ringY - drop * H * 0.3;
    if (b.hoop) hoopShape(f.x, hy, w * 0.95, w * 0.95 * 0.36, b.hoop, Math.PI, Math.PI * 2);
    // shadow on the velvet
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.beginPath();
    g.ellipse(f.x, f.y, w * 0.7, w * 0.7 * TRAY.squash, 0, 0, Math.PI * 2);
    g.fill();
    // glass
    const glass = g.createLinearGradient(f.x - w / 2, 0, f.x + w / 2, 0);
    glass.addColorStop(0, "#0b2a1c");
    glass.addColorStop(0.35, "#1f5a3d");
    glass.addColorStop(0.6, "#123b28");
    glass.addColorStop(1, "#06170f");
    g.fillStyle = glass;
    g.beginPath();
    g.moveTo(f.x - w / 2, f.y);
    g.lineTo(f.x - w / 2, shoulder);
    g.quadraticCurveTo(f.x - w / 2, shoulder - H * 0.12, f.x - neck / 2, shoulder - H * 0.16);
    g.lineTo(f.x - neck / 2, top);
    g.lineTo(f.x + neck / 2, top);
    g.lineTo(f.x + neck / 2, shoulder - H * 0.16);
    g.quadraticCurveTo(f.x + w / 2, shoulder - H * 0.12, f.x + w / 2, shoulder);
    g.lineTo(f.x + w / 2, f.y);
    g.closePath();
    g.fill();
    // foil, label and a glint
    g.fillStyle = "#d8b25e";
    g.fillRect(f.x - neck * 0.62, top - H * 0.02, neck * 1.24, H * 0.17);
    g.fillStyle = "#f3e6c4";
    g.fillRect(f.x - w * 0.36, f.y - H * 0.42, w * 0.72, H * 0.2);
    g.fillStyle = "#b08a3e";
    g.fillRect(f.x - w * 0.36, f.y - H * 0.34, w * 0.72, H * 0.025);
    g.fillStyle = "rgba(255,255,255,0.28)";
    g.fillRect(f.x - w * 0.3, shoulder - H * 0.05, w * 0.08, H * 0.5);
    if (b.hoop) hoopShape(f.x, hy, w * 0.95, w * 0.95 * 0.36, b.hoop, 0, Math.PI);
  };

  const draw = () => {
    if (!g || !W) return;
    const t = now();
    const spin = spinAt(t);
    g.setTransform(W * dpr, 0, 0, W * dpr, 0, 0);
    g.clearRect(0, 0, 1, FIELD_H);

    // a spotlight on the stand
    const spot = g.createRadialGradient(TRAY.cx, TRAY.cy, 0.05, TRAY.cx, TRAY.cy, 0.7);
    spot.addColorStop(0, "rgba(255,217,138,0.16)");
    spot.addColorStop(1, "rgba(255,217,138,0)");
    g.fillStyle = spot;
    g.fillRect(0, 0, 1, FIELD_H);

    // the stand under the tray
    const base = TRAY.cy + TRAY_RY;
    const gold = g.createLinearGradient(TRAY.cx - 0.08, 0, TRAY.cx + 0.08, 0);
    gold.addColorStop(0, "#7d5b22");
    gold.addColorStop(0.45, "#e3c27a");
    gold.addColorStop(1, "#6b4a1a");
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(TRAY.cx - 0.03, base);
    g.lineTo(TRAY.cx + 0.03, base);
    g.lineTo(TRAY.cx + 0.075, 0.9);
    g.lineTo(TRAY.cx - 0.075, 0.9);
    g.closePath();
    g.fill();
    g.beginPath();
    g.ellipse(TRAY.cx, 0.9, 0.12, 0.028, 0, 0, Math.PI * 2);
    g.fill();

    // the tray: its gold side, then the velvet top with studs turning round the rim
    g.fillStyle = gold;
    g.beginPath();
    g.ellipse(TRAY.cx, TRAY.cy + 0.03, TRAY.rx, TRAY_RY, 0, 0, Math.PI);
    g.lineTo(TRAY.cx - TRAY.rx, TRAY.cy);
    g.ellipse(TRAY.cx, TRAY.cy, TRAY.rx, TRAY_RY, 0, Math.PI, 0, true);
    g.closePath();
    g.fill();
    const velvet = g.createRadialGradient(TRAY.cx, TRAY.cy - 0.04, 0.02, TRAY.cx, TRAY.cy, TRAY.rx);
    velvet.addColorStop(0, "#8c1d38");
    velvet.addColorStop(1, "#3c0816");
    g.fillStyle = velvet;
    g.beginPath();
    g.ellipse(TRAY.cx, TRAY.cy, TRAY.rx, TRAY_RY, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#e3c27a";
    g.lineWidth = 0.004;
    g.stroke();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + spin;
      const p = { x: 0.93 * Math.cos(a), y: 0.93 * Math.sin(a) };
      const f = trayToField(p);
      g.fillStyle = p.y < 0 ? "#f5dc9a" : "#9c7a3a";
      g.beginPath();
      g.arc(f.x, f.y, 0.0045, 0, Math.PI * 2);
      g.fill();
    }

    // where the buttons are aiming: the bottle's catch zone on the velvet
    const tb = bottles[target];
    if (tb && !tb.won && !ended && !swipe) {
      const p = bottleAt(tb, spin);
      const f = trayToField(p);
      g.globalAlpha = o.reduced ? 0.8 : 0.55 + 0.35 * Math.sin(t * 5);
      g.strokeStyle = "#ffd98a";
      g.lineWidth = 0.004;
      g.setLineDash([0.012, 0.008]);
      g.beginPath();
      g.ellipse(f.x, f.y, RING_CATCH * TRAY.rx, RING_CATCH * TRAY_RY, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }

    // hoops that missed: lying on the velvet as it turns, or falling off the front
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      const e = t - l.t0;
      if (e > 1.2) {
        loose.splice(i, 1);
        continue;
      }
      const p = bottleAt(l.rel, spin);
      const f = trayToField(p);
      g.globalAlpha = Math.max(0, 1 - e / 1.2);
      const s = scaleAt(p);
      hoopShape(f.x, f.y + (l.off ? e * e * 0.6 : 0), 0.052 * s, 0.052 * s * TRAY.squash, l.color);
      g.globalAlpha = 1;
    }

    // the bottles, back to front
    bottles
      .map((b) => ({ b, p: bottleAt(b, spin) }))
      .sort((m, n) => n.p.y - m.p.y)
      .forEach(({ b, p }) => bottle(b, p, t));

    // the counter with its pennants
    const wood = g.createLinearGradient(0, 0.98, 0, FIELD_H);
    wood.addColorStop(0, "#5a1d26");
    wood.addColorStop(1, "#2a0c12");
    g.fillStyle = wood;
    g.fillRect(0, 0.98, 1, FIELD_H - 0.98);
    for (let i = 0; i < 20; i++) {
      g.fillStyle = i % 2 ? "#f4ead5" : o.stall;
      g.beginPath();
      g.moveTo(i * 0.05, 0.98);
      g.lineTo(i * 0.05 + 0.05, 0.98);
      g.lineTo(i * 0.05 + 0.025, 1.014);
      g.closePath();
      g.fill();
    }
    g.fillStyle = "#c9a45c";
    g.fillRect(0, 0.977, 1, 0.006);

    // while swiping: where the hoop will come down
    if (swipe && Math.hypot(swipe.x, swipe.y) >= PULL_MIN && swipe.y < 0) {
      const ld = ringLanding({ x: swipe.x / FLICK_REF, y: swipe.y / FLICK_REF });
      const on = onTray(ld);
      const f = trayToField(ld);
      g.strokeStyle = on ? "#ffd98a" : "rgba(255,140,120,0.9)";
      g.lineWidth = 0.004;
      g.setLineDash([0.01, 0.008]);
      g.beginPath();
      g.ellipse(f.x, Math.min(f.y, 0.96), 0.05, 0.05 * TRAY.squash, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }

    // the hoop: in the air, or in the guest's hand
    if (flight) {
      const u = o.reduced ? 1 : Math.min(1, (t - flight.t0) / RING_FLIGHT);
      const to = trayToField(flight.land);
      const x = flight.from.x + (to.x - flight.from.x) * u;
      const y = flight.from.y + (to.y - flight.from.y) * u - Math.sin(Math.PI * u) * 0.32;
      const s = 1 + (scaleAt(flight.land) * 0.75 - 1) * u;
      const rx = 0.07 * s;
      hoopShape(x, y, rx, rx * (0.36 + 0.22 * Math.sin(u * Math.PI * 3)), flight.color);
    } else if (!ended && hoops > 0) {
      const h = hand();
      hoopShape(h.x, h.y, 0.07, 0.03, NEON[thrown % NEON.length]);
    }
  };

  const frame = () => {
    if (!alive) return;
    land();
    draw();
    raf = requestAnimationFrame(frame);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  raf = requestAnimationFrame(frame);

  const swipeTo = (land: Pt) => {
    const f = flickFor(land);
    return { from: client(HOOP_HOME), to: client({ x: HOOP_HOME.x + f.x * FLICK_REF, y: HOOP_HOME.y + f.y * FLICK_REF }) };
  };
  const hook = {
    kind: "rings",
    /** Whether a hoop is still in the air. */
    busy: () => !!flight,
    targets: () => bottles.map((b) => ({ id: b.id, won: !!b.won, ...bottleAt(b, spinAt(now())) })),
    aimAt: (id: number) => swipeTo(bottleAt(bottles[id], spinAt(now() + (o.reduced ? 0 : RING_FLIGHT + 0.1)))),
    aimMiss: () => ({ from: client(HOOP_HOME), to: client({ x: HOOP_HOME.x, y: HOOP_HOME.y - 0.3 * FLICK_REF }) }),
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
    toss() {
      if (ended || flight || hoops <= 0) return;
      const p = bottleAt(bottles[target], spinAt(now() + (o.reduced ? 0 : RING_FLIGHT)));
      launch(wobble(p, o.rng, RING_WOBBLE), HOOP_HOME);
    },
    pick(step) {
      const open = bottles.filter((b) => !b.won);
      if (!open.length) return;
      const i = open.findIndex((b) => b.id === target);
      target = open[(i + step + open.length) % open.length].id;
      o.onTarget(target);
    },
    down(e) {
      if (ended || flight || hoops <= 0 || pointer !== -1) return;
      pointer = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
      start = field(e);
      swipe = { x: 0, y: 0 };
    },
    move(e) {
      if (e.pointerId !== pointer || !start) return;
      const p = field(e);
      swipe = { x: p.x - start.x, y: p.y - start.y };
    },
    up(e) {
      if (e.pointerId !== pointer || !start) return;
      const s = swipe;
      const from = hand();
      start = null;
      swipe = null;
      pointer = -1;
      if (s && s.y < -0.02 && Math.hypot(s.x, s.y) >= PULL_MIN) launch(ringLanding({ x: s.x / FLICK_REF, y: s.y / FLICK_REF }), from);
    },
    cancel() {
      start = null;
      swipe = null;
      pointer = -1;
    },
  };
}

/**
 * RING IN YOUR LUCK. Nine champagne bottles on a turning velvet tray, each with a prize. Swipe up to
 * flick a neon hoop (a longer swipe throws further), or choose a bottle with the arrows and press Toss.
 * The round ends after the last hoop or the last win allowed.
 */
export default function Rings({ exp, slug, reduced, clock, saved, onResult, nav }: StallProps<string[]>) {
  const cfg = exp.games.rings;
  const maxRings = Math.max(1, cfg.rings);
  const maxWins = Math.max(1, Math.min(cfg.wins, BOTTLES));
  const [phase, setPhase] = useState<"play" | "result">(saved ? "result" : "play");
  const [round, setRound] = useState(0);
  const [hoops, setHoops] = useState(maxRings);
  const [wins, setWins] = useState(0);
  const [target, setTarget] = useState(0);
  const [news, setNews] = useState("");
  const [won, setWon] = useState<string[]>(saved ?? []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const eng = useRef<Engine | null>(null);
  const report = useRef(onResult);
  report.current = onResult;
  const settings = JSON.stringify([cfg.prizes, maxRings, maxWins, cfg.color]);

  useEffect(() => {
    if (phase !== "play" || !canvas.current) return;
    setHoops(maxRings);
    setWins(0);
    setTarget(0);
    setNews("");
    const e = startRings(canvas.current, {
      prizes: cfg.prizes, rings: maxRings, wins: maxWins, reduced, rng: gameRng(20 + round), stall: cfg.color,
      onHoops: setHoops,
      onWin: (prize, n) => {
        setWins(n);
        setNews(`Ringer! ${prize}`);
      },
      onMiss: setNews,
      onTarget: setTarget,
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

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") eng.current?.pick(-1);
    else if (e.key === "ArrowRight") eng.current?.pick(1);
    else return;
    e.preventDefault();
  };

  // The counters start the new round straight away (not a frame later, when the new round's game starts).
  const again = () => {
    setWon([]);
    setHoops(maxRings);
    setWins(0);
    setTarget(0);
    setNews("");
    setRound((r) => r + 1);
    setPhase("play");
  };

  const result =
    phase === "result" &&
    (won.length ? (
      <div className="st-result">
        <p className="st-sum rg-sum">{won.length} {won.length === 1 ? "ringer" : "ringers"}!</p>
        <p className="st-said">{won.length >= maxWins ? "That’s every win allowed. Your luck is well and truly rung in." : "Each bottle you ringed came with a prize."}</p>
        <PrizeCards prizes={won} label="What you won" />
      </div>
    ) : (
      <div className="st-result">
        <p className="st-sum rg-none">No ringers this time.</p>
        <p className="st-said">The tray keeps turning. Play again and try your luck.</p>
      </div>
    ));

  return (
    <StallShell
      exp={exp}
      id="rings"
      slug={slug}
      clock={clock}
      reduced={reduced}
      finished={phase === "result"}
      result={result}
      share={resultLine("rings", { rings: won }, exp)}
      again="Play again"
      onAgain={again}
      nav={nav}
    >
      {phase === "play" && (
        <div className="rg">
          <div className="st-hud">
            <p className="rg-hoops"><b>{hoops}</b> {hoops === 1 ? "hoop" : "hoops"} left</p>
            <p className="rg-wins"><b>{wins}</b> of {maxWins} won</p>
          </div>
          <div className="rg-field">
            <canvas
              ref={canvas}
              className="rg-canvas"
              aria-hidden="true"
              onPointerDown={(e) => eng.current?.down(e)}
              onPointerMove={(e) => eng.current?.move(e)}
              onPointerUp={(e) => eng.current?.up(e)}
              onPointerCancel={() => eng.current?.cancel()}
            />
          </div>
          <div className="st-controls" onKeyDown={onKey}>
            <button type="button" className="st-turn rg-prev" aria-label="Aim at the previous bottle" onClick={() => eng.current?.pick(-1)}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="club-btn rg-toss" onClick={() => eng.current?.toss()}>Toss</button>
            <button type="button" className="st-turn rg-next" aria-label="Aim at the next bottle" onClick={() => eng.current?.pick(1)}>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <p className="rg-aim">Aiming at {bottleName(target)}</p>
          <p className="st-news" role="status">{news}</p>
        </div>
      )}
    </StallShell>
  );
}
