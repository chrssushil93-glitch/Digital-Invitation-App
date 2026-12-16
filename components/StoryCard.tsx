"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Pause, Play } from "lucide-react";
import type { Lang } from "@/lib/designs";
import { formatDate, formatDayMonth, formatTime, mapsSearch, type Details } from "@/lib/details";
import { G } from "@/lib/i18n";
import { foilCss, picUrl, type DocFx, type Story, type Theme } from "@/lib/doc";
import { stackFor } from "@/lib/docfonts";
import { FxDust, FxGlints, jit } from "@/components/CardFx";
import type { InviteData } from "@/components/InviteCard";

type SceneId = "cover" | "date" | "details" | "rsvp" | "farewell";

/** React 18 knows no inert attribute: given as an empty string it reaches the page as written. */
const INERT = { inert: "" } as unknown as { inert: boolean };

/** How long each scene stays before the next, in seconds (the cover allows for the lettering's entrance). */
const DUR: Record<SceneId, number> = { cover: 9, date: 7.5, details: 10, rsvp: 10, farewell: 9 };

/**
 * A card told as a short story (Doc.story), like the stories people watch on their phones: the cover (the
 * template's own card, passed as children, which the host designs in the editor), then the date, the
 * details, the reply and a goodbye, each on its own picture, written from what the host filled in. A scene
 * with nothing to say is left out.
 *
 * It plays on its own once the card is opened (the "nm-open" the envelope or curtain sends), with a bar
 * per scene at the top; a tap on the right goes on and on the left goes back, a swipe does the same, the
 * arrow keys too, and holding a finger down (or the pause button) holds the scene. Nothing moves on its own
 * for a visitor who prefers reduced motion. Without JavaScript the scenes stand one under the other.
 */
