"use client";
import { useEffect, useRef, useState } from "react";
import { askMotion, useLiveScene } from "@/components/useLiveScene";

/**
 * init: as the server draws it, the curtain closed over the card. closed: waiting for a tap. opening:
 * the curtain draws back and the hall settles into view. open: the stage is gone. skip: never shown
 * (the visitor prefers reduced motion).
 */
type Phase = "init" | "closed" | "opening" | "open" | "skip";

/** When the stage is taken away, in ms after the tap: the leaves are off the card by then. */
const STAGE_MS = 2600;
/** How far the leaves must be drawn apart (a share of the way) for letting go to open the curtain. */
const PULL_OPENS = 0.2;
/** How far a finger or the mouse may move, in px, before a tap becomes a pull. */
const SLOP = 6;

export type Curtain = { left: string; right: string; top: string };

/**
 * A velvet stage curtain over the card, for templates that open in a theatre (Doc.intro "curtain").
 * A tap (or a short wait) draws both leaves aside and lifts the valance (a finger, or the mouse, can also
 * pull them apart: past a fifth of the way, letting go opens the curtain); the hall behind settles into
 * place, its candles start to flicker, the lettering comes in out of a blur, one line after another,
 * and petals begin to fall (invite.css). Then the hall is a living scene (components/useLiveScene.ts):
 * its layers follow the guest's tilt or mouse and answer their taps. Without JavaScript, or when the
 * visitor prefers reduced motion, the card is shown straight away, still.
 */
export default function CurtainReveal({
  children,
  hint,
  curtain,
  replayLabel,
  autoOpenMs = 3200,
}: {
  children: React.ReactNode;
  hint: string;
  curtain: Curtain;
  replayLabel?: string;
  autoOpenMs?: number;
}) {
  const [phase, setPhase] = useState<Phase>("init");
  const [runKey, setRunKey] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<() => void>(() => {});
  /** (Re)starts the wait before the curtain opens by itself; hold() stops it while a finger is on it. */
  const autoRef = useRef<{ arm: () => void; hold: () => void }>({ arm: () => {}, hold: () => {} });
  /** The pull under way: which pointer, where it started, how wide the stage is, how far it has drawn the leaves. */
  const dragRef = useRef<{ id: number; x0: number; w: number; pull: number } | null>(null);
  /** The click that ends a pull is not a tap. */
  const pulledRef = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("skip");
      return;
    }
    setPhase("closed");
    wrapRef.current?.removeAttribute("data-pulled");
    const timers: number[] = [];
    let auto = 0;
    let opened = false;
    const open = () => {
      window.clearTimeout(auto);
      // the tap is the guest's permission for the music, which starts on this
      window.dispatchEvent(new Event("nm-open"));
      if (opened) return;
      opened = true;
      setPhase("opening");
      timers.push(window.setTimeout(() => setPhase("open"), STAGE_MS));
    };
    openRef.current = open;
    autoRef.current = {
      arm: () => {
        window.clearTimeout(auto);
        if (!opened) auto = window.setTimeout(open, autoOpenMs);
      },
      hold: () => window.clearTimeout(auto),
    };
    autoRef.current.arm();
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(auto);
    };
  }, [runKey, autoOpenMs]);

  // The flames and petals rest while the card is out of view, sparing the guest's battery.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-idle", !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the hall comes alive as the curtain starts to draw back (its layers settle in under the leaves)
  useLiveScene(wrapRef, phase === "opening" || phase === "open");

  /** A pull ends: past a fifth of the way the curtain opens from there (letGo), otherwise it falls back. */
  const endPull = (e: React.PointerEvent, letGo: boolean) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    const wrap = wrapRef.current;
    wrap?.removeAttribute("data-pulling");
    if (letGo && d.pull >= PULL_OPENS) {
      wrap?.setAttribute("data-pulled", "");
      askMotion();
      openRef.current();
    } else {
      setRef.current?.style.setProperty("--pull", "0");
      autoRef.current.arm();
    }
  };

  const shown = phase === "init" || phase === "closed" || phase === "opening";
  return (
    <>
      <div className="cr" data-phase={phase} ref={wrapRef}>
        <div className="crcard">{children}</div>
        {shown && (
          <div
            className="crstage"
            role="button"
            tabIndex={phase === "closed" ? 0 : -1}
            aria-label={hint}
            onPointerDown={(e) => {
              pulledRef.current = false;
              if (phase !== "closed" || e.button > 0) return;
              dragRef.current = { id: e.pointerId, x0: e.clientX, w: e.currentTarget.getBoundingClientRect().width, pull: 0 };
              e.currentTarget.setPointerCapture?.(e.pointerId);
              // the curtain does not open by itself under the guest's finger
              autoRef.current.hold();
            }}
            onPointerMove={(e) => {
              const d = dragRef.current;
              if (!d || d.id !== e.pointerId) return;
              const dx = Math.abs(e.clientX - d.x0);
              if (!pulledRef.current && dx < SLOP) return;
              pulledRef.current = true;
              // the leaves part under the finger, either way it moves: all the way at half the stage
              d.pull = Math.min(1, dx / (d.w / 2));
              wrapRef.current?.setAttribute("data-pulling", "");
              setRef.current?.style.setProperty("--pull", d.pull.toFixed(3));
            }}
            onPointerUp={(e) => endPull(e, true)}
            onPointerCancel={(e) => endPull(e, false)}
            onClick={() => {
              if (pulledRef.current) return;
              // the guest's first tap is when an iPhone may ask to read its tilt
              askMotion();
              openRef.current();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openRef.current();
              }
            }}
          >
            <div className="crset" ref={setRef}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="crleaf l" src={curtain.left} alt="" draggable={false} decoding="async" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="crleaf r" src={curtain.right} alt="" draggable={false} decoding="async" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="crtop" src={curtain.top} alt="" draggable={false} decoding="async" />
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
        <style>{`.crstage{display:none!important}`}</style>
      </noscript>
    </>
  );
}
