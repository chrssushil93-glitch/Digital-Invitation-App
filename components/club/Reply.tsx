"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Exp, Guest } from "@/lib/club";
import { formatDate } from "@/lib/details";
import {
  REPLY_MSG, REPLY_NAME_MAX, cleanEmail, cleanPhone, cleanReplyName, passPath, type ReplyResult,
} from "@/lib/clubreply";
import { PassActions, PassTicket, type PassProps } from "./PassTicket";
import { sound } from "./sound";
import { newSecret, type ClubState, type Reply as Saved } from "./store";

type Fields = { name: string; phone: string; email: string; guests: number };
type Field = "name" | "phone" | "email";
type Errs = Partial<Record<Field, string>>;

const ERR: Record<Field, string> = {
  name: "Type your full name.",
  phone: "Type your mobile number: 10 digits, or with the country code.",
  email: "Check the email address, or leave it empty.",
};

/** The moon, in a top hat it tips to a guest who cannot come. */
function Moon() {
  return (
    <svg className="cm" viewBox="0 0 160 160" aria-hidden="true">
      <g className="cm-stars">
        <path d="M22 40l2.6 6.4L31 49l-6.4 2.6L22 58l-2.6-6.4L13 49l6.4-2.6z" />
        <path d="M136 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <path d="M140 104l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" />
        <path d="M18 112l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" />
      </g>
      <circle className="cm-glow" cx="80" cy="100" r="56" />
      <circle className="cm-face" cx="80" cy="100" r="46" />
      <circle className="cm-crater" cx="104" cy="84" r="7" />
      <circle className="cm-crater" cx="98" cy="124" r="5" />
      <circle className="cm-crater" cx="58" cy="78" r="4" />
      <circle className="cm-cheek" cx="58" cy="108" r="6" />
      <circle className="cm-cheek" cx="102" cy="108" r="6" />
      <path className="cm-line" d="M58 98q6-6 12 0M90 98q6-6 12 0M68 112q12 11 24 0" />
      <g className="cm-hat">
        <rect className="cm-crown" x="60" y="22" width="40" height="32" rx="3" />
        <rect className="cm-band" x="60" y="45" width="40" height="7" />
        <rect className="cm-crown" x="47" y="52" width="66" height="7" rx="3.5" />
      </g>
    </svg>
  );
}

/**
 * The reply stub under the letter. "YES, I’M COMING!" asks the full name, mobile, email (optional) and
 * how many are coming, then gives the guest their entry pass; "CAN’T MAKE IT" sends at once and the moon
 * tips its hat. The answer can be changed. Replying is not needed to play: "Reply later" goes to the
 * stalls (onFair), and so does "To the stalls" under either answer. In the host's preview nothing is
 * sent: a sample pass shows.
 */
