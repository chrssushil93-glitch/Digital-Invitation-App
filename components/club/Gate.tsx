"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import gsap from "gsap";
import { NAME_MAX, cleanName, type Exp } from "@/lib/club";
import { Fair, GateLeaf } from "./art";
import { sound } from "./sound";

/** Bulbs around the marquee, in order clockwise from the top-left corner, so they chase. */
function bulbPlaces(across: number, down: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < across; i++) out.push({ x: (i / (across - 1)) * 100, y: 0 });
  for (let j = 1; j <= down; j++) out.push({ x: 100, y: (j / (down + 1)) * 100 });
  for (let i = across - 1; i >= 0; i--) out.push({ x: (i / (across - 1)) * 100, y: 100 });
  for (let j = down; j >= 1; j--) out.push({ x: 0, y: (j / (down + 1)) * 100 });
  return out;
}
const BULBS = bulbPlaces(13, 3);

/** "The Midnight Club" → ["The", "Midnight Club"]: the sign letters a leading "The" small, above the rest. */
export function splitThe(title: string): [string, string] {
  const m = /^(the)\s+(\S[\s\S]*)$/i.exec(title.trim());
  return m ? [m[1], m[2]] : ["", title];
}

/** "s", "m" or "l": how much room a name needs, so long names get a smaller size instead of spilling. */
export function nameSize(name: string): "s" | "m" | "l" {
  const n = Array.from(name).length;
  return n > 22 ? "l" : n > 13 ? "m" : "s";
}

/**
 * The gate: night sky, the fair on the horizon, a marquee sign whose bulbs light in turn, iron gates,
 * and the ticket booth asking the guest's name. "LET ME IN" prints their admission ticket, the
 * turnstile clicks, the gates swing open and the guest walks through (onEnter).
 */
export default function Gate({
  exp, name, reduced, onEnter,
}: {
  exp: Exp; name: string; reduced: boolean; onEnter: (name: string) => void;
}) {
  const [value, setValue] = useState(name);
  const [err, setErr] = useState("");
  const [ticket, setTicket] = useState("");
  const touched = useRef(false);
  const root = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // A name remembered on this device arrives just after the first paint.
  useEffect(() => {
    if (!touched.current) setValue(name);
  }, [name]);

  // When the ticket has printed, run the walk through the gates.
  useLayoutEffect(() => {
    if (!ticket) return;
    if (reduced) {
      onEnter(ticket);
      return;
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: () => onEnter(ticket) });
      tl.fromTo(".cg-ticket", { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: "power2.out" })
        .add(() => sound.sfx("turnstile"), "+=0.1")
        .to(".cg-booth", { yPercent: 115, duration: 0.5, ease: "power2.in" }, "+=0.35")
        .to(".cg-ticket", { y: -140, scale: 0.7, opacity: 0, duration: 0.45, ease: "power2.in" }, "<")
        .add(() => sound.sfx("creak"), "<")
        // The leaves swing in, away from the guest, and stop short of edge-on so their medallions never show mirrored.
        .to(".cgl-l", { rotateY: 80, transformPerspective: 420, duration: 1.3, ease: "power2.inOut" }, "<0.1")
        .to(".cgl-r", { rotateY: -80, transformPerspective: 420, duration: 1.3, ease: "power2.inOut" }, "<")
        .to(".cg-beyond", { opacity: 1, duration: 0.8 }, "<0.3")
        .to(".cg-scene", { scale: 1.9, opacity: 0, duration: 0.8, ease: "power2.in" }, "-=0.45");
    }, root);
    return () => ctx.revert();
    // onEnter changes identity on every render of the parent; the walk runs once per ticket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket, reduced]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ticket) return;
    const n = cleanName(value);
    if (!n) {
      setErr("Type your name to get your ticket.");
      const el = root.current?.querySelector(".cg-booth");
      el?.classList.remove("shake");
      void (el as HTMLElement | null)?.offsetWidth;
      el?.classList.add("shake");
      input.current?.focus();
      return;
    }
    setErr("");
    sound.unlock();
    sound.music(true);
    sound.sfx("click");
    setTicket(n);
  };

  const [the, rest] = splitThe(exp.brand.name);
  const len = Array.from(rest).length;
  return (
    <section className="cg" ref={root} aria-labelledby="cg-title">
      {exp.look.scenery !== "none" && <Fair kind={exp.look.scenery} />}
      <div className="cg-scene">
        <div className="cg-sign" data-len={len > 26 ? "xl" : len > 17 ? "l" : "m"}>
          <span className="cg-bulbs" aria-hidden="true">
            {BULBS.map((b, i) => (
              <i key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, "--i": i } as CSSProperties} />
            ))}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {exp.look.logo && <img className="cg-logo" src={exp.look.logo} alt="" />}
          <h1 id="cg-title" className="cg-title">
            {the && <span className="cg-the">{the}</span>}
            {the && " "}
            <span className="cg-name">{rest}</span>
          </h1>
          <p className="cg-sub">{exp.brand.sub}</p>
        </div>
        <p className="cg-ribbon"><span>{exp.brand.tagline}</span></p>
        <p className="cg-welcome">{exp.brand.welcome}</p>
        <div className="cg-entry" aria-hidden="true">
          <span className="cg-post l" />
          <div className="cg-gates">
            <div className="cg-beyond" />
            <GateLeaf side="l" year={exp.brand.year} />
            <GateLeaf side="r" year={exp.brand.year} />
          </div>
          <span className="cg-post r" />
        </div>
      </div>
      <form className="cg-booth" onSubmit={submit} noValidate>
        <span className="cg-awning" aria-hidden="true" />
        <div className="cg-slot" aria-hidden={!ticket}>
          {ticket && (
            <div className="cg-ticket" role="img" aria-label={`Admission ticket for ${ticket}`}>
              <span className="cg-tstub">No.<b>{exp.brand.year}</b></span>
              <span className="cg-tmain">
                <span className="cg-tadmit">ADMIT ONE</span>
                <span className={`cg-tname n-${nameSize(ticket)}`}>{ticket}</span>
              </span>
            </div>
          )}
        </div>
        <label className="cg-label" htmlFor="cg-name">{exp.brand.ask}</label>
        <input
          ref={input}
          id="cg-name"
          className="cg-input"
          name="name"
          type="text"
          autoComplete="given-name"
          enterKeyHint="go"
          maxLength={NAME_MAX}
          value={value}
          aria-invalid={err ? true : undefined}
          aria-describedby={err ? "cg-err" : undefined}
          onChange={(e) => {
            touched.current = true;
            setValue(e.target.value);
            if (err) setErr("");
          }}
        />
        {err && <p id="cg-err" className="cg-err" role="alert">{err}</p>}
        <button type="submit" className="club-btn cg-enter" disabled={!!ticket}>{exp.brand.enter}</button>
      </form>
    </section>
  );
}