export default function StoryCard({
  story, theme, fx, inv, details, lang, qr, replyable = false, children,
}: {
  story: Story;
  theme: Theme;
  fx?: DocFx;
  inv: InviteData;
  details: Details;
  lang: Lang;
  /** The invitation's link as a QR code image (lib/qr.ts). */
  qr?: string;
  /** Whether "Reply now" leads to the reply form on this page (the guest's page; not the host's preview). */
  replyable?: boolean;
  children: ReactNode;
}) {
  const g = G[lang];
  const st = g.st;

  // ---- what the scenes say
  const date = inv.date_text?.trim() || formatDate(details.date, lang);
  const time = inv.time_text?.trim() || formatTime(details.time, lang);
  const msg = inv.msg?.trim() ?? "";
  const venue = inv.venue?.trim() ?? "";
  const address = details.address;
  const maps = details.map || (venue || address ? mapsSearch([venue, address.replace(/\n/g, ", ")].filter(Boolean).join(", ")) : "");
  const names = [inv.n1, inv.n2].map((x) => x?.trim()).filter(Boolean).join(" & ");
  const phone = details.contact_phone;
  const by = formatDayMonth(details.rsvp_by, lang);
  const scenes: SceneId[] = [
    "cover",
    ...(date || time || msg ? (["date"] as const) : []),
    ...(venue || address || details.dress || details.bring ? (["details"] as const) : []),
    "rsvp",
    "farewell",
  ];
  const n = scenes.length;

  // ---- playing
  const [i, setI] = useState(0);
  const [started, setStarted] = useState(false);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const [run, setRun] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; t: number; timer: number; skip: boolean } | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(reduce);
    const onOpen = () => {
      setI(0);
      setRun((r) => r + 1);
      setStarted(true);
    };
    window.addEventListener("nm-open", onOpen);
    return () => window.removeEventListener("nm-open", onOpen);
  }, []);

  const go = useCallback((k: number) => {
    setI(((k % n) + n) % n);
    setRun((r) => r + 1);
  }, [n]);
  const next = useCallback(() => go(i + 1), [go, i]);
  const prev = useCallback(() => go(Math.max(0, i - 1)), [go, i]);
  // the last scene stays once it has played; a tap starts the story again
  const onBarEnd = () => {
    if (i < n - 1) go(i + 1);
  };

  const interactive = (t: EventTarget | null) => t instanceof Element && !!t.closest("a,button,[data-stop]");
  const onPointerDown = (e: React.PointerEvent) => {
    if (interactive(e.target)) return;
    const timer = window.setTimeout(() => setHeld(true), 240);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), timer, skip: false };
  };
  // a finger that moves is swiping, not holding: the hold is let go of straight away
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10) return;
    window.clearTimeout(p.timer);
    setHeld(false);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p) return;
    window.clearTimeout(p.timer);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      p.skip = true;
      setHeld(false);
      if (dx < 0) next();
      else prev();
    } else if (held) {
      setHeld(false);
      p.skip = true;
    }
  };
  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    setHeld(false);
  };
  const onClick = (e: React.MouseEvent) => {
    const p = press.current;
    press.current = null;
    if (interactive(e.target) || p?.skip) return;
    const r = rootRef.current?.getBoundingClientRect();
    if (!r) return;
    if (e.clientX - r.left < r.width * 0.3) prev();
    else next();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== rootRef.current) return;
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
    else if (e.key === " " || e.key === "k") { e.preventDefault(); setPaused((v) => !v); }
  };

  const reply = () => {
    const form = document.querySelector<HTMLElement>(".rsvp");
    if (!form) return;
    form.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    window.setTimeout(() => document.getElementById("g_name")?.focus({ preventScroll: true }), still ? 0 : 650);
  };

  const playing = started && !still;
  const style = {
    "--sf": stackFor(theme.script, lang),
    "--bf": stackFor(theme.body, lang),
    "--df": stackFor(theme.display, lang),
    "--ink": theme.ink,
    "--soft": theme.soft,
    "--accent": theme.accent,
    "--foil": foilCss(theme),
  } as CSSProperties;

  // ---- the scenes
  const pic = (src: string) => (
    <div className="stpic" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picUrl(src)} alt="" draggable={false} decoding="async" loading="lazy" />
    </div>
  );
  const card = (k: number, side: "l" | "r", label: string, thumb: string, body: ReactNode) => (
    <div className={`scard ${side}`} style={{ "--k": k } as CSSProperties}>
      <span className="spill">{label}</span>
      <div className="stx">{body}</div>
      <span className="sthumb" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picUrl(thumb)} alt="" draggable={false} decoding="async" loading="lazy" />
      </span>
    </div>
  );
  const msgSize = msg.length <= 90 ? "m1" : msg.length <= 180 ? "m2" : "m3";

  const scene = (id: SceneId): ReactNode => {
    switch (id) {
      case "cover":
        return children;
      case "date":
        return (
          <>
            {pic(story.scenes.room)}
            <div className="stcol stdate">
              {msg && <p className={`stmsg sa ${msgSize}`}>{msg}</p>}
              {(date || time) &&
                card(1, "r", st.date, story.thumbs.date, (
                  <>
                    {date && <p className="sbig">{date}</p>}
                    {time && <p className="ssmall">{time}</p>}
                  </>
                ))}
            </div>
          </>
        );
      case "details": {
        const items: { label: string; thumb: string; body: ReactNode }[] = [];
        if (venue || address)
          items.push({
            label: st.place,
            thumb: story.thumbs.place,
            body: (
              <>
                {venue && <p className="sbig">{venue}</p>}
                {address && <p className="ssmall clamp">{address}</p>}
                {maps && (
                  <a className="smap" href={maps} target="_blank" rel="noopener noreferrer">
                    {g.maps}<ExternalLink aria-hidden="true" />
                  </a>
                )}
              </>
            ),
          });
        if (details.dress) items.push({ label: st.dress, thumb: story.thumbs.dress, body: <p className="ssmall clamp">{details.dress}</p> });
        if (details.bring) items.push({ label: st.bring, thumb: story.thumbs.bring, body: <p className="ssmall clamp">{details.bring}</p> });
        return (
          <>
            {pic(story.scenes.room)}
            <div className={`stcol stdetails n${items.length}`}>
              {items.map((it, k) => <div key={it.label} className="srow">{card(k, k % 2 ? "r" : "l", it.label, it.thumb, it.body)}</div>)}
            </div>
          </>
        );
      }
      case "rsvp":
        return (
          <>
            {pic(story.scenes.room)}
            <div className="stcol strsvp">
              {by && <p className="sbefore sa" style={{ "--k": 0 } as CSSProperties}>{st.before.replace("{d}", by)}</p>}
              <p className={`sscript sa${lang === "en" ? "" : " deva"}`} style={{ "--k": 1 } as CSSProperties}>{st.rsvp}</p>
              {phone && (
                <a className="sphone sa" style={{ "--k": 2 } as CSSProperties} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                  {phone}
                </a>
              )}
              {details.contact_name && <p className="scontact sa" style={{ "--k": 2 } as CSSProperties}>{details.contact_name}</p>}
              <div className="sqr" style={{ "--k": 3 } as CSSProperties}>
                <span className="spill">{st.scan}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {qr ? <img className="sqrimg" src={qr} alt="" draggable={false} /> : <span className="sqrimg" />}
              </div>
              {replyable ? (
                <button type="button" className="sreply sa" style={{ "--k": 4 } as CSSProperties} onClick={reply}>{st.replyNow}</button>
              ) : (
                <span className="sreply sa" style={{ "--k": 4 } as CSSProperties} aria-hidden="true">{st.replyNow}</span>
              )}
            </div>
          </>
        );
      case "farewell":
        return (
          <>
            {pic(story.scenes.farewell)}
            {fx?.glints && <FxGlints glints={fx.glints} />}
            <div className="stsoon">
              <SparkleRing />
              <p className={`sscript sa${lang === "en" ? "" : " deva"}`}>{st.soon}</p>
              {names && <p className="sfrom sa" style={{ "--k": 3 } as CSSProperties}>{names}</p>}
            </div>
            {fx?.dust && <FxDust n={fx.dust.n} cs={fx.dust.cs} />}
          </>
        );
    }
  };

  const label = (k: number) => st.scene.replace("{i}", String(k + 1)).replace("{n}", String(n));
  return (
    <div
      ref={rootRef}
      className="story"
      style={style}
      data-play={playing || undefined}
      data-paused={paused || held || undefined}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={st.story}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerCancel}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <div className="stbars" aria-hidden="true">
        {scenes.map((id, k) => (
          <span key={id} className={`stbar${k < i ? " done" : k === i ? " on" : ""}`}>
            <i key={k === i ? `${i}-${run}` : k} style={{ "--dur": `${DUR[id]}s` } as CSSProperties} onAnimationEnd={k === i ? onBarEnd : undefined} />
          </span>
        ))}
      </div>
      {scenes.map((id, k) => (
        <div
          key={id}
          className={`stscene st-${id}`}
          data-on={k === i || undefined}
          role="group"
          aria-roledescription="slide"
          aria-label={label(k)}
          aria-hidden={k !== i || undefined}
          {...(k !== i ? INERT : {})}
        >
          {scene(id)}
        </div>
      ))}
      {playing && (
        <button type="button" className="stctl" data-stop onClick={() => setPaused((v) => !v)} aria-label={paused ? st.play : st.pause} aria-pressed={paused}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
      )}
      <button type="button" className="stnav prev" onClick={prev} aria-label={st.prev} disabled={i === 0}><ChevronLeft aria-hidden="true" /></button>
      <button type="button" className="stnav next" onClick={next} aria-label={st.next}><ChevronRight aria-hidden="true" /></button>
      <span className="sr-only" aria-live="polite">{started ? label(i) : ""}</span>
      <noscript>
        <style>{`.story{aspect-ratio:auto;display:grid;gap:12px;overflow:visible;background:none}.stscene{position:relative;inset:auto;opacity:1;visibility:visible;aspect-ratio:9/16;overflow:hidden;border-radius:5.5%/3.094%}.stbars,.stnav,.stctl{display:none}`}</style>
      </noscript>
    </div>
  );
}

