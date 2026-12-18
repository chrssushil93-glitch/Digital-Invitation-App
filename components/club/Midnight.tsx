"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ChevronLeft, Clock3, Download, MessageCircle, RotateCcw, Share2 } from "lucide-react";
import type { Exp, Guest, StallId } from "@/lib/club";
import { stallsOn } from "@/lib/clubgames";
import { WISH_LEN, cleanWish } from "@/lib/clubwords";
import {
  WISH_COLOR, WISH_ERROR, haulText, souvenirBlob, souvenirFile, souvenirFrom, whatsappUrl,
  type Frame, type SouvenirData, type SouvenirFonts,
} from "@/lib/souvenir";
import { startFireworks } from "./fx";
import { SHARED_MSG, inviteUrl, saveFile, saveResults, shareText } from "./play";
import { sound } from "./sound";
import type { ClubState } from "./store";

/** Seconds on the countdown. */
const COUNT = 10;

/** The fireworks' colours besides the palette's: the wall's pink, the rings' teal, the oracle's violet. */
const SPARKS = [WISH_COLOR, "#46c2b6", "#8a6fc4"];

/** The page's own fonts for the picture (next/font's families, then the Devanagari faces behind them). */
function fontsOf(el: Element | null): SouvenirFonts {
  const cs = el ? getComputedStyle(el) : null;
  const v = (name: string, fallback: string) => cs?.getPropertyValue(name).trim() || fallback;
  return {
    marquee: v("--f-marquee", "Georgia, serif"),
    fell: v("--f-fell", "Georgia, serif"),
    sans: v("--f-sans", "system-ui, sans-serif"),
  };
}

/**
 * The clock tower's face close up, from 11:59:50: the second hand ticks round to twelve and a bulb on
 * the rim lights for each second gone. At twelve all three hands meet at the top.
 */
function Dial({ left }: { left: number }) {
  const at = 60 - left;
  const hands = { hour: 359.5 + at / 120, minute: 354 + at / 10, second: at * 6 };
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r = major ? 71 : 76;
    return (
      <line
        key={i}
        className={major ? "mn-tick major" : "mn-tick"}
        x1={100 + r * Math.sin(a)} y1={100 - r * Math.cos(a)}
        x2={100 + 81 * Math.sin(a)} y2={100 - 81 * Math.cos(a)}
      />
    );
  });
  const bulbs = Array.from({ length: COUNT }, (_, k) => {
    const a = ((60 - COUNT + k) / 60) * Math.PI * 2;
    return <circle key={k} className={k <= COUNT - left ? "mn-bulb lit" : "mn-bulb"} cx={100 + 91 * Math.sin(a)} cy={100 - 91 * Math.cos(a)} r="3.3" />;
  });
  const numerals: [string, number, number][] = [["XII", 100, 41], ["III", 159, 100], ["VI", 100, 159], ["IX", 41, 100]];
  return (
    <svg className="mn-dial" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <circle className="mn-rim" cx="100" cy="100" r="97" />
      <circle className="mn-face" cx="100" cy="100" r="85" />
      {ticks}
      {bulbs}
      {numerals.map(([t, x, y]) => (
        <text key={t} className="mn-numeral" x={x} y={y}>{t}</text>
      ))}
      <line className="mn-hand hour" x1="100" y1="100" x2="100" y2="60" style={{ "--a": `${hands.hour}deg` } as CSSProperties} />
      <line className="mn-hand minute" x1="100" y1="100" x2="100" y2="35" style={{ "--a": `${hands.minute}deg` } as CSSProperties} />
      <g className="mn-hand second" style={{ "--a": `${hands.second}deg` } as CSSProperties}>
        <line x1="100" y1="117" x2="100" y2="24" />
        <circle cx="100" cy="100" r="5" />
      </g>
      <circle className="mn-pin" cx="100" cy="100" r="2.2" />
    </svg>
  );
}

