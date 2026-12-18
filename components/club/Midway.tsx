"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Clock12 } from "lucide-react";
import { FORTUNE_LABEL, type Exp, type StallId } from "@/lib/club";
import { clockAt, doneCount, stallsOn } from "@/lib/clubgames";
import { Fair } from "./art";
import { sound } from "./sound";
import type { ClubState } from "./store";

/** Where a guest can go from the midway. */
export type Place = StallId | "wall" | "booth";

const WORDS = ["No", "One", "Two", "Three", "Four"];

/** The wall's colour on the midway and on its cards. */
export const WALL_COLOR = "#e9719b";

/** The little drawings on each stall's counter (stroked in the stall's colour, like the rest of the art). */
export const ICON: Record<Place, ReactNode> = {
  oracle: (
    <>
      <circle cx="12" cy="10" r="6.5" />
      <path d="M8.6 7.6a4 4 0 0 1 3-2" />
      <path d="M7.5 20.5h9l-1.6-3.6H9.1z" />
      <path d="M17.6 2.6l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" />
    </>
  ),
  balloons: (
    <>
      <path d="M12 2.8c3.2 0 5.8 2.5 5.8 5.9 0 3.7-3 6.8-5.8 6.8s-5.8-3.1-5.8-6.8C6.2 5.3 8.8 2.8 12 2.8z" />
      <path d="M10.9 15.4l1.1 1.4 1.1-1.4" />
      <path d="M12 16.8c-1.2 1.4 1.2 2.6 0 4.4" />
    </>
  ),
  rings: (
    <>
      <path d="M10.6 2.5h2.8v3.8l1.6 2.6v11.6a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V8.9l1.6-2.6z" />
      <ellipse cx="12" cy="8.2" rx="5" ry="1.9" />
    </>
  ),
  mood: (
    <>
      <rect x="3.5" y="4" width="12.5" height="13" rx="1.5" />
      <path d="M6 7.5h7.5v3.5H6z" />
      <path d="M7 17v3.8h5.5V17" />
      <path d="M16 10.5h2.6V6.2h1.4" />
      <circle cx="20.6" cy="6.2" r="1.1" />
    </>
  ),
  wall: (
    <>
      <path d="M9 3h6l-1 5.5 3 3H7l3-3z" />
      <path d="M12 11.5V21" />
    </>
  ),
  booth: (
    <>
      <path d="M3 7.5a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2.2a2.3 2.3 0 0 0 0 4.6v2.2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2.2a2.3 2.3 0 0 0 0-4.6z" />
      <path d="M14.5 6v12" strokeDasharray="1.6 1.6" />
    </>
  ),
};

/** What a finished stall's sign says about the guest's result. */
function playedLine(id: StallId, s: ClubState): string {
  const r = s.results;
  switch (id) {
    case "oracle":
      return r.oracle ? `Your card: ${FORTUNE_LABEL[r.oracle.cat]}` : "Played";
    case "balloons":
      return r.balloons ? (r.balloons.length ? `${r.balloons.length} popped` : "None popped") : "Played";
    case "rings":
      return r.rings ? (r.rings.length ? `${r.rings.length} ${r.rings.length === 1 ? "ringer" : "ringers"}` : "No ringers") : "Played";
    case "mood":
      return r.mood ? `Ticket No. ${r.mood.no}` : "Played";
  }
}

/** The hands' angles for a time on the tower (at midnight a full turn, so they sweep on to twelve). */
function hands(c: { h: number; m: number; midnight: boolean }) {
  return c.midnight ? { hour: 360, minute: 360 } : { hour: ((c.h % 12) + c.m / 60) * 30, minute: c.m * 6 };
}

/**
 * The clock tower: its face shows the night's time; both hands meet at the top at midnight. Given the
 * time it showed before (from), the hands sweep forward from there.
 */
function Tower({ c, from }: { c: { h: number; m: number; midnight: boolean }; from?: { h: number; m: number; midnight: boolean } }) {
  const { hour, minute } = hands(c);
  const was = from ? hands(from) : null;
  const moved = was ? " moved" : "";
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 23 : 25;
    return (
      <line
        key={i}
        x1={60 + r1 * Math.sin(a)} y1={82 - r1 * Math.cos(a)}
        x2={60 + 28 * Math.sin(a)} y2={82 - 28 * Math.cos(a)}
        className={i % 3 === 0 ? "mw-tick major" : "mw-tick"}
      />
    );
  });
  return (
    <svg className={`mw-svg${c.midnight ? " midnight" : ""}`} viewBox="0 0 120 230" aria-hidden="true" focusable="false">
      <path className="mw-flag" d="M60 4v16M60 5l13 4-13 4" />
      <path className="mw-roof" d="M60 18L24 46h72z" />
      <path className="mw-roof-trim" d="M30 46h60" />
      <rect className="mw-body" x="28" y="46" width="64" height="176" />
      <rect className="mw-band" x="24" y="118" width="72" height="8" rx="2" />
      <circle className="mw-rim" cx="60" cy="82" r="32" />
      <circle className="mw-face" cx="60" cy="82" r="29" />
      {ticks}
      <line
        className={`mw-hand hour${moved}`} x1="60" y1="82" x2="60" y2="66"
        style={{ "--a": `${hour}deg`, "--from": `${was?.hour ?? hour}deg` } as CSSProperties}
      />
      <line
        className={`mw-hand minute${moved}`} x1="60" y1="82" x2="60" y2="58"
        style={{ "--a": `${minute}deg`, "--from": `${was?.minute ?? minute}deg` } as CSSProperties}
      />
      <circle className="mw-pin" cx="60" cy="82" r="2.6" />
      <path className="mw-window" d="M44 160v-14a6 6 0 0 1 12 0v14zM64 160v-14a6 6 0 0 1 12 0v14z" />
      <path className="mw-door" d="M50 222v-26a10 10 0 0 1 20 0v26z" />
      <path className="mw-base" d="M18 222h84v8H18z" />
    </svg>
  );
}

