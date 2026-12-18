"use client";
import "@/app/styles/club.css";
import { useEffect, useRef, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import type { Exp, Guest, Results, StallId } from "@/lib/club";
import { clockAt, doneCount, nextStall, stallsOn } from "@/lib/clubgames";
import Envelope from "./Envelope";
import Gate from "./Gate";
import Letter from "./Letter";
import Midway, { type Place } from "./Midway";
import MuteButton, { useReducedMotion } from "./MuteButton";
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
const Oracle = dynamic(loadOracle, { ssr: false, loading: opening });
const Balloons = dynamic(loadBalloons, { ssr: false, loading: opening });
const Rings = dynamic(loadRings, { ssr: false, loading: opening });
const MoodMachine = dynamic(loadMood, { ssr: false, loading: opening });

/**
 * The Midnight Club as a guest meets it: the gate, the envelope, the letter with the programme and the
 * reply, the midway with its clock tower and four stalls (and, as they are built, the wall and
 * midnight). The host's dashboard shows the same component as a live preview (preview: nothing is saved
 * or sent, and it can start at any scene).
 */
export default function ClubGuest({
  slug, exp, guest, preview = false, startScene, initialName = "",
}: {
  slug: string; exp: Exp; guest: Guest; preview?: boolean; startScene?: Scene; initialName?: string;
}) {
  const reduced = useReducedMotion();
  const { state, set } = useClubStore(slug, preview, initialName, startScene);
  const latest = useRef(state);
  latest.current = state;
  const sky = useRef<HTMLCanvasElement>(null);
  const scrollTo = useRef<string | null>(null);
  // How many stalls were done when the guest last saw the midway's clock (so it can move on from there).
  const seenDone = useRef<number | null>(null);
  const c = exp.look.colors;

  useEffect(() => {
    sound.configure(exp.audio);
  }, [exp.audio]);
  useEffect(() => () => sound.music(false), []);

  // Past the ends of the page (a phone's bounce) the night carries on, not the site's paper colour.
  useEffect(() => {
    if (preview) return;
    const was = document.body.style.backgroundColor;
    document.body.style.backgroundColor = c.night;
    return () => {
      document.body.style.backgroundColor = was;
    };
  }, [preview, c.night]);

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
    }
  }, [state.scene]);

  const go = (scene: Scene, part?: string) => {
    set((s) => ({ scene, far: scene === "letter" ? (Math.max(s.far, 1) as 1 | 2) : 2 }));
    if (preview) return;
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
  const navFor = (id: StallId): Nav => ({
    back: () => go("midway"),
    next: () => go(nextStall(on, latest.current.done, id) ?? "midway"),
    nextLabel: nextStall(on, state.done, id) ? "Next stall" : "Back to the midway",
    pin: exp.wall.on ? () => go("wall") : undefined,
  });
  const stall = (id: StallId) => ({ exp, slug, reduced, clock, nav: navFor(id) });

  const style = {
    "--c-night": c.night, "--c-velvet": c.velvet, "--c-gold": c.gold, "--c-ivory": c.ivory, "--c-bulb": c.bulb,
  } as CSSProperties;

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
            if (!preview) window.scrollTo({ top: 0, behavior: "instant" });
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
      // The wall itself arrives in the next stage of this template; until then it says so.
      body = (
        <section className="mw wl-soon" aria-labelledby="wl-h">
          <h2 id="wl-h" className="mw-h">{exp.wall.title}</h2>
          <p className="mw-sub">Coming soon: the wall opens in the next update. Your results are kept on this phone, ready to pin.</p>
          <button type="button" className="club-btn" onClick={() => go("midway")}>Back to the midway</button>
        </section>
      );
      break;
    default:
      body = <Midway exp={exp} state={state} seen={seenDone.current} onGo={onPlace} />;
  }

  return (
    <div className={`club btn-${exp.look.buttons}`} style={style} data-scene={state.scene}>
      {exp.look.backdrop && <div className="club-backdrop" style={{ backgroundImage: `url("${exp.look.backdrop}")` }} aria-hidden="true" />}
      <canvas ref={sky} className="club-sky" aria-hidden="true" />
      <div className="club-scene" key={state.scene}>{body}</div>
      <MuteButton />
      {preview && <p className="club-preview">Preview: nothing is sent</p>}
    </div>
  );
}
