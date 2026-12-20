"use client";
import "@/app/styles/club.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import type { Exp, Guest, Results, StallId } from "@/lib/club";
import { clockAt, doneCount, nextStall, stallsOn } from "@/lib/clubgames";
import Envelope from "./Envelope";
import Gate from "./Gate";
import Letter from "./Letter";
import Midway, { type Place } from "./Midway";
import MuteButton, { useReducedMotion } from "./MuteButton";
import type { PinStart } from "./PinSheet";
import Reply from "./Reply";
import type { Nav } from "./StallShell";
import { startSky } from "./fx";
import { saveResults } from "./play";
import { sound } from "./sound";
import { useClubStore, type Scene } from "./store";

// The stalls load when the guest reaches the midway (most of their code is the games themselves).
const opening = () => <p className="st-loading">Opening the stall…</p>;
const loadOracle = () => import("./stalls/Oracle");
const loadBalloons = () => import("./stalls/Balloons");
const loadRings = () => import("./stalls/Rings");
const loadMood = () => import("./stalls/MoodMachine");
const loadWall = () => import("./Wall");
const loadMidnight = () => import("./Midnight");
const Oracle = dynamic(loadOracle, { ssr: false, loading: opening });
const Balloons = dynamic(loadBalloons, { ssr: false, loading: opening });
const Rings = dynamic(loadRings, { ssr: false, loading: opening });
const MoodMachine = dynamic(loadMood, { ssr: false, loading: opening });
const Wall = dynamic(loadWall, { ssr: false, loading: () => <p className="st-loading">Opening the wall…</p> });
const Midnight = dynamic(loadMidnight, { ssr: false, loading: () => <p className="st-loading">Winding the clock…</p> });

/**
 * The Midnight Club as a guest meets it: the gate, the envelope, the letter with the programme and the
 * reply, the midway with its clock tower, four stalls and the wall, and midnight with the guest's haul.
 * The host's dashboard shows the same component as a live preview, in a phone-sized frame of its own
 * (preview: nothing is saved or sent; `jump` moves it to a scene the host is working on, and `onScene`
 * tells the dashboard where the host has gone inside it). Opened on its own, the preview says for a
 * moment that nothing is sent (`notice`); inside the dashboard the frame around it says so.
 */
export type PreviewJump = { scene: Scene; part?: string; struck?: boolean; n: number };

