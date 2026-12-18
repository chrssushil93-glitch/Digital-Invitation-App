"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, Clock3, PenLine, Pin, RefreshCw, Share2, Trash2 } from "lucide-react";
import type { Exp } from "@/lib/club";
import { cleanPost, postText, type Post } from "@/lib/clubwall";
import PinSheet, { type PinStart, type Pinned } from "./PinSheet";
import { SHARED_MSG, inviteUrl, shareText } from "./play";
import type { ClubState } from "./store";
import { WallCard, ago } from "./WallCard";

/** How often the wall looks for new pins while it is on screen. */
const POLL_MS = 30_000;

type Board =
  | { phase: "loading" }
  | { phase: "ready"; posts: Post[]; more: boolean }
  | { phase: "error" }
  | { phase: "closed" }
  | { phase: "guests" };

/** Pins in order, newest first, each once (a newer copy replaces an older one). */
function merge(fresh: Post[], older: Post[]): Post[] {
  const seen = new Set(fresh.map((p) => p.id));
  return [...fresh, ...older.filter((p) => !seen.has(p.id))];
}

/**
 * The Midnight Wall: a noticeboard of what guests have pinned, ticket stubs held by brass tacks. Real
 * pins only, newest first, looked up again every 30 seconds while the wall is on screen and after the
 * guest's own pins. A guest pins a result or writes a wish (PinSheet), takes down their own pins, and
 * shares any card. When the host keeps the wall for guests who have said yes, others are sent to reply.
 */