/**
 * The midway: a map of the fair at night. The clock tower stands in the middle and tells the time (11:00
 * PM, a quarter of an hour more for each finished stall, twelve when all are played); around it the
 * stalls the host left on, the wall (when it is on) and the reply booth. Places can be visited in any
 * order and as often as the guest likes. `seen` is how many stalls were done when the guest last saw
 * the tower: when more are done now, its hands sweep forward to the new time. Under the tower is the way
 * to midnight: skipping ahead while stalls are left, the countdown once all are played, and the guest's
 * haul once midnight has struck.
 */
export default function Midway({
  exp, state, seen, onGo, onMidnight,
}: {
  exp: Exp; state: ClubState; seen: number | null; onGo: (p: Place) => void; onMidnight: () => void;
}) {
  const on = stallsOn(exp);
  const done = doneCount(exp, state.done);
  const clock = clockAt(done, on.length);
  // Read once, when the guest arrives: later renders must not restart the hands.
  const [was] = useState(() => (seen !== null && seen < done ? clockAt(seen, on.length) : undefined));
  useEffect(() => {
    if (!was) return;
    const t = window.setTimeout(() => sound.sfx("chime"), 450);
    return () => clearTimeout(t);
  }, [was]);
  const left = on.length - done;
  const reply = state.reply?.resp;

  const places: { id: Place; title: string; line: string; color: string; played?: boolean }[] = [
    ...on.map((id) => {
      const played = state.done.includes(id);
      return { id, title: exp.games[id].title, line: played ? playedLine(id, state) : "Not played yet", color: exp.games[id].color, played };
    }),
    ...(exp.wall.on ? [{ id: "wall" as const, title: exp.wall.title, line: exp.wall.sub, color: WALL_COLOR }] : []),
    {
      id: "booth",
      title: "Your reply",
      line: reply === "yes" ? "Coming: see your entry pass" : reply === "no" ? "Not coming: change it any time" : "Not replied yet",
      color: "#6a9be6",
      played: !!reply,
    },
  ];
  // On a wide screen the places stand either side of the tower, half on the left and half on the right.
  const half = Math.ceil(places.length / 2);

  const toMidnight = state.struck ? "See your haul" : left <= 0 ? "Count down to midnight" : "Skip to midnight";
  const tower = (
    <div className="mw-hub" style={{ "--rows": half } as CSSProperties}>
      <div className="mw-tower" role="img" aria-label={`The clock tower reads ${clock.label}`}>
        <Tower c={clock} from={was} />
        <p className="mw-time" aria-hidden="true">{clock.label}</p>
        <p className="mw-left" aria-hidden="true">
          {clock.midnight ? "Midnight! Every stall is played." : `${WORDS[left] ?? left} ${left === 1 ? "stall" : "stalls"} to midnight`}
        </p>
      </div>
      <button type="button" className={`club-btn mw-midnight${state.struck || left <= 0 ? " main" : " ghost"}`} onClick={onMidnight}>
        <Clock12 aria-hidden="true" />
        {toMidnight}
      </button>
    </div>
  );

  const items = places.map((p, i) => (
    <button
      key={p.id}
      type="button"
      className="mw-place"
      data-place={p.id}
      data-done={p.played ? "true" : undefined}
      style={{ "--stall": p.color, "--col": i < half ? 1 : 3, "--row": i < half ? i + 1 : i - half + 1 } as CSSProperties}
      onClick={() => onGo(p.id)}
    >
      <span className="mw-canopy" aria-hidden="true" />
      <span className="mw-counter">
        <svg className="mw-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICON[p.id]}</svg>
        <span className="mw-title">{p.title}</span>
        <span className="mw-line">{p.line}</span>
      </span>
      {p.played && p.id !== "booth" && <span className="mw-stamp" aria-hidden="true">Played</span>}
    </button>
  ));

  return (
    <section className="mw" aria-labelledby="mw-h">
      <h2 id="mw-h" className="mw-h">{exp.games.heading}</h2>
      <p className="mw-sub">
        {on.length >= 4
          ? "Tap a stall to play. Each one moves the clock a quarter of an hour closer to midnight."
          : on.length > 1
            ? "Tap a stall to play. Each one moves the clock a quarter of an hour, and the last one strikes twelve."
            : on.length === 1
              ? "Play the stall and the clock strikes twelve."
              : "The clock has struck twelve."}
      </p>
      <div className="mw-map">
        {items.slice(0, 2)}
        {tower}
        {items.slice(2)}
      </div>
      {exp.look.scenery !== "none" && <Fair kind={exp.look.scenery} />}
    </section>
  );
}
