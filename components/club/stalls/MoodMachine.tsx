"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import gsap from "gsap";
import type { Ticket } from "@/lib/club";
import { DIALS, drawMood, resultLine, swatch, type Rng } from "@/lib/clubgames";
import StallShell, { type StallProps } from "../StallShell";
import { gameRng } from "../play";
import { sound } from "../sound";

/** Degrees of crank that stop one dial, and a whole draw (all six). */
const STOP = 120;
const FULL = STOP * DIALS.length;
const NUMBERS = ["7", "21", "42", "3", "88", "14", "56", "99"];

type Stage = "idle" | "spinning" | "printing" | "result";

function Gear({ teeth, r, className, style }: { teeth: number; r: number; className: string; style?: CSSProperties }) {
  const d = Array.from({ length: teeth * 2 }, (_, i) => {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r * 0.8 : r;
    return `${i ? "L" : "M"}${(rr * Math.cos(a)).toFixed(2)} ${(rr * Math.sin(a)).toFixed(2)}`;
  }).join("") + "Z";
  return (
    <g className={className} style={style}>
      <path d={d} />
      <circle r={r * 0.32} className="mm-gear-hole" />
    </g>
  );
}

/** The machine's crest: a brass arch of bulbs with gears turning behind it as the crank goes round. */
function Crest({ turned }: { turned: number }) {
  return (
    <svg className="mm-crest" viewBox="0 0 240 70" aria-hidden="true" focusable="false">
      {/* The gears rise behind the arch's shoulders; only their tops show. */}
      <g transform="translate(38 24)">
        <Gear teeth={10} r={22} className="mm-gear" style={{ transform: `rotate(${turned * 1.5}deg)` }} />
      </g>
      <g transform="translate(204 26)">
        <Gear teeth={8} r={17} className="mm-gear alt" style={{ transform: `rotate(${-turned * 2}deg)` }} />
      </g>
      <path className="mm-arch" d="M14 70V52a106 46 0 0 1 212 0v18z" />
      <path className="mm-arch-trim" d="M24 70V54a96 38 0 0 1 192 0v16" />
      {Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI * (1 - i / 10);
        return <circle key={i} className="mm-bulb" style={{ animationDelay: `${(i % 3) * -0.4}s` }} cx={120 + 101 * Math.cos(a)} cy={56 - 42 * Math.sin(a)} r="3.4" />;
      })}
      <path className="mm-star" d="M120 20l3 7.4 7.4 3-7.4 3-3 7.4-3-7.4-7.4-3 7.4-3z" />
    </svg>
  );
}

/**
 * YOUR 2027 MOOD MACHINE. Six dials (mood, lucky colour, lucky number, month, snack, resolution). Turning
 * the crank sets them spinning and every third of a turn stops the next one; the button turns it for the
 * guest. When the sixth dial stops, a ticket prints from the slot. DRAW AGAIN resets the machine.
 */
