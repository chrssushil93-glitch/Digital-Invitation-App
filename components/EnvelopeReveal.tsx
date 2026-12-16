"use client";
import { useEffect, useRef, useState } from "react";

/**
 * init: as the server draws it, the envelope sealed over the card. closed: waiting for a tap. opening:
 * the flap lifts and the envelope falls away. open: the envelope is gone. skip: never shown (the visitor
 * prefers reduced motion).
 */
type Phase = "init" | "closed" | "opening" | "open" | "skip";

/** When the envelope is taken away, in ms after the tap: it has slid out of the frame by then. */
const STAGE_MS = 2900;

export type Envelope = { back: string; flap: string; flapIn: string };

/**
 * A sealed envelope over the card, for templates that arrive by post (Doc.intro "envelope"). The seal
 * glints while it waits; a tap (or a short wait) lifts the flap towards the guest and over the top, the
 * envelope sinks away, and the scene inside settles into view while the lettering comes in out of a blur,
 * line by line (the same entrance as the curtain's, invite.css). Without JavaScript, or when the visitor
 * prefers reduced motion, the card is shown straight away.
 */
export default function EnvelopeReveal({
  children,
  hint,
  envelope,
  replayLabel,
  autoOpenMs = 4500,
}: {
  children: React.ReactNode;
  hint: string;
  envelope: Envelope;
  replayLabel?: string;
  autoOpenMs?: number;
}) {
  const [phase, setPhase] = useState<Phase>("init");
  const [runKey, setRunKey] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("skip");
      return;
    }
    setPhase("closed");
    const timers: number[] = [];
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      // the tap is the guest's permission for the music, which starts on this
      window.dispatchEvent(new Event("nm-open"));
      setPhase("opening");
      timers.push(window.setTimeout(() => setPhase("open"), STAGE_MS));
    };
    openRef.current = open;
    timers.push(window.setTimeout(open, autoOpenMs));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [runKey, autoOpenMs]);

  // The lights and dust rest while the card is out of view, sparing the guest's battery.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-idle", !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const shown = phase === "init" || phase === "closed" || phase === "opening";
  return (
    <>
      <div className="cr env" data-phase={phase} ref={wrapRef}>
        <div className="crcard">{children}</div>
        {shown && (
          <div
            className="crstage envstage"
            role="button"
            tabIndex={phase === "closed" ? 0 : -1}
            aria-label={hint}
            onClick={() => openRef.current()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openRef.current();
              }
            }}
          >
            <div className="envset">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="envback" src={envelope.back} alt="" draggable={false} decoding="async" />
              <div className="envflap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="envface out" src={envelope.flap} alt="" draggable={false} decoding="async" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="envface in" src={envelope.flapIn} alt="" draggable={false} decoding="async" />
                <i className="envglint" />
              </div>
            </div>
            {phase === "closed" && <span className="doorhint">{hint}</span>}
          </div>
        )}
      </div>
      {phase === "open" && replayLabel && (
        <button className="btn ghost small" type="button" style={{ margin: "1rem auto 0", display: "flex" }} onClick={() => setRunKey((k) => k + 1)}>
          {replayLabel}
        </button>
      )}
      <noscript>
        <style>{`.envstage{display:none!important}`}</style>
      </noscript>
    </>
  );
}
