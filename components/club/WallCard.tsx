"use client";
import type { CSSProperties, ReactNode } from "react";
import { FORTUNE_LABEL, type Exp } from "@/lib/club";
import { swatch } from "@/lib/clubgames";
import type { Post, PostBody, PostKind } from "@/lib/clubwall";
import { ICON, WALL_COLOR } from "./Midway";

/** A falling star: the wish's mark on its ticket stub. */
const WISH_ICON = (
  <>
    <path d="M14.5 3.2l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" />
    <path d="M9.2 13.8L3.6 19.4M7 11.8l-3 3M11.6 16l-2.4 2.4" />
  </>
);

/** The colour of a card's stub: the stall's own colour, or the wall's for a wish. */
export function kindColor(kind: PostKind, exp: Exp): string {
  return kind === "wish" ? WALL_COLOR : exp.games[kind].color;
}

/** What the card is: the stall's title, or a wish. */
export function kindTitle(kind: PostKind, exp: Exp): string {
  return kind === "wish" ? "A wish for 2027" : exp.games[kind].title;
}

/** The middle of a card: the fortune, the prizes, the ticket or the wish, and the guest's own line. */
export function CardContent<K extends PostKind>({ kind, body }: { kind: K; body: PostBody[K] }) {
  let main: ReactNode;
  const b = body as PostBody[PostKind];
  switch (kind) {
    case "wish":
      main = <p className="wc-wish">{(b as PostBody["wish"]).text}</p>;
      break;
    case "oracle": {
      const f = b as PostBody["oracle"];
      main = (
        <>
          <p className="wc-cat">{FORTUNE_LABEL[f.cat]}</p>
          <p className="wc-fortune">{f.text}</p>
        </>
      );
      break;
    }
    case "balloons":
    case "rings": {
      const prizes = (b as PostBody["balloons"]).prizes;
      main = prizes.length ? (
        <ul className="wc-prizes" aria-label="Prizes won">
          {prizes.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      ) : (
        <p className="wc-none">No prizes this time</p>
      );
      break;
    }
    case "mood": {
      const t = b as PostBody["mood"];
      const dot = swatch(t.colour);
      main = (
        <>
          <p className="wc-mood-main">{t.mood}</p>
          <dl className="wc-mood">
            <div>
              <dt>Lucky colour</dt>
              <dd>{dot && <i className="wc-swatch" style={{ background: dot }} aria-hidden="true" />}{t.colour}</dd>
            </div>
            <div><dt>Lucky number</dt><dd>{t.number}</dd></div>
            <div><dt>Your month</dt><dd>{t.month}</dd></div>
            <div><dt>Snack of the year</dt><dd>{t.snack}</dd></div>
            <div className="wide"><dt>Resolution</dt><dd>{t.resolution}</dd></div>
          </dl>
          <p className="wc-no">No. {t.no}</p>
        </>
      );
      break;
    }
  }
  const note = "note" in b ? b.note : undefined;
  return (
    <>
      {main}
      {note && <p className="wc-note">{note}</p>}
    </>
  );
}

/** A card's slight tilt, the same every time for the same pin. */
function tilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 9) - 4) * 0.55;
}

/**
 * One pin on the wall: a ticket stub held by a brass tack, its stub in the stall's colour with the
 * stall's mark, then what it holds, the photo, who pinned it and when, and its buttons.
 */
export function WallCard({
  post, exp, when, actions, onRef,
}: {
  post: Post; exp: Exp; when: string; actions: ReactNode; onRef?: (el: HTMLElement | null) => void;
}) {
  const kind = post.kind;
  return (
    <article
      className="wc"
      data-kind={kind}
      data-status={post.status}
      data-mine={post.mine ? "true" : undefined}
      ref={onRef}
      tabIndex={-1}
      aria-label={`${kindTitle(kind, exp)}, pinned by ${post.name}`}
      style={{ "--stall": kindColor(kind, exp), "--tilt": `${tilt(post.id)}deg` } as CSSProperties}
    >
      <span className="wc-tack" aria-hidden="true" />
      <div className="wc-stub" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">{kind === "wish" ? WISH_ICON : ICON[kind]}</svg>
      </div>
      <div className="wc-main">
        <p className="wc-kind">{kindTitle(kind, exp)}</p>
        {post.status === "pending" && <p className="wc-wait">Waiting for the host&rsquo;s approval</p>}
        <CardContent kind={kind} body={post.body} />
        {post.photo && (
          // A guest's photo from the wall's own bucket, already shrunk by their phone.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="wc-photo" src={post.photo} alt={`Photo pinned by ${post.name}`} loading="lazy" decoding="async" />
        )}
        <p className="wc-foot">
          <span className="wc-by">{post.name}</span>
          {when && <time dateTime={post.at}>{when}</time>}
        </p>
        <div className="wc-actions">{actions}</div>
      </div>
    </article>
  );
}

/** How long ago a pin went up, in a few words. */
export function ago(iso: string, now: number): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
