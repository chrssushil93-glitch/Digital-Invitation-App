"use client";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import gsap from "gsap";
import { NO_NAME, fillName, type Exp } from "@/lib/club";
import { WaxSeal, initialsOf } from "./art";
import { nameSize } from "./Gate";
import { sound } from "./sound";

const HOLD_MS = 1200;
const RING = 2 * Math.PI * 46;

/**
 * The envelope: the guest's name on it and a wax seal. Pressing and holding the seal fills a gold ring;
 * at the end the seal cracks, the flap lifts and the letter slides out (onOpen). A keyboard press on the
 * seal, or the "Open it" button, opens it straight away.
 */
export default function Envelope({
  exp, name, reduced, onOpen,
}: {
  exp: Exp; name: string; reduced: boolean; onOpen: () => void;
}) {
  const [p, setP] = useState(0);
  const [opening, setOpening] = useState(false);
  const [nudge, setNudge] = useState(false);
  const root = useRef<HTMLElement>(null);
  const hold = useRef<{ t0: number; raf: number } | null>(null);
  const shown = name || NO_NAME;

  useEffect(() => () => {
    if (hold.current) cancelAnimationFrame(hold.current.raf);
  }, []);

  const open = () => {
    if (opening) return;
    if (hold.current) cancelAnimationFrame(hold.current.raf);
    hold.current = null;
    setP(1);
    setOpening(true);
    sound.unlock();
    sound.sfx("crack");
    if (reduced) {
      onOpen();
      return;
    }
    gsap.context(() => {
      gsap.timeline({ onComplete: onOpen })
        .to(".ws-l", { x: -18, y: 40, rotate: -28, opacity: 0, duration: 0.65, ease: "power2.in", transformOrigin: "50% 50%" })
        .to(".ws-r", { x: 18, y: 44, rotate: 24, opacity: 0, duration: 0.65, ease: "power2.in", transformOrigin: "50% 50%" }, "<")
        .to(".ws-crack", { opacity: 0, duration: 0.2 }, "<")
        .to(".ce-ring", { opacity: 0, duration: 0.3 }, "<")
        // The greeting steps aside so the letter has the stage as it rises.
        .to(".ce-greet, .ce-hint, .ce-open", { opacity: 0, y: -12, duration: 0.45 }, "<")
        .add(() => sound.sfx("paper"), "-=0.2")
        .to(".ce-flap", { rotateX: 180, duration: 0.75, ease: "power2.inOut" }, "-=0.25")
        .set(".ce-flap", { zIndex: 1 }, "-=0.38")
        .to(".ce-peek", { yPercent: -58, duration: 0.85, ease: "power2.out" })
        .to(".ce-env", { y: 90, opacity: 0, duration: 0.55, ease: "power2.in" }, "+=0.2");
    }, root);
  };

  const tick = () => {
    const h = hold.current;
    if (!h) return;
    const v = Math.min(1, (performance.now() - h.t0) / HOLD_MS);
    setP(v);
    if (v >= 1) open();
    else h.raf = requestAnimationFrame(tick);
  };

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (opening || e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    sound.unlock();
    setNudge(false);
    hold.current = { t0: performance.now(), raf: requestAnimationFrame(tick) };
  };

  const up = () => {
    const h = hold.current;
    if (!h || opening) return;
    cancelAnimationFrame(h.raf);
    hold.current = null;
    if (p < 1) {
      setNudge(true);
      setP(0);
    }
  };

  // A click with no pointer behind it is a keyboard press: open at once.
  const click = (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) open();
  };

  const shake = opening ? 0 : p;
  return (
    <section className="ce" ref={root} aria-labelledby="ce-greet">
      <h2 id="ce-greet" className="ce-greet">{fillName(exp.brand.arrived, shown)}</h2>
      <div className="ce-env">
        <div className="ce-back" />
        <div className="ce-peek" aria-hidden="true">
          <span className="ce-peek-head">{exp.letter.heading}</span>
          <span className="ce-peek-lines" />
        </div>
        <div className="ce-front">
          <span className="ce-for">for</span>
          <span className={`ce-name n-${nameSize(shown)}`}>{shown}</span>
        </div>
        <div className="ce-flap" />
        <button
          type="button"
          className="ce-seal"
          aria-label={`Open the envelope. ${exp.brand.hold}.`}
          aria-describedby="ce-hint"
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={click}
          onContextMenu={(e) => e.preventDefault()}
          style={{ "--shake": shake } as CSSProperties}
          data-crack={p > 0.55 || opening ? "" : undefined}
          data-holding={p > 0 && !opening ? "" : undefined}
        >
          <svg className="ce-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" className="ce-ring-bg" />
            <circle cx="50" cy="50" r="46" className="ce-ring-fill" style={{ strokeDasharray: RING, strokeDashoffset: RING * (1 - p) }} />
          </svg>
          <WaxSeal initials={initialsOf(exp.brand.name)} />
        </button>
      </div>
      <p id="ce-hint" className="ce-hint" aria-live="polite">{nudge ? "Keep holding until the seal cracks" : exp.brand.hold}</p>
      <button type="button" className="club-btn ghost ce-open" onClick={open} disabled={opening}>Open it</button>
    </section>
  );
}
