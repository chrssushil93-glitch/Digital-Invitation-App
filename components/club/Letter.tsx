"use client";
import { NO_NAME, fillName, type Exp, type Guest } from "@/lib/club";

/** The host's letter on paper: heading, "Dear {name},", the text and the sign-off. */
export default function Letter({ exp, guest, name }: { exp: Exp; guest: Guest; name: string }) {
  const l = exp.letter;
  return (
    <section className="cl" aria-labelledby="cl-h">
      <article className={`cl-paper paper-${l.paper} font-${l.font} size-${l.size} align-${l.align}`}>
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
      </article>
    </section>
  );
}