export default function Reply({
  exp, guest, slug, state, set, preview, onFair,
}: {
  exp: Exp; guest: Guest; slug: string; state: ClubState;
  set: (patch: Partial<ClubState> | ((s: ClubState) => Partial<ClubState>)) => void; preview: boolean;
  onFair?: () => void;
}) {
  const r = exp.rsvp;
  const max = Math.max(1, r.maxGuests);
  const saved = state.reply;
  // null: show the saved answer (or the question when there is none); "ask"/"form": the guest is answering.
  const [mode, setMode] = useState<"ask" | "form" | null>(null);
  const [f, setF] = useState<Fields>(() => ({
    name: saved?.name || state.name, phone: saved?.phone || "", email: saved?.email || "", guests: Math.min(max, saved?.guests || 1),
  }));
  const [errs, setErrs] = useState<Errs>({});
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [origin, setOrigin] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  const acted = useRef(false);

  const view = mode ?? (saved ? saved.resp : "ask");

  useEffect(() => setOrigin(window.location.origin), []);
  // After the guest acts, take them (and a screen reader) to the heading of what they see now.
  useEffect(() => {
    if (acted.current) head.current?.focus({ preventScroll: false });
  }, [view]);

  const go = (m: "ask" | "form" | null) => {
    acted.current = true;
    setMsg("");
    setErrs({});
    setMode(m);
  };

  const finish = (resp: "yes" | "no", name: string, pass?: string) => {
    const next: Saved =
      resp === "yes"
        ? { resp, pass, name, phone: f.phone.trim(), email: f.email.trim(), guests: f.guests }
        : { ...saved, resp, name };
    set({ reply: next });
    setFresh(true);
    setMode(null);
    sound.sfx(resp === "yes" ? "win" : "chime");
  };

  const send = async (resp: "yes" | "no") => {
    if (sending) return;
    acted.current = true;
    setMsg("");
    let name: string;
    let phone = "";
    let email = "";
    if (resp === "yes") {
      name = cleanReplyName(f.name);
      phone = cleanPhone(f.phone);
      const em = cleanEmail(f.email);
      const e: Errs = {};
      if (!name) e.name = ERR.name;
      if (!phone) e.phone = ERR.phone;
      if (em === null) e.email = ERR.email;
      else email = em;
      setErrs(e);
      const first = (["name", "phone", "email"] as const).find((k) => e[k]);
      if (first) {
        document.getElementById(`rp-${first}`)?.focus();
        return;
      }
    } else {
      name = cleanReplyName(saved?.name || state.name || f.name);
      if (!name) {
        // Only when the gate was skipped: ask for the name with the form.
        go("form");
        return;
      }
    }

    sound.unlock();
    if (preview) {
      finish(resp, name, resp === "yes" ? "PREVIEW" : undefined);
      return;
    }
    setSending(true);
    try {
      let secret = state.secret;
      if (!secret) {
        secret = newSecret();
        set({ secret });
      }
      const res = await fetch("/api/club/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, secret, name, resp, phone, email, guests: resp === "yes" ? f.guests : 1 }),
      });
      const data = (await res.json().catch(() => null)) as ReplyResult | null;
      if (data && data.ok) finish(resp, name, data.pass);
      else setMsg(REPLY_MSG[!data || res.status >= 500 ? "server" : data.error]);
    } catch {
      setMsg(REPLY_MSG.server);
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send("yes");
  };

  const field = (k: Field) => ({
    id: `rp-${k}`,
    "aria-invalid": errs[k] ? true : undefined,
    "aria-describedby": errs[k] ? `rp-${k}-err` : undefined,
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setF({ ...f, [k]: e.target.value });
      if (errs[k]) setErrs({ ...errs, [k]: undefined });
    },
  });
  const errLine = (k: Field) => errs[k] && <p id={`rp-${k}-err`} className="rp-err">{errs[k]}</p>;
  const changeBtn = (
    <button type="button" className="club-btn ghost rp-change" onClick={() => go("ask")}>Change my answer</button>
  );
  const fairBtn = onFair && (
    <button type="button" className="club-btn rp-fair" onClick={onFair}>To the stalls</button>
  );

  let body;
  if (view === "yes" && saved?.pass) {
    const url = preview ? `${origin}/i/${slug}` : `${origin}${passPath(slug, saved.pass)}`;
    const p: PassProps = { pass: saved.pass, name: saved.name || f.name, guests: saved.guests || 1, guest, exp, url, preview };
    body = (
      <>
        <h3 id="rp-h" className="rp-h" ref={head} tabIndex={-1}>Your entry pass</h3>
        <p className="rp-sub">{preview ? "This is how a guest’s pass looks." : "Keep it handy: it’s saved on this phone, and its link opens it anywhere."}</p>
        <div className={`rp-pass${fresh ? " fresh" : ""}`}>{origin && <PassTicket {...p} />}</div>
        {origin && (
          <PassActions p={p} openHref={preview ? undefined : passPath(slug, saved.pass)}>
            {changeBtn}
          </PassActions>
        )}
        {fairBtn}
      </>
    );
  } else if (view === "no") {
    body = (
      <div className={`rp-no${fresh ? " fresh" : ""}`}>
        <Moon />
        <h3 id="rp-h" className="rp-h" ref={head} tabIndex={-1}>{r.noTitle}</h3>
        <p className="rp-sub">{r.noLine}</p>
        {fairBtn}
        {changeBtn}
      </div>
    );
  } else if (view === "form") {
    body = (
      <form className="rp-form" onSubmit={onSubmit} noValidate>
        <h3 id="rp-h" className="rp-h" ref={head} tabIndex={-1}>Who’s coming?</h3>
        <div className="rp-field">
          <label htmlFor="rp-name" className="rp-label">Full name</label>
          <input {...field("name")} className="rp-input" type="text" autoComplete="name" maxLength={REPLY_NAME_MAX} />
          {errLine("name")}
        </div>
        <div className="rp-field">
          <label htmlFor="rp-phone" className="rp-label">Mobile number</label>
          <input {...field("phone")} className="rp-input" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="98765 43210" />
          {errLine("phone")}
        </div>
        <div className="rp-field">
          <label htmlFor="rp-email" className="rp-label">Email <span className="rp-opt">(optional)</span></label>
          <input {...field("email")} className="rp-input" type="email" inputMode="email" autoComplete="email" maxLength={254} />
          {errLine("email")}
        </div>
        <div className="rp-field">
          <label htmlFor="rp-guests" className="rp-label">How many of you are coming?</label>
          <div className="rp-step">
            <button type="button" aria-label="One fewer" disabled={f.guests <= 1} onClick={() => setF({ ...f, guests: f.guests - 1 })}>−</button>
            <input
              id="rp-guests"
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              value={f.guests}
              aria-describedby="rp-guests-hint"
              onChange={(e) => {
                const n = Math.round(Number(e.target.value));
                setF({ ...f, guests: Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1 });
              }}
            />
            <button type="button" aria-label="One more" disabled={f.guests >= max} onClick={() => setF({ ...f, guests: f.guests + 1 })}>+</button>
          </div>
          <p id="rp-guests-hint" className="rp-hint">{max > 1 ? `Count yourself too (up to ${max}).` : "Just you on this pass."}</p>
        </div>
        {msg && <p className="rp-msg" role="alert">{msg}</p>}
        <button type="submit" className="club-btn rp-send" disabled={sending}>{sending ? "Sending…" : "Get my entry pass"}</button>
        <button type="button" className="club-btn ghost rp-back" onClick={() => go("ask")} disabled={sending}>Back</button>
      </form>
    );
  } else {
    body = (
      <div className="rp-ask">
        <h3 id="rp-h" className="rp-h" ref={head} tabIndex={-1}>{r.ask}</h3>
        {guest.rsvpBy && <p className="rp-sub">Please reply by {formatDate(guest.rsvpBy, "en")}.</p>}
        <div className="rp-choices">
          <button type="button" className="club-btn rp-yes" onClick={() => go("form")} disabled={sending}>{r.yes}</button>
          <button type="button" className="club-btn ghost rp-nope" onClick={() => void send("no")} disabled={sending}>
            {sending ? "Sending…" : r.no}
          </button>
        </div>
        {msg && <p className="rp-msg" role="alert">{msg}</p>}
        {saved && (
          <button type="button" className="rp-keep" onClick={() => go(null)} disabled={sending}>Keep my answer</button>
        )}
        {!saved && onFair && (
          <button type="button" className="rp-later" onClick={onFair} disabled={sending}>{r.later}</button>
        )}
      </div>
    );
  }

  return (
    <section className="rp" id="cl-reply" aria-labelledby="rp-h" data-view={view}>
      {body}
    </section>
  );
}
