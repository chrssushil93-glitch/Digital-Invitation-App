"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { Camera, X } from "lucide-react";
import { STALL_IDS, cleanName, type Exp, type StallId } from "@/lib/club";
import { PIN_ERROR, bodyFor, wishProblem, type PostKind } from "@/lib/clubwall";
import { WISH_LEN, tidyLine, wordProblem } from "@/lib/clubwords";
import { saveResults } from "./play";
import { shrinkPhoto } from "./photo";
import type { ClubState } from "./store";
import { CardContent, kindColor, kindTitle } from "./WallCard";

export type PinStart = { mode: "result"; stall?: StallId } | { mode: "wish" };
export type Pinned = { id: string; status: "live" | "pending" };

const chars = (s: string) => Array.from(s).length;

/**
 * The sheet a guest pins from: a result they have won (picked from those they have, the stall they came
 * from first) with a line of their own, or a wish in their own words; their name; and, when the host
 * takes photos, a photo, shrunk on the phone before it is sent. The words are checked here first, then
 * by the site and the database. A pin that fails leaves everything as typed.
 */
export default function PinSheet({
  exp, slug, state, set, start, preview, onClose, onPinned,
}: {
  exp: Exp;
  slug: string;
  state: ClubState;
  set: (patch: Partial<ClubState>) => void;
  start: PinStart;
  preview: boolean;
  onClose: () => void;
  onPinned: (p: Pinned) => void;
}) {
  const uid = useId();
  const played = STALL_IDS.filter((id) => bodyFor(id, state.results) !== null);
  const [mode, setMode] = useState<"result" | "wish">(start.mode);
  const [stall, setStall] = useState<StallId | undefined>(
    start.mode === "result" && start.stall && played.includes(start.stall) ? start.stall : played[0],
  );
  // The line under a result and the wish are kept apart, so switching between them loses neither.
  const [note, setNote] = useState("");
  const [wish, setWish] = useState("");
  const text = mode === "wish" ? wish : note;
  const [name, setName] = useState(state.name);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Opening: the first box takes the focus and the page behind stops scrolling.
  useEffect(() => {
    first.current?.focus();
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = was;
    };
  }, [mode]);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  const kind: PostKind = mode === "wish" ? "wish" : stall ?? "oracle";
  const body = mode === "wish" ? { text: tidyLine(text) } : stall ? bodyFor(stall, state.results, text) : null;

  // Tab stays inside the sheet; Escape closes it.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && !busy) {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !box.current) return;
    const all = Array.from(box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), textarea:not(:disabled)"))
      .filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!all.length) return;
    const a = all[0];
    const z = all[all.length - 1];
    if (e.shiftKey && document.activeElement === a) {
      e.preventDefault();
      z.focus();
    } else if (!e.shiftKey && document.activeElement === z) {
      e.preventDefault();
      a.focus();
    }
  };

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    setErr("");
    setReading(true);
    try {
      const blob = await shrinkPhoto(f);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setErr("That photo could not be read. Try a JPEG or PNG photo.");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr("");
    const who = cleanName(name);
    if (!who) return setErr(PIN_ERROR.name);
    const nameProblem = wordProblem(who);
    if (nameProblem) return setErr(nameProblem === "link" ? "Your name cannot hold a web address." : "Your name has a word the wall does not allow. Please change it.");
    const p = wishProblem(text, mode === "wish");
    if (p) return setErr(PIN_ERROR[p]);
    if (!body) return setErr("Play a stall first, then pin what you win.");
    if (preview) return setErr("Preview: nothing is sent.");

    setBusy(true);
    try {
      let path: string | null = null;
      if (photo) {
        const fd = new FormData();
        fd.set("slug", slug);
        fd.set("secret", state.secret);
        fd.set("file", photo.blob, "photo.jpg");
        const res = await fetch("/api/club/photo", { method: "POST", body: fd });
        const j = (await res.json().catch(() => null)) as { ok?: boolean; path?: string; error?: string } | null;
        if (!j?.ok || !j.path) {
          const why = j?.error;
          setErr(why === "busy" || why === "photos" || why === "closed" || why === "guests" ? PIN_ERROR[why] : j ? PIN_ERROR.photo : PIN_ERROR.failed);
          return;
        }
        path = j.path;
      }
      const res = await fetch("/api/club/wall", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, secret: state.secret, name: who, kind, body, photo: path }),
      });
      const j = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; status?: string; error?: string } | null;
      if (!j?.ok || !j.id) {
        setErr((j?.error && PIN_ERROR[j.error]) || PIN_ERROR.failed);
        return;
      }
      // Kept on the phone: the name for next time, and a wish for the souvenir.
      if (who !== state.name) set({ name: who });
      if (mode === "wish") {
        const results = { ...state.results, wish: tidyLine(text) };
        set({ results });
        saveResults(slug, state.secret, who, results);
      }
      onPinned({ id: j.id, status: j.status === "pending" ? "pending" : "live" });
    } catch {
      setErr(PIN_ERROR.failed);
    } finally {
      setBusy(false);
    }
  };

  const left = WISH_LEN - chars(tidyLine(text));
  const title = mode === "wish" ? "Write a wish" : "Pin a result";

  return (
    <div className="ps-back" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="ps" role="dialog" aria-modal="true" aria-labelledby={`${uid}-h`} ref={box} onKeyDown={onKey}>
        <div className="ps-top">
          <div className="ps-head">
            <h3 id={`${uid}-h`} className="ps-h">{title}</h3>
            <button type="button" className="ps-close" onClick={onClose} disabled={busy} aria-label="Close">
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="ps-modes" role="group" aria-label="What to pin">
            <button type="button" className="ps-mode" aria-pressed={mode === "result"} onClick={() => { setMode("result"); setErr(""); }}>
              A result
            </button>
            <button type="button" className="ps-mode" aria-pressed={mode === "wish"} onClick={() => { setMode("wish"); setErr(""); }}>
              A wish
            </button>
          </div>
        </div>
        {/* The middle scrolls; the heading and the buttons stay in reach. */}
        <form className="ps-form" onSubmit={(e) => void submit(e)} noValidate>
          <div className="ps-body">
            {mode === "result" && !played.length && (
              <p className="ps-empty">Play a stall first, then pin what you win. Or write a wish instead.</p>
            )}
            {mode === "result" && played.length > 0 && (
              <>
                {played.length > 1 && (
                  <fieldset className="ps-pick">
                    <legend>Which result</legend>
                    {played.map((id) => (
                      <label key={id} className="ps-opt" style={{ "--stall": kindColor(id, exp) } as CSSProperties}>
                        <input type="radio" name={`${uid}-stall`} value={id} checked={stall === id} onChange={() => setStall(id)} />
                        <span>{exp.games[id].title}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
                {stall && body && (
                  <div className="ps-preview wc" data-kind={stall} style={{ "--stall": kindColor(stall, exp) } as CSSProperties}>
                    <div className="wc-main">
                      <p className="wc-kind">{kindTitle(stall, exp)}</p>
                      <CardContent kind={stall} body={bodyFor(stall, state.results)!} />
                    </div>
                  </div>
                )}
                <label className="ps-field">
                  <span>Add a line of your own <small>(optional)</small></span>
                  <input
                    ref={(el) => { first.current = el; }}
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={WISH_LEN * 2}
                    aria-describedby={`${uid}-left`}
                    enterKeyHint="done"
                  />
                </label>
              </>
            )}
            {mode === "wish" && (
              <label className="ps-field">
                <span>Your wish for 2027</span>
                <textarea
                  ref={(el) => { first.current = el; }}
                  value={wish}
                  onChange={(e) => setWish(e.target.value)}
                  rows={3}
                  maxLength={WISH_LEN * 2}
                  aria-describedby={`${uid}-left`}
                  placeholder="More chai, fewer meetings…"
                />
              </label>
            )}
            {(mode === "wish" || played.length > 0) && (
              <p id={`${uid}-left`} className={`ps-left${left < 0 ? " over" : ""}`}>
                {left >= 0 ? `${left} characters left` : `${-left} characters too many`}
              </p>
            )}
            <label className="ps-field">
              <span>Your name</span>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={64} autoComplete="given-name" enterKeyHint="done" />
            </label>
            {exp.wall.photos && (
              <div className="ps-photo">
                {photo ? (
                  <>
                    {/* The guest's own photo, shown from their phone before it is sent. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} alt="Your photo" />
                    <button type="button" className="club-btn ghost" onClick={() => setPhoto(null)} disabled={busy}>Remove photo</button>
                  </>
                ) : (
                  <label className="club-btn ghost ps-add">
                    <Camera aria-hidden="true" />
                    {reading ? "Reading the photo…" : "Add a photo"}
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*"
                      className="ps-file"
                      disabled={busy || reading}
                      onChange={(e) => void pickPhoto(e.target.files?.[0])}
                    />
                  </label>
                )}
                <p className="ps-hint">Photos show on the wall once the host approves them.</p>
              </div>
            )}
            {exp.wall.approve === "all" && <p className="ps-hint">The host approves each pin before it shows on the wall.</p>}
          </div>
          <div className="ps-foot">
            <p className="ps-err" role="alert">{err}</p>
            <div className="ps-actions">
              <button type="button" className="club-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
              <button type="submit" className="club-btn ps-go" disabled={busy || reading || (mode === "result" && !body)}>
                {busy ? "Pinning…" : "Pin it"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