export default function Wall({
  exp, slug, state, set, clock, preview, openWith, onOpened, onBack, onReply,
}: {
  exp: Exp;
  slug: string;
  state: ClubState;
  set: (patch: Partial<ClubState>) => void;
  clock: string;
  preview: boolean;
  /** Open the pin sheet straight away (the guest came from a stall's "Pin to my wall"). */
  openWith: PinStart | null;
  onOpened: () => void;
  onBack: () => void;
  onReply: () => void;
}) {
  const [board, setBoard] = useState<Board>({ phase: "loading" });
  const [older, setOlder] = useState<Post[]>([]);
  const [olderMore, setOlderMore] = useState<boolean | null>(null);
  const [fetchingOlder, setFetchingOlder] = useState(false);
  const [sheet, setSheet] = useState<PinStart | null>(openWith);
  const [news, setNews] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const focusAfter = useRef<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pinButton = useRef<HTMLButtonElement>(null);
  const section = useRef<HTMLElement>(null);
  // The sheet is drawn in the page's root, beside the sound button: the scene's fade-in makes the scene a
  // layer of its own, and a sheet inside it would sit under anything fixed outside it.
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setLayer(section.current?.closest<HTMLElement>(".club") ?? section.current);
  }, []);
  const secret = state.secret;

  useEffect(() => {
    if (openWith) onOpened();
    // once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const read = useCallback(
    async (before?: string): Promise<{ ok: true; posts: Post[]; more: boolean } | { ok: false; phase: "error" | "closed" | "guests" }> => {
      try {
        const q = new URLSearchParams({ slug });
        if (before) q.set("before", before);
        const res = await fetch(`/api/club/wall?${q}`, { headers: secret ? { "x-club-key": secret } : {}, cache: "no-store" });
        const j = (await res.json().catch(() => null)) as { ok?: boolean; posts?: unknown[]; more?: boolean; error?: string } | null;
        if (j?.ok) return { ok: true, posts: (j.posts ?? []).map(cleanPost).filter((p): p is Post => p !== null), more: j.more === true };
        return { ok: false, phase: j?.error === "guests" ? "guests" : j?.error === "closed" ? "closed" : "error" };
      } catch {
        return { ok: false, phase: "error" };
      }
    },
    [slug, secret],
  );

  const refresh = useCallback(async () => {
    const r = await read();
    setNow(Date.now());
    if (r.ok) setBoard({ phase: "ready", posts: r.posts, more: r.more });
    // A failed look-up keeps what is on screen; only a wall never seen shows the error.
    else setBoard((b) => (b.phase === "ready" && r.phase === "error" ? b : { phase: r.phase }));
  }, [read]);

  // On screen: now, then every 30 seconds while the page is visible, and on coming back to it.
  useEffect(() => {
    void refresh();
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const t = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  // A wall that turns out to be shut (or kept for guests who said yes) closes a sheet opened from a stall.
  useEffect(() => {
    if (board.phase === "closed" || board.phase === "guests") setSheet(null);
  }, [board.phase]);

  // After the guest's own pin, its card takes the focus.
  useEffect(() => {
    const id = focusAfter.current;
    if (!id || board.phase !== "ready") return;
    const el = cards.current.get(id);
    if (!el) return;
    focusAfter.current = null;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center", behavior: "instant" });
  }, [board]);

  const posts = board.phase === "ready" ? merge(board.posts, older) : [];
  const more = board.phase === "ready" && (olderMore ?? board.more);

  const showOlder = async () => {
    const last = posts[posts.length - 1];
    if (!last || fetchingOlder) return;
    setFetchingOlder(true);
    const r = await read(last.at);
    setFetchingOlder(false);
    if (r.ok) {
      setOlder((o) => merge(o, r.posts));
      setOlderMore(r.more);
    } else setNews("Could not fetch older pins. Please try again.");
  };

  const open = (s: PinStart) => {
    const a = document.activeElement as HTMLElement | null;
    opener.current = a && a !== document.body ? a : null;
    setNews("");
    setSheet(s);
  };
  const close = () => {
    setSheet(null);
    // Back to the button that opened the sheet; a sheet opened from a stall hands the focus to "Pin a result".
    const back = opener.current?.isConnected ? opener.current : pinButton.current;
    back?.focus({ preventScroll: true });
  };
  const pinned = (p: Pinned) => {
    setSheet(null);
    focusAfter.current = p.id;
    setNews(p.status === "pending" ? "Pinned. It shows on the wall once the host approves it." : "Pinned to the wall.");
    void refresh();
  };

  const share = async (p: Post) => {
    const r = await shareText(postText(p, exp), inviteUrl(slug));
    setNews(SHARED_MSG[r]);
  };

  const remove = async (p: Post) => {
    setAsking(null);
    try {
      const res = await fetch("/api/club/wall", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, secret, id: p.id }),
      });
      const j = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (!j?.ok) throw new Error("refused");
      setOlder((o) => o.filter((x) => x.id !== p.id));
      setBoard((b) => (b.phase === "ready" ? { ...b, posts: b.posts.filter((x) => x.id !== p.id) } : b));
      setNews("Your pin is down.");
    } catch {
      setNews("Could not take the pin down. Please try again.");
    }
  };

  const actions = (p: Post) => (
    <>
      <button type="button" className="wc-btn" onClick={() => void share(p)} aria-label={`Share ${p.name}’s pin`}>
        <Share2 aria-hidden="true" />
        Share
      </button>
      {p.mine && asking !== p.id && (
        <button type="button" className="wc-btn" onClick={() => setAsking(p.id)} aria-label="Remove your pin">
          <Trash2 aria-hidden="true" />
          Remove
        </button>
      )}
      {p.mine && asking === p.id && (
        <span className="wc-ask" role="group" aria-label="Take this pin down?">
          <span>Take it down?</span>
          <button type="button" className="wc-btn danger" onClick={() => void remove(p)}>Remove</button>
          <button type="button" className="wc-btn" onClick={() => setAsking(null)}>Keep it</button>
        </span>
      )}
    </>
  );

  const canPin = board.phase === "ready";

  return (
    <section className="wl" aria-labelledby="wl-h" ref={section}>
      <div className="st-bar">
        <button type="button" className="st-back" onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
          The midway
        </button>
        <p className="st-clock" aria-label={`The clock reads ${clock}`}>
          <Clock3 aria-hidden="true" />
          <span>{clock}</span>
        </p>
      </div>
      <header className="wl-head">
        <h2 id="wl-h" className="wl-title">{exp.wall.title}</h2>
        {exp.wall.sub && <p className="wl-sub">{exp.wall.sub}</p>}
      </header>
      {canPin && (
        <div className="wl-pin">
          <button type="button" className="club-btn" ref={pinButton} onClick={() => open({ mode: "result" })}>
            <Pin aria-hidden="true" />
            Pin a result
          </button>
          <button type="button" className="club-btn ghost" onClick={() => open({ mode: "wish" })}>
            <PenLine aria-hidden="true" />
            Write a wish
          </button>
        </div>
      )}
      <p className="wl-news" role="status">{news}</p>

      <div className="wl-board">
        {board.phase === "loading" && <p className="wl-state">Opening the wall…</p>}
        {board.phase === "error" && (
          <div className="wl-state">
            <p>Could not open the wall. Check your connection and try again.</p>
            <button type="button" className="club-btn ghost" onClick={() => { setBoard({ phase: "loading" }); void refresh(); }}>
              <RefreshCw aria-hidden="true" />
              Try again
            </button>
          </div>
        )}
        {board.phase === "closed" && (
          <p className="wl-state">{preview ? "The wall opens once the invitation is published." : "The wall is closed right now."}</p>
        )}
        {board.phase === "guests" && (
          <div className="wl-state">
            <p>The wall is open to guests who have said yes.</p>
            <button type="button" className="club-btn" onClick={onReply}>Reply now</button>
          </div>
        )}
        {board.phase === "ready" && !posts.length && <p className="wl-state wl-empty">Nothing pinned yet. Be the first.</p>}
        {posts.length > 0 && (
          <div className="wl-cards">
            {posts.map((p) => (
              <WallCard
                key={p.id}
                post={p}
                exp={exp}
                when={now ? ago(p.at, now) : ""}
                actions={actions(p)}
                onRef={(el) => {
                  if (el) cards.current.set(p.id, el);
                  else cards.current.delete(p.id);
                }}
              />
            ))}
          </div>
        )}
        {more && (
          <button type="button" className="club-btn ghost wl-older" onClick={() => void showOlder()} disabled={fetchingOlder}>
            {fetchingOlder ? "Fetching older pins…" : "Show older pins"}
          </button>
        )}
      </div>

      {sheet && layer && createPortal(
        <PinSheet exp={exp} slug={slug} state={state} set={set} start={sheet} preview={preview} onClose={close} onPinned={pinned} />,
        layer,
      )}
    </section>
  );
}
