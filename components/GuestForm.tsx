"use client";
import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, CircleHelp, Minus, PencilLine, Plus, Send, X, type LucideIcon } from "lucide-react";
import type { GuestStrings } from "@/lib/i18n";

type Resp = "yes" | "maybe" | "no";
type Reply = { name: string; resp: Resp; guests: number; note: string };

const OPTS: [Resp, LucideIcon][] = [["yes", Check], ["maybe", CircleHelp], ["no", X]];
const MAX = 20;
const clampCount = (n: unknown) => Math.max(1, Math.min(MAX, Math.floor(Number(n)) || 1));
const isResp = (v: unknown): v is Resp => v === "yes" || v === "maybe" || v === "no";

/**
 * The reply card that comes with the invitation. A guest answers in a few taps; the reply is saved on
 * the server, one per name per invitation, so sending again under the same name changes it. This phone
 * also remembers what it sent, so opening the link again shows the reply (and a way to change it)
 * instead of an empty form. Every word is in the invitation's language.
 */
export default function GuestForm({ slug, names, strings: g, by = "" }: {
  slug: string; names: string; strings: GuestStrings;
  /** The date replies are due, written out in the invitation's language. */
  by?: string;
}) {
  const key = `nm-reply:${slug}`;
  const [name, setName] = useState("");
  const [resp, setResp] = useState<Resp>("yes");
  const [count, setCount] = useState(1);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Reply | null>(null);
  const [editing, setEditing] = useState(false);
  // When the last reply went out (0: not in this visit). It replays the thank-you's little seal.
  const [doneAt, setDoneAt] = useState(0);
  const [err, setErr] = useState<"" | "name" | "fail">("");
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  // Count one view per page load. The server skips the host's own views.
  useEffect(() => {
    fetch("/api/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
    }).catch(() => {});
  }, [slug]);

  // A reply this phone sent before.
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? "null");
      if (v && typeof v.name === "string" && v.name.trim() && isResp(v.resp)) {
        const r: Reply = { name: v.name.trim().slice(0, 80), resp: v.resp, guests: clampCount(v.guests), note: typeof v.note === "string" ? v.note.slice(0, 300) : "" };
        setSent(r);
        fill(r);
      }
    } catch { /* storage unavailable or a broken entry: the empty form it is */ }
  }, [key]);

  // After sending, the thank-you takes the form's place: bring it into view and announce it.
  useEffect(() => {
    if (doneAt) doneRef.current?.focus();
  }, [doneAt]);

  function fill(r: Reply) {
    setName(r.name);
    setResp(r.resp);
    setCount(r.guests);
    setNote(r.note);
  }

  function change() {
    setEditing(true);
    setErr("");
    // Keyboard and screen-reader users land on their current answer; no phone keyboard pops up.
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>('input[name="resp"]:checked')?.focus());
  }

  function cancel() {
    if (sent) fill(sent);
    setEditing(false);
    setErr("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const n = name.trim();
    if (!n) {
      setErr("name");
      nameRef.current?.focus();
      return;
    }
    const r: Reply = { name: n, resp, guests: count, note: note.trim() };
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name: r.name, resp: r.resp, guests: r.guests, note: r.note }),
      });
      if (!res.ok) throw new Error(`reply not saved (${res.status})`);
      try { localStorage.setItem(key, JSON.stringify(r)); } catch { /* saved all the same; only this phone forgets it */ }
      setSent(r);
      setEditing(false);
      setDoneAt(Date.now());
    } catch {
      setErr("fail");
    } finally {
      setBusy(false);
    }
  }

  const label = (v: Resp) => (v === "yes" ? g.yes : v === "maybe" ? g.maybe : g.no);

  if (sent && !editing) {
    return (
      <section className="rsvp" aria-labelledby="rsvp-h">
        <div key={doneAt} className={doneAt ? "rsvpdone just" : "rsvpdone"} ref={doneRef} tabIndex={-1}>
          <svg className="seal" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
            <circle cx="32" cy="32" r="29" />
            <path d="M20.5 33.5l8 8 15.5-17" />
          </svg>
          <h2 id="rsvp-h">{g.thanks.replace("{n}", sent.name)}</h2>
          <ul className="rsvpsum">
            <li><span>{g.reply}</span><b>{label(sent.resp)}</b></li>
            {sent.resp !== "no" && <li><span>{g.guests}</span><b>{sent.guests}</b></li>}
          </ul>
          {sent.note && <blockquote className="rsvpnote">{sent.note}</blockquote>}
          <button type="button" className="btn ghost" onClick={change}>
            <PencilLine aria-hidden="true" />{g.update}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rsvp" aria-labelledby="rsvp-h">
      <form ref={formRef} onSubmit={submit} noValidate>
        <header className="rsvphead">
          <h2 id="rsvp-h">{g.h}</h2>
          {names && <p>{g.replyTo.replace("{names}", names)}</p>}
          {by && <p className="rsvpby">{g.replyBy.replace("{d}", by)}</p>}
        </header>

        <div className="field">
          <label htmlFor="g_name">{g.name}</label>
          <input
            id="g_name" ref={nameRef} type="text" autoComplete="name" enterKeyHint="next" maxLength={80} value={name}
            aria-invalid={err === "name" || undefined} aria-describedby={err === "name" ? "g_name_err" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (err === "name") setErr("");
            }}
          />
          {err === "name" && <p className="fielderr" id="g_name_err"><CircleAlert aria-hidden="true" />{g.need}</p>}
        </div>

        <fieldset className="field replyset">
          <legend>{g.reply}</legend>
          <div className="replyopts">
            {OPTS.map(([v, Icon]) => (
              <span key={v} className="replyopt">
                <input type="radio" name="resp" id={`r-${v}`} value={v} checked={resp === v} onChange={() => setResp(v)} />
                <label htmlFor={`r-${v}`}><Icon aria-hidden="true" /><span>{label(v)}</span></label>
              </span>
            ))}
          </div>
        </fieldset>

        {resp !== "no" && (
          <div className="field">
            <label htmlFor="g_count">{g.guests}</label>
            <div className="gcount">
              <div className="stepper">
                <button type="button" aria-label={g.less} onClick={() => setCount((c) => Math.max(1, c - 1))} disabled={count <= 1}>
                  <Minus aria-hidden="true" />
                </button>
                <input
                  id="g_count" type="number" inputMode="numeric" min={1} max={MAX} value={count} aria-describedby="g_count_hint"
                  onChange={(e) => setCount(clampCount(e.target.value))}
                />
                <button type="button" aria-label={g.more} onClick={() => setCount((c) => Math.min(MAX, c + 1))} disabled={count >= MAX}>
                  <Plus aria-hidden="true" />
                </button>
              </div>
              <span className="hint" id="g_count_hint">{g.incl}</span>
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="g_note">{g.note}</label>
          <textarea id="g_note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {err === "fail" && <p className="rsvperr" role="alert"><CircleAlert aria-hidden="true" />{g.fail}</p>}
        <button className="btn block big" type="submit" aria-busy={busy || undefined}>
          <Send aria-hidden="true" />{busy ? g.sending : sent ? g.update : g.send}
        </button>
        {sent && <button type="button" className="linkbtn rsvpcancel" onClick={cancel}>{g.cancel}</button>}
      </form>
    </section>
  );
}
