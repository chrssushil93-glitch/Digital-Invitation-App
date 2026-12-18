"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Clock3, Pin, RotateCcw, Share2 } from "lucide-react";
import { fill, type Exp, type StallId } from "@/lib/club";
import { SHARED_MSG, inviteUrl, shareText } from "./play";

/** Where a stall's buttons lead (ClubGuest works them out). */
export type Nav = {
  back: () => void;
  next: () => void;
  /** "Next stall", or the way back to the midway when none is left. */
  nextLabel: string;
  /** Pins the result to the wall; missing when the host has turned the wall off. */
  pin?: () => void;
};

/** What every stall is given. T is the stall's result: a fortune, a list of prizes, a mood ticket. */
export type StallProps<T> = {
  exp: Exp;
  slug: string;
  reduced: boolean;
  /** The clock tower's time, shown in the corner. */
  clock: string;
  /** The result kept from the guest's last round here, if any. */
  saved?: T;
  /** Called once when a round ends, with its result. */
  onResult: (r: T) => void;
  nav: Nav;
};

/**
 * The frame every stall shares: the way back, the clock, the striped awning with the stall's title and
 * how to play, the game itself, and once a round ends its result with "PIN TO MY WALL", "SHARE", play
 * again and "NEXT STALL". The stall's colour (set by the host) runs through the awning and its accents.
 */
export default function StallShell({
  exp, id, slug, clock, reduced, finished, result, share, again, onAgain, nav, children,
}: {
  exp: Exp; id: StallId; slug: string; clock: string; reduced: boolean;
  /** Whether a round has ended (the actions show). */
  finished: boolean;
  /** The round's result shown under the game, if the game itself does not show it. */
  result?: ReactNode;
  /** The result in a sentence, for SHARE. */
  share: string;
  again: string;
  onAgain: () => void;
  nav: Nav;
  children: ReactNode;
}) {
  const s = exp.games[id];
  const g = exp.games;
  const how = fill(s.how, { shots: g.balloons.shots, pops: g.balloons.pops, rings: g.rings.rings, wins: g.rings.wins });
  const [note, setNote] = useState("");
  const done = useRef<HTMLDivElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const wasFinished = useRef(finished);

  // A round that has just ended: bring its result into view (the game keeps the guest's eye until then).
  // Playing again takes the result (and the button pressed) away, so the game's own main button, or the
  // game itself while it is busy, takes the focus.
  useEffect(() => {
    const behavior = reduced ? "auto" : "smooth";
    if (finished && !wasFinished.current && done.current) {
      done.current.scrollIntoView({ behavior, block: "nearest" });
      done.current.focus({ preventScroll: true });
    } else if (!finished && wasFinished.current && game.current) {
      const g = game.current;
      const main = g.querySelector<HTMLElement>(".club-btn:not(:disabled)") ?? g.querySelector<HTMLElement>("button:not(:disabled)") ?? g;
      main.focus({ preventScroll: true });
      g.scrollIntoView({ behavior, block: "nearest" });
    }
    wasFinished.current = finished;
    if (!finished) setNote("");
  }, [finished, reduced]);

  const onShare = async () => {
    setNote("");
    const r = await shareText(share, inviteUrl(slug));
    setNote(SHARED_MSG[r]);
  };

  return (
    <section className="st" data-stall={id} aria-labelledby="st-h" style={{ "--stall": s.color } as CSSProperties}>
      {s.bg && <div className="st-bg" style={{ backgroundImage: `url("${s.bg}")` }} aria-hidden="true" />}
      <div className="st-bar">
        <button type="button" className="st-back" onClick={nav.back}>
          <ChevronLeft aria-hidden="true" />
          The midway
        </button>
        <p className="st-clock" key={clock} aria-label={`The clock reads ${clock}`}>
          <Clock3 aria-hidden="true" />
          <span>{clock}</span>
        </p>
      </div>
      <header className="st-head">
        <span className="st-awning" aria-hidden="true" />
        <h2 id="st-h" className="st-title">{s.title}</h2>
        <p className="st-how">{how}</p>
      </header>
      <div className="st-game" ref={game} tabIndex={-1}>{children}</div>
      {finished && (
        <div className="st-done" ref={done} tabIndex={-1} aria-label="Your result">
          {result}
          <div className="st-actions">
            {nav.pin && (
              <button type="button" className="club-btn st-pin" onClick={nav.pin}>
                <Pin aria-hidden="true" />
                Pin to my wall
              </button>
            )}
            <button type="button" className="club-btn ghost st-share" onClick={() => void onShare()}>
              <Share2 aria-hidden="true" />
              Share
            </button>
            <button type="button" className="club-btn ghost st-again" onClick={onAgain}>
              <RotateCcw aria-hidden="true" />
              {again}
            </button>
            <button type="button" className="club-btn st-next" onClick={nav.next}>
              {nav.nextLabel}
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <p className="st-note" role="status">{note}</p>
        </div>
      )}
    </section>
  );
}

/** Prizes as tickets: what a guest won at the balloons or the rings. */
export function PrizeCards({ prizes, label }: { prizes: string[]; label: string }) {
  return (
    <ul className="st-prizes" aria-label={label}>
      {prizes.map((p, i) => (
        <li key={i} className="st-prize" style={{ "--i": i } as CSSProperties}>
          <span className="st-prize-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
          {p}
        </li>
      ))}
    </ul>
  );
}
