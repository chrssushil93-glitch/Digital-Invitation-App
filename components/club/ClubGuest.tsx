"use client";
import "@/app/styles/club.css";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Exp, Guest } from "@/lib/club";
import Envelope from "./Envelope";
import Gate from "./Gate";
import Letter from "./Letter";
import MuteButton, { useReducedMotion } from "./MuteButton";
import Reply from "./Reply";
import { startSky } from "./fx";
import { sound } from "./sound";
import { useClubStore, type Scene } from "./store";

/**
 * The Midnight Club as a guest meets it: the gate, the envelope, the letter with the programme and the
 * reply (and, as they are built, the midway with its four stalls, the wall and midnight). The host's
 * dashboard shows the same component as a live preview (preview: nothing is saved or sent, and it can
 * start at any scene).
 */
export default function ClubGuest({
  slug, exp, guest, preview = false, startScene, initialName = "",
}: {
  slug: string; exp: Exp; guest: Guest; preview?: boolean; startScene?: Scene; initialName?: string;
}) {
  const reduced = useReducedMotion();
  const { state, set } = useClubStore(slug, preview, initialName, startScene);
  const sky = useRef<HTMLCanvasElement>(null);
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

  const go = (scene: Scene) => {
    set((s) => ({ scene, far: scene === "letter" ? (Math.max(s.far, 1) as 1 | 2) : s.far }));
    if (!preview) window.scrollTo({ top: 0 });
  };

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
            set((s) => ({ name, scene: s.far >= 1 ? "letter" : "envelope" }));
            if (!preview) window.scrollTo({ top: 0 });
          }}
        />
      );
      break;
    case "envelope":
      body = <Envelope exp={exp} name={state.name} reduced={reduced} onOpen={() => go("letter")} />;
      break;
    default:
      body = (
        <Letter exp={exp} guest={guest} name={state.name} reduced={reduced}>
          <Reply exp={exp} guest={guest} slug={slug} state={state} set={set} preview={preview} />
        </Letter>
      );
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