/** A ring of gold glitter drawn round the goodbye, as if traced by a sparkler (invite.css draws it on). */
function SparkleRing() {
  const dots = Array.from({ length: 90 }, (_, k) => {
    const t = k / 90;
    const a = -Math.PI * 0.62 + t * Math.PI * 1.82;
    const r = 1 + (jit(k, 21) - 0.5) * 0.16;
    const spread = 0.35 + 0.65 * Math.sin(t * Math.PI);
    return {
      x: 50 + Math.cos(a) * 44 * r + (jit(k, 22) - 0.5) * 6 * spread,
      y: 41 + Math.sin(a) * 34 * r + (jit(k, 23) - 0.5) * 6 * spread,
      s: 0.25 + jit(k, 24) * 0.7 * (0.4 + spread),
      d: Math.round(t * 1600),
    };
  });
  return (
    <svg className="sring" viewBox="0 0 100 82" aria-hidden="true">
      <defs>
        <linearGradient id="sringg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2d2" />
          <stop offset=".5" stopColor="#e9bd72" />
          <stop offset="1" stopColor="#fbe3b0" />
        </linearGradient>
      </defs>
      <path className="sringline" pathLength={100} d="M33.6 8.6A44 34 0 1 1 13.3 61.4" fill="none" stroke="url(#sringg)" strokeWidth=".55" strokeLinecap="round" strokeDasharray=".1 1.6" />
      {dots.map((p, k) => (
        <circle key={k} className="sdot" cx={p.x.toFixed(2)} cy={p.y.toFixed(2)} r={p.s.toFixed(2)} fill="url(#sringg)" style={{ "--d": `${p.d}ms` } as CSSProperties} />
      ))}
      <path className="sstar" d="M9 45l.9 2.6 2.6.9-2.6.9L9 52l-.9-2.6-2.6-.9 2.6-.9z" fill="#fff4d6" />
      <path className="sstar b" d="M92 36l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" fill="#fff4d6" />
    </svg>
  );
}
