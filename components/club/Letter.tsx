"use client";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { NO_NAME, fillName, type Exp, type Guest } from "@/lib/club";
import Programme, { hasProgramme } from "./Programme";

/**
 * The host's letter on paper: heading, "Dear {name},", the text and the sign-off. Under it, folded, the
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