export default function MoodMachine({ exp, slug, reduced, clock, saved, onResult, nav }: StallProps<Ticket>) {
  const m = exp.games.mood;
  const [stage, setStage] = useState<Stage>(saved ? "result" : "idle");
  const [ticket, setTicket] = useState<Ticket | null>(saved ?? null);
  const [turned, setTurned] = useState(saved ? FULL : 0);
  // True while the button is turning the crank (the guest's own turning waits for it).
  const [auto, setAuto] = useState(false);
  const st = useRef<Stage>(stage);
  const cur = useRef<Ticket | null>(saved ?? null);
  const deg = useRef(turned);
  const clicked = useRef(0);
  const rng = useRef<Rng | null>(null);
  const crank = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; a: number } | null>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const fallback = useRef(0);
  const report = useRef(onResult);
  report.current = onResult;
  const stopped = Math.min(DIALS.length, Math.floor(turned / STOP));

  useEffect(() => () => {
    tween.current?.kill();
    clearTimeout(fallback.current);
  }, []);

  const to = (s: Stage) => {
    st.current = s;
    setStage(s);
  };

  const done = () => {
    if (st.current !== "printing" && st.current !== "spinning") return;
    clearTimeout(fallback.current);
    to("result");
    sound.sfx("ding");
    if (cur.current) report.current(cur.current);
  };

  const begin = () => {
    if (st.current !== "idle") return;
    sound.unlock();
    rng.current ??= gameRng(30);
    const t = drawMood(exp, rng.current);
    cur.current = t;
    setTicket(t);
    to("spinning");
  };

  const advance = (v: number) => {
    const next = Math.min(FULL, v);
    if (next <= deg.current || st.current !== "spinning") return;
    const before = Math.floor(deg.current / STOP);
    deg.current = next;
    setTurned(next);
    if (next - clicked.current >= 45) {
      clicked.current = next;
      sound.sfx("crank");
    }
    if (Math.floor(next / STOP) > before) sound.sfx("tick");
    if (next >= FULL) {
      sound.sfx("paper");
      if (reduced) done();
      else {
        to("printing");
        // The ticket's slide ends the draw; this is in case the browser never reports the slide's end.
        fallback.current = window.setTimeout(done, 1800);
      }
    }
  };

  const turn = () => {
    if (tween.current || (st.current !== "idle" && st.current !== "spinning")) return;
    begin();
    if (reduced) {
      advance(FULL);
      return;
    }
    const p = { v: deg.current };
    setAuto(true);
    tween.current = gsap.to(p, {
      v: FULL,
      duration: ((FULL - deg.current) / FULL) * 3.4,
      ease: "power1.inOut",
      onUpdate: () => advance(p.v),
      onComplete: () => {
        tween.current = null;
        setAuto(false);
      },
    });
  };

  const centre = () => {
    const r = crank.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: 0 };
  };
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (tween.current || (st.current !== "idle" && st.current !== "spinning")) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const c = centre();
    drag.current = { id: e.pointerId, a: Math.atan2(e.clientY - c.y, e.clientX - c.x) };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d0 = drag.current;
    if (!d0 || e.pointerId !== d0.id) return;
    const c = centre();
    const a = Math.atan2(e.clientY - c.y, e.clientX - c.x);
    let d = a - d0.a;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    d0.a = a;
    // Only forwards (clockwise on screen) turns the machine; a jump of more than ~45° at once is a slip.
    if (d <= 0 || d > 0.8) return;
    begin();
    advance(deg.current + (d * 180) / Math.PI);
  };
  const onUp = () => {
    drag.current = null;
  };

  const again = () => {
    tween.current?.kill();
    tween.current = null;
    setAuto(false);
    clearTimeout(fallback.current);
    deg.current = 0;
    clicked.current = 0;
    cur.current = null;
    setTurned(0);
    setTicket(null);
    to("idle");
  };

  const reel = (key: (typeof DIALS)[number]["key"]) => {
    const list = key === "number" ? NUMBERS : key === "mood" ? m.moods : key === "colour" ? m.colours : key === "month" ? m.months : key === "snack" ? m.snacks : m.resolutions;
    const six = Array.from({ length: 6 }, (_, i) => list[i % Math.max(1, list.length)] ?? "");
    return [...six, ...six];
  };

  const showTicket = ticket && (stage === "printing" || stage === "result");
  const sw = ticket ? swatch(ticket.colour) : null;

  return (
    <StallShell
      exp={exp}
      id="mood"
      slug={slug}
      clock={clock}
      reduced={reduced}
      finished={stage === "result"}
      share={ticket ? resultLine("mood", { mood: ticket }, exp) : ""}
      again="Draw again"
      onAgain={again}
      nav={nav}
    >
      <div className="mm" data-stage={stage}>
        <div className="mm-machine">
          <div className="mm-cabinet">
            <Crest turned={turned} />
            <ol className="mm-dials" aria-label="The six dials">
              {DIALS.map((d, i) => {
                const isStopped = ticket && (stopped > i || stage === "result" || stage === "printing");
                return (
                  <li key={d.key} className="mm-dial" data-stopped={isStopped ? "true" : undefined}>
                    <span className="mm-label">{d.label}</span>
                    <span className="mm-window">
                      {isStopped && ticket ? (
                        <span className="mm-val">{String(ticket[d.key])}</span>
                      ) : stage === "spinning" ? (
                        <span className="mm-reel" aria-hidden="true" style={{ "--d": `${0.5 + i * 0.07}s` } as CSSProperties}>
                          {reel(d.key).map((v, k) => (
                            <span key={k}>{v}</span>
                          ))}
                        </span>
                      ) : (
                        <span className="mm-q">
                          <span aria-hidden="true">?</span>
                          <span className="st-sr">Not drawn yet</span>
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="mm-slot" aria-hidden="true" />
          </div>
          <div
            ref={crank}
            className="mm-crank"
            aria-hidden="true"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <svg viewBox="0 0 100 100" focusable="false">
              <circle className="mm-hub" cx="50" cy="50" r="17" />
              <g className="mm-arm" style={{ transform: `rotate(${turned}deg)` }}>
                <rect x="46" y="45" width="40" height="10" rx="5" />
                <circle className="mm-knob" cx="84" cy="50" r="10" />
                <circle className="mm-knob-shine" cx="81" cy="47" r="3" />
              </g>
              <circle className="mm-cap" cx="50" cy="50" r="7" />
            </svg>
          </div>
        </div>
        {stage !== "result" && stage !== "printing" && (
          <button type="button" className="club-btn mm-turn" onClick={turn} disabled={auto}>
            Turn the crank
          </button>
        )}
        {showTicket && (
          <div
            className={`mm-ticket${stage === "printing" ? " printing" : ""}`}
            role="group"
            aria-label="Your 2027 ticket"
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) done();
            }}
          >
            <div className="mm-ticket-head">
              <span className="mm-ticket-title">Your 2027</span>
              <span className="mm-no">No. {ticket.no}</span>
            </div>
            <dl className="mm-rows">
              {DIALS.map((d) => (
                <div key={d.key} className="mm-row">
                  <dt>{d.label}</dt>
                  <dd>
                    {d.key === "colour" && sw && <span className="mm-swatch" style={{ background: sw }} aria-hidden="true" />}
                    {String(ticket[d.key])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <p className="st-sr" role="status">{stage === "result" && ticket ? `Your ticket No. ${ticket.no} has printed.` : stage === "spinning" ? `${stopped} of ${DIALS.length} dials stopped.` : ""}</p>
      </div>
    </StallShell>
  );
}