export default function ClubGuest({
  slug, exp, guest, preview = false, notice = false, startScene, initialName = "", jump, onScene,
}: {
  slug: string; exp: Exp; guest: Guest; preview?: boolean; notice?: boolean; startScene?: Scene; initialName?: string;
  jump?: PreviewJump; onScene?: (scene: Scene) => void;
}) {
  const reduced = useReducedMotion();
  const { state, set } = useClubStore(slug, preview, initialName, startScene);
  const latest = useRef(state);
  latest.current = state;
  const sky = useRef<HTMLCanvasElement>(null);
  const scrollTo = useRef<string | null>(null);
  // How many stalls were done when the guest last saw the midway's clock (so it can move on from there).
  const seenDone = useRef<number | null>(null);
  // A stall's "Pin to my wall": the wall opens its pin sheet with that result.
  const [pinFrom, setPinFrom] = useState<PinStart | null>(null);
  // Counts the preview's jumps that start a scene over (midnight with or without the haul).
  const [visit, setVisit] = useState(0);
  const c = exp.look.colors;

  useEffect(() => {
    sound.configure(exp.audio);
  }, [exp.audio]);
  useEffect(() => () => sound.music(false), []);

  // Past the ends of the page (a phone's bounce) the night carries on, not the site's paper colour.
  useEffect(() => {
    const was = document.body.style.backgroundColor;
    document.body.style.backgroundColor = c.night;
    return () => {
      document.body.style.backgroundColor = was;
    };
  }, [c.night]);

  useEffect(() => {
    if (!sky.current) return;
    return startSky(sky.current, {
      confetti: exp.look.fx.confetti, sparkle: exp.look.fx.sparkle, reduced, gold: c.gold, ivory: c.ivory, velvet: c.velvet,
    });
  }, [reduced, exp.look.fx.confetti, exp.look.fx.sparkle, c.gold, c.ivory, c.velvet]);

  // Arriving somewhere: the top of the scene, or the part asked for (the reply booth opens the reply).
  useEffect(() => {
    const id = scrollTo.current;
    scrollTo.current = null;
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
    if (state.scene === "midway") {
      void loadOracle();
      void loadBalloons();
      void loadRings();
      void loadMood();
      void loadMidnight();
      if (exp.wall.on) void loadWall();
    }
  }, [state.scene, exp.wall.on]);

  useEffect(() => {
    onScene?.(state.scene);
  }, [state.scene, onScene]);

  // The dashboard moves the preview to what the host is working on.
  useEffect(() => {
    if (!jump) return;
    const s = latest.current;
    const same = s.scene === jump.scene;
    const restart = same && jump.struck !== undefined && jump.struck !== !!s.struck;
    set({ scene: jump.scene, far: 2, ...(jump.struck !== undefined ? { struck: jump.struck } : {}) });
    if (restart) setVisit((v) => v + 1);
    if (same && !restart) {
      if (jump.part) document.getElementById(jump.part)?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else if (jump.part) scrollTo.current = jump.part;
    else window.scrollTo({ top: 0, behavior: "instant" });
    // Only a new jump moves it (its number changes), not a change of what it holds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump?.n]);

  const go = (scene: Scene, part?: string) => {
    set((s) => ({ scene, far: scene === "letter" ? (Math.max(s.far, 1) as 1 | 2) : 2 }));
    // A new scene replaces the last one, so the page jumps (the site's smooth scrolling would glide over it).
    if (part) scrollTo.current = part;
    else window.scrollTo({ top: 0, behavior: "instant" });
  };

  const onPlace = (p: Place) => {
    if (p === "booth") go("letter", "cl-reply");
    else go(p);
  };

  /** A round has ended: the stall is done, its result kept on the phone and with the invitation. */
  const finish = <K extends StallId>(id: K, r: NonNullable<Results[K]>) => {
    const s = latest.current;
    const results: Results = { ...s.results, [id]: r };
    const done = s.done.includes(id) ? s.done : [...s.done, id];
    set({ results, done });
    if (!preview) saveResults(slug, s.secret, s.name, results);
  };

  const on = stallsOn(exp);
  const doneNow = doneCount(exp, state.done);
  const clock = clockAt(doneNow, on.length).label;
  useEffect(() => {
    if (state.scene === "midway") seenDone.current = doneNow;
  }, [state.scene, doneNow]);
  // The last stall's way on is midnight: the countdown, or the haul once midnight has struck.
  const navFor = (id: StallId): Nav => ({
    back: () => go("midway"),
    next: () => go(nextStall(on, latest.current.done, id) ?? "midnight"),
    nextLabel: nextStall(on, state.done, id) ? "Next stall" : state.struck ? "See your haul" : "Count down to midnight",
    pin: exp.wall.on
      ? () => {
          setPinFrom({ mode: "result", stall: id });
          go("wall");
        }
      : undefined,
  });
  const stall = (id: StallId) => ({ exp, slug, reduced, clock, nav: navFor(id) });

  const style = {
    "--c-night": c.night, "--c-velvet": c.velvet, "--c-gold": c.gold, "--c-ivory": c.ivory, "--c-bulb": c.bulb,
  } as CSSProperties;

  const midway = <Midway exp={exp} state={state} seen={seenDone.current} onGo={onPlace} onMidnight={() => go("midnight")} />;
  let body;
  switch (state.scene) {
    case "gate":
      body = (
        <Gate
          exp={exp}
          name={state.name}
          reduced={reduced}
          onEnter={(name) => {
            set((s) => ({ name, scene: s.far >= 2 ? "midway" : s.far >= 1 ? "letter" : "envelope" }));
            window.scrollTo({ top: 0, behavior: "instant" });
          }}
        />
      );
      break;
    case "envelope":
      body = <Envelope exp={exp} name={state.name} reduced={reduced} onOpen={() => go("letter")} />;
      break;
    case "letter":
      body = (
        <Letter exp={exp} guest={guest} name={state.name} reduced={reduced}>
          <Reply exp={exp} guest={guest} slug={slug} state={state} set={set} preview={preview} onFair={() => go("midway")} />
        </Letter>
      );
      break;
    case "oracle":
      body = <Oracle {...stall("oracle")} saved={state.results.oracle} onResult={(r) => finish("oracle", r)} />;
      break;
    case "balloons":
      body = <Balloons {...stall("balloons")} saved={state.results.balloons} onResult={(r) => finish("balloons", r)} />;
      break;
    case "rings":
      body = <Rings {...stall("rings")} saved={state.results.rings} onResult={(r) => finish("rings", r)} />;
      break;
    case "mood":
      body = <MoodMachine {...stall("mood")} saved={state.results.mood} onResult={(r) => finish("mood", r)} />;
      break;
    case "wall":
      body = exp.wall.on ? (
        <Wall
          exp={exp}
          slug={slug}
          state={state}
          set={set}
          clock={clock}
          preview={preview}
          openWith={pinFrom}
          onOpened={() => setPinFrom(null)}
          onBack={() => go("midway")}
          onReply={() => go("letter", "cl-reply")}
        />
      ) : (
        midway
      );
      break;
    case "midnight":
      body = (
        <Midnight
          exp={exp}
          guest={guest}
          slug={slug}
          state={state}
          set={set}
          preview={preview}
          reduced={reduced}
          onPlay={(id) => go(id)}
          onBack={() => go("midway")}
          onAgain={() => {
            // A new night: the stalls and the clock start over; the name, the reply and the wish stay.
            set((s) => ({ done: [], results: s.results.wish ? { wish: s.results.wish } : {}, struck: false }));
            seenDone.current = 0;
            go("midway");
          }}
        />
      );
      break;
    default:
      body = midway;
  }

  return (
    <div className={`club btn-${exp.look.buttons}`} style={style} data-scene={state.scene}>
      {exp.look.backdrop && <div className="club-backdrop" style={{ backgroundImage: `url("${exp.look.backdrop}")` }} aria-hidden="true" />}
      <canvas ref={sky} className="club-sky" aria-hidden="true" />
      <div className="club-scene" key={`${state.scene}:${visit}`}>{body}</div>
      <MuteButton />
      {preview && notice && <p className="club-preview" role="status">Preview: nothing is sent</p>}
    </div>
  );
}
