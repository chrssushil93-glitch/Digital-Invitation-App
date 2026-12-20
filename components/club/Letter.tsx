"use client";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { NO_NAME, fillName, type Exp, type Guest } from "@/lib/club";
import Programme, { hasProgramme } from "./Programme";

/**
 * The host's letter on paper: their logo at its head, the heading, "Dear {name},", the text, the sign-off
 * and their photos pinned under it as polaroids. Under it, folded, the
 * programme (Programme.tsx), and under that the reply stub (passed in as children). "See the details"
 * scrolls down to the programme, which opens as it arrives.
 */
export default function Letter({
  exp, guest, name, reduced, children,
}: {
  exp: Exp; guest: Guest; name: string; reduced: boolean; children?: ReactNode;
}) {
  const l = exp.letter;
  const details = hasProgramme(guest);
  const toDetails = () => {
    document.getElementById(details ? "cl-details" : "cl-reply")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  return (
    <section className="cl" aria-labelledby="cl-h">
      <article className={`cl-paper paper-${l.paper} font-${l.font} size-${l.size} align-${l.align}${details ? " has-more" : ""}`}>
        {l.deco !== "none" && <span className={`cl-deco deco-${l.deco}`} aria-hidden="true" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {exp.look.logo && <img className="cl-logo" src={exp.look.logo} alt="" />}
        <h2 id="cl-h" className="cl-heading">{l.heading}</h2>
        <p className="cl-greet">{fillName(l.greeting, name || NO_NAME)}</p>
        <div className="cl-body">
          {l.body.split("\n\n").map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        <p className="cl-sign">
          {l.signoff}
          {guest.hosts && <span className="cl-host">{guest.hosts}</span>}
        </p>
        {exp.look.photos.length > 0 && (
          <ul id="cl-photos" className="cl-photos">
            {exp.look.photos.map((src, i) => (
              <li key={src} className="cl-polaroid">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1} from ${guest.hosts || "the hosts"}`} loading="lazy" />
              </li>
            ))}
          </ul>
        )}
        {(details || children) && (
          <button type="button" className="cl-cue" onClick={toDetails}>
            {details ? "See the details" : "Reply"}
            <ChevronDown aria-hidden="true" />
          </button>
        )}
      </article>
      {details && <Programme guest={guest} paper={l.paper} reduced={reduced} />}
      {children}
    </section>
  );
}