/** What a frame of the strip says: the fortune, the prizes, the mood ticket, the wish. */
function FrameBody({ f }: { f: Frame }) {
  switch (f.kind) {
    case "oracle":
      return (
        <>
          <p className="mn-cat">{f.cat}</p>
          <p className="mn-fortune">{f.text}</p>
        </>
      );
    case "balloons":
    case "rings":
      return f.items.length ? (
        <ul className="mn-items">
          {f.items.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      ) : (
        <p className="mn-none">{f.none}</p>
      );
    case "mood":
      return (
        <dl className="mn-rows">
          {f.rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      );
    case "wish":
      return <p className="mn-wish">“{f.text}”</p>;
  }
}

/**
 * Midnight. Finishing the last stall (or the clock tower's "Skip to midnight" at any time) counts down
 * from ten on the tower's face, with a tick each second and the bell at twelve; then fireworks, "2027 IS
 * YOUR YEAR, SUSHIL!", and the guest's haul as a photo-booth strip printing out of a brass slot: the
 * fortune, the prizes, the rings, the mood ticket and their wish. Stalls not played yet wait on the strip
 * with a Play button, and a wish can be written on the spot. SHARE MY RESULTS shares the strip as a
 * picture where the phone can share files (otherwise the words and the link), SHARE ON WHATSAPP opens a
 * chat with the words, the picture can be saved, and PLAY AGAIN starts the night over (the name, reply and
 * wish stay). Once midnight has struck, or with less motion asked for, the haul shows straight away.
 */
export default function Midnight({
  exp, guest, slug, state, set, preview, reduced, onPlay, onBack, onAgain,
}: {
  exp: Exp; guest: Guest; slug: string; state: ClubState;
  set: (patch: Partial<ClubState>) => void;
  preview: boolean; reduced: boolean;
  /** A stall not played yet, opened from its frame. */
  onPlay: (id: StallId) => void;
  onBack: () => void;
  /** PLAY AGAIN: clears the night (ClubGuest resets the results and goes back to the midway). */
  onAgain: () => void;
}) {
  const [phase, setPhase] = useState<"count" | "finale">(() => (state.struck || reduced ? "finale" : "count"));
  // Midnight strikes on this visit (the strip prints itself); a guest coming back finds it printed.
  const [fresh] = useState(() => !state.struck);
  const [left, setLeft] = useState(COUNT);
  const [sky, setSky] = useState(false);
  const [note, setNote] = useState("");
  const [wish, setWish] = useState("");
  const [wishErr, setWishErr] = useState("");
  const root = useRef<HTMLElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const fw = useRef<HTMLCanvasElement>(null);
  const wishInput = useRef<HTMLInputElement>(null);
  const wishFrame = useRef<HTMLLIElement>(null);
  const focusWish = useRef(false);
  const startedAt = useRef<number | null>(null);
  const shown = useRef(-1);
  const struck = useRef(!!state.struck);
  const working = useRef(false);
  const pic = useRef<{ key: string; blob: Promise<Blob | null>; done?: Blob | null } | null>(null);
  const uid = useId();

  const data: SouvenirData = useMemo(() => souvenirFrom(exp, guest, state.results, state.name), [exp, guest, state.results, state.name]);
  const key = useMemo(() => JSON.stringify(data), [data]);
  const url = inviteUrl(slug);
  const words = haulText(data, url);

  /** Twelve: the bell, and fireworks unless the host turned them off or the guest asked for less motion. */
  const strike = () => {
    setPhase("finale");
    if (exp.look.fx.fireworks && !reduced) setSky(true);
  };

  // The countdown: worked out from when it started, so a slow or hidden tab cannot stretch it.
  useEffect(() => {
    if (phase !== "count") return;
    skip.current?.focus({ preventScroll: true });
    // Kept across a re-run of this effect, so each second ticks once.
    startedAt.current ??= performance.now();
    const from = startedAt.current;
    const step = () => {
      const n = COUNT - Math.floor((performance.now() - from) / 1000);
      if (n === shown.current) return;
      shown.current = n;
      if (n <= 0) {
        strike();
        return;
      }
      setLeft(n);
      sound.sfx("tick");
    };
    step();
    const id = window.setInterval(step, 100);
    return () => clearInterval(id);
    // strike reads settings that cannot change during the ten seconds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // The haul: the headline takes the focus; the first time, the bell and the phone remembers midnight.
  useEffect(() => {
    if (phase !== "finale") return;
    head.current?.focus({ preventScroll: true });
    if (!struck.current) {
      struck.current = true;
      sound.sfx("bell");
      set({ struck: true });
    }
    // once, as the haul appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (!sky || !fw.current) return;
    const c = exp.look.colors;
    return startFireworks(fw.current, {
      colors: [c.gold, c.bulb, c.ivory, ...SPARKS],
      onBurst: (kind) => sound.sfx(kind === "willow" ? "crackle" : "firework"),
    });
  }, [sky, exp.look.colors]);

  /** The picture for the strip as it is now, made once and kept until the strip changes. */
  const picture = () => {
    if (pic.current?.key !== key) {
      const entry: { key: string; blob: Promise<Blob | null>; done?: Blob | null } = {
        key,
        blob: souvenirBlob(data, fontsOf(root.current)).catch(() => null),
      };
      void entry.blob.then((b) => {
        entry.done = b;
      });
      pic.current = entry;
    }
    return pic.current;
  };

  // Made ahead once the haul has settled, so SHARE can hand it over while the tap still counts.
  useEffect(() => {
    if (phase !== "finale") return;
    const t = window.setTimeout(() => void picture(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, key]);

  useEffect(() => {
    if (focusWish.current && state.results.wish) {
      focusWish.current = false;
      wishFrame.current?.focus({ preventScroll: true });
    }
  }, [state.results.wish]);

  const onShare = async () => {
    if (working.current) return;
    working.current = true;
    setNote("");
    try {
      // The picture, where the phone's share sheet takes files (most phones do; most desktops do not).
      if (typeof navigator.share === "function" && typeof navigator.canShare === "function") {
        const p = picture();
        const blob = p.done !== undefined ? p.done : await p.blob;
        const file = blob ? new File([blob], souvenirFile(state.name, data.year), { type: "image/png" }) : null;
        if (file && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], text: words });
            return;
          } catch (e) {
            if ((e as Error)?.name === "AbortError") return;
            // otherwise the words, below
          }
        }
      }
      const r = await shareText(haulText(data), url);
      setNote(SHARED_MSG[r]);
    } finally {
      working.current = false;
    }
  };

  const onSave = async () => {
    if (working.current) return;
    working.current = true;
    setNote("");
    try {
      const blob = await picture().blob;
      if (blob) saveFile(blob, souvenirFile(state.name, data.year));
      else setNote("This browser cannot make the picture. Take a screenshot instead.");
    } finally {
      working.current = false;
    }
  };

  const addWish = (e: FormEvent) => {
    e.preventDefault();
    const c = cleanWish(wish);
    if (!c.ok) {
      setWishErr(WISH_ERROR[c.reason]);
      wishInput.current?.focus();
      return;
    }
    setWishErr("");
    const results = { ...state.results, wish: c.text };
    focusWish.current = true;
    set({ results });
    if (!preview) saveResults(slug, state.secret, state.name, results);
  };

  const bar = (time: string) => (
    <div className="st-bar mn-bar">
      <button type="button" className="st-back mn-back" onClick={onBack}>
        <ChevronLeft aria-hidden="true" />
        The midway
      </button>
      <p className="st-clock" key={time} aria-label={`The clock reads ${time}`}>
        <Clock3 aria-hidden="true" />
        <span>{time}</span>
      </p>
    </div>
  );

  if (phase === "count") {
    return (
      <section className="mn mn-counting" ref={root} aria-labelledby="mn-ch">
        {bar("11:59 PM")}
        <h2 id="mn-ch" className="mn-ch">The clock tower is about to strike twelve</h2>
        <div className="mn-count" role="timer" aria-label={`${left} ${left === 1 ? "second" : "seconds"} to midnight`}>
          <Dial left={left} />
          <p className="mn-num" key={left} aria-hidden="true">{left}</p>
        </div>
        <button ref={skip} type="button" className="club-btn ghost mn-skip" onClick={strike}>
          Skip the countdown
        </button>
      </section>
    );
  }

  const got = new Map(data.frames.map((f) => [f.kind, f] as const));
  const wished = got.get("wish");
  const errId = `${uid}-err`;

  return (
    <section className="mn mn-finale" ref={root} aria-labelledby="mn-h" data-strike={fresh ? "" : undefined}>
      {sky && <canvas ref={fw} className="mn-fireworks" aria-hidden="true" />}
      {bar("12:00 AM")}
      <div className="mn-grid">
        <header className="mn-head">
          <h2 id="mn-h" ref={head} tabIndex={-1} className="mn-title">{data.headline}</h2>
          <p className="mn-line">{data.line}</p>
        </header>

        <div className="mn-haul">
          <div className="mn-slot" aria-hidden="true" />
          <div className="mn-printer">
            <div className="mn-strip">
              <h3 className="mn-haul-h">{data.haul}</h3>
              <ol className="mn-frames">
                {stallsOn(exp).map((id) => {
                  const f = got.get(id);
                  const s = exp.games[id];
                  return f ? (
                    <li key={id} className="mn-frame" data-kind={id} style={{ "--stall": f.color } as CSSProperties}>
                      <h4 className="mn-ft">
                        <span>{f.title}</span>
                        {f.kind === "mood" && <span className="mn-no">{f.no}</span>}
                      </h4>
                      <FrameBody f={f} />
                    </li>
                  ) : (
                    <li key={id} className="mn-frame" data-kind={id} data-todo="true" style={{ "--stall": s.color } as CSSProperties}>
                      <h4 className="mn-ft"><span>{s.title}</span></h4>
                      <div className="mn-todo">
                        <p>Not played yet</p>
                        <button type="button" className="mn-play" aria-label={`Play ${s.title}`} onClick={() => onPlay(id)}>
                          Play
                        </button>
                      </div>
                    </li>
                  );
                })}
                {wished ? (
                  <li ref={wishFrame} tabIndex={-1} className="mn-frame" data-kind="wish" style={{ "--stall": wished.color } as CSSProperties}>
                    <h4 className="mn-ft"><span>{wished.title}</span></h4>
                    <FrameBody f={wished} />
                  </li>
                ) : (
                  <li className="mn-frame" data-kind="wish" data-todo="true" style={{ "--stall": WISH_COLOR } as CSSProperties}>
                    <h4 className="mn-ft"><span>{`My wish for ${data.year}`}</span></h4>
                    <form className="mn-wishform" onSubmit={addWish} noValidate>
                      <label htmlFor={`${uid}-wish`}>Add a wish to your souvenir</label>
                      <div className="mn-wishrow">
                        <input
                          ref={wishInput}
                          id={`${uid}-wish`}
                          type="text"
                          value={wish}
                          onChange={(e) => {
                            setWish(e.target.value);
                            if (wishErr) setWishErr("");
                          }}
                          maxLength={WISH_LEN}
                          enterKeyHint="done"
                          autoComplete="off"
                          placeholder="More chai, fewer meetings…"
                          aria-invalid={wishErr ? true : undefined}
                          aria-describedby={wishErr ? errId : undefined}
                        />
                        <button type="submit">Add</button>
                      </div>
                      <p id={errId} className="mn-err" role="alert">{wishErr}</p>
                    </form>
                  </li>
                )}
              </ol>
              {(data.title || data.date) && (
                <div className="mn-foot">
                  {data.title && <p className="mn-foot-t">{data.title}</p>}
                  {data.date && <p className="mn-foot-d">{data.date}</p>}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mn-act">
          <div className="mn-actions">
            <button type="button" className="club-btn mn-share" onClick={() => void onShare()}>
              <Share2 aria-hidden="true" />
              {exp.finale.share}
            </button>
            <a className="club-btn mn-wa" href={whatsappUrl(words)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              {exp.finale.whatsapp}
            </a>
            <button type="button" className="club-btn ghost mn-download" onClick={() => void onSave()}>
              <Download aria-hidden="true" />
              Save picture
            </button>
            <button type="button" className="club-btn ghost mn-again" onClick={onAgain}>
              <RotateCcw aria-hidden="true" />
              {exp.finale.again}
            </button>
          </div>
          <p className="mn-note" role="status">{note}</p>
        </div>
      </div>
    </section>
  );
}
