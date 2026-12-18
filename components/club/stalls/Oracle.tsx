"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { FORTUNE_CATS, FORTUNE_LABEL, type Fortune, type FortuneCat } from "@/lib/club";
import { drawFortune, fortuneCats, resultLine, type Rng } from "@/lib/clubgames";
import StallShell, { type StallProps } from "../StallShell";
import { gameRng } from "../play";
import { sound } from "../sound";

/** Each category's card carries its own constellation: stars (0–100 box) and the lines joining them. */
const SKY: Record<FortuneCat, { p: [number, number][]; l: [number, number][] }> = {
  love: { p: [[50, 82], [26, 58], [19, 37], [31, 21], [50, 33], [69, 21], [81, 37], [74, 58]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]] },
  money: { p: [[31, 26], [69, 26], [86, 44], [50, 86], [14, 44], [50, 44]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 2], [0, 5], [5, 1], [5, 3]] },
  career: { p: [[14, 82], [36, 60], [54, 67], [84, 26], [68, 26], [84, 43]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]] },
  travel: { p: [[14, 52], [86, 18], [60, 82], [46, 60]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 1]] },
  adventure: { p: [[8, 80], [36, 34], [50, 54], [67, 22], [92, 80], [60, 34]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]] },
  friendship: { p: [[30, 18], [30, 50], [30, 84], [70, 18], [70, 50], [70, 84]], l: [[0, 1], [1, 2], [3, 4], [4, 5], [1, 4]] },
  happiness: { p: [[18, 46], [33, 68], [50, 75], [67, 68], [82, 46], [35, 26], [65, 26]], l: [[0, 1], [1, 2], [2, 3], [3, 4]] },
};

function Constellation({ cat }: { cat: FortuneCat }) {
  const s = SKY[cat];
  return (
    <svg className="or-sky" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {s.l.map(([a, b], i) => (
        <line key={i} x1={s.p[a][0]} y1={s.p[a][1]} x2={s.p[b][0]} y2={s.p[b][1]} />
      ))}
      {s.p.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 3.4 : 2.4} />
      ))}
    </svg>
  );
}

/** The back of every card: a crescent moon among stars inside a double gold frame. */
function CardBack() {
  return (
    <svg className="or-backart" viewBox="0 0 60 88" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <rect className="or-frame" x="4" y="4" width="52" height="80" rx="4" />
      <rect className="or-frame thin" x="7.5" y="7.5" width="45" height="73" rx="2.5" />
      <path className="or-moon" d="M34 30a12 12 0 1 0 0 24 10 10 0 1 1 0-24z" />
      <path className="or-star" d="M18 20l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1zM44 62l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8zM20 66l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6zM43 18l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" />
    </svg>
  );
}

/** The Oracle's glass booth: a veiled automaton, eyes lit, hands over a crystal ball. */
function Booth() {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="or-booth" viewBox="0 0 240 260" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bcd3ff" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#bcd3ff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#bcd3ff" stopOpacity="0.16" />
        </linearGradient>
        {/* colours from the palette go through style: SVG attributes do not read var() */}
        <radialGradient id={`${id}b`} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" style={{ stopColor: "var(--c-bulb)" }} />
          <stop offset="0.45" style={{ stopColor: "color-mix(in srgb, var(--stall) 70%, var(--c-bulb))" }} />
          <stop offset="1" style={{ stopColor: "var(--stall)", stopOpacity: 0.85 }} />
        </radialGradient>
      </defs>
      <path className="or-glow" d="M120 120m-80 0a80 80 0 1 0 160 0a80 80 0 1 0-160 0" />
      <path className="or-case-back" d="M42 202V74a78 46 0 0 1 156 0v128z" />
      <g className="or-figure">
        <path className="or-robe" d="M80 202c4-22 18-34 40-34s36 12 40 34z" />
        <path className="or-hood" d="M120 86c-21 0-28 21-26 41 2 17-5 33-14 45 12 6 26 8 40 8s28-2 40-8c-9-12-16-28-14-45 2-20-5-41-26-41z" />
        <ellipse className="or-face" cx="120" cy="124" rx="13" ry="16" />
        <circle className="or-eye" cx="114.5" cy="122" r="2.2" />
        <circle className="or-eye" cx="125.5" cy="122" r="2.2" />
        <path className="or-veil" d="M106 112c8-5 20-5 28 0" />
        <circle className="or-ball" cx="120" cy="176" r="18" fill={`url(#${id}b)`} />
        <path className="or-shine" d="M110 168a11 11 0 0 1 8-6" />
        <ellipse className="or-hand" cx="99" cy="179" rx="7" ry="4.5" transform="rotate(-24 99 179)" />
        <ellipse className="or-hand" cx="141" cy="179" rx="7" ry="4.5" transform="rotate(24 141 179)" />
        <path className="or-stand" d="M108 193h24l5 9h-34z" />
      </g>
      <path className="or-glass" d="M42 202V74a78 46 0 0 1 156 0v128z" fill={`url(#${id}g)`} />
      <path className="or-mullion" d="M94 202V40M146 202V40" />
      <path className="or-trim" d="M42 202V74a78 46 0 0 1 156 0v128" />
      {Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * (1 - i / 8);
        return <circle key={i} className="or-bulb" style={{ animationDelay: `${(i % 3) * -0.45}s` }} cx={120 + 78 * Math.cos(a)} cy={74 - 46 * Math.sin(a)} r="3.4" />;
      })}
      <rect className="or-cabinet" x="30" y="202" width="180" height="50" rx="4" />
      <path className="or-cabinet-trim" d="M38 212h164M38 242h164" />
      <path className="or-sparkle" d="M64 100l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4zM176 92l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1zM170 150l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
    </svg>
  );
}

type Stage = "idle" | "shuffling" | "revealing" | "result";

/** The reveal sets the card where it starts before the page paints (useLayoutEffect), so it never flashes in place first. */
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * THE ORACLE OF 2027. Tapping the deck makes the cards riffle in the automaton's fan; one card flies up,
 * turns over and reads the guest's 2027 (a category, each as likely as the next, and one of its
 * fortunes). SHUFFLE AGAIN draws a different card. With reduced motion the card is simply there.
 */
export default function Oracle({ exp, slug, reduced, clock, saved, onResult, nav }: StallProps<Fortune>) {
  const [card, setCard] = useState<Fortune | null>(saved ?? null);
  const [next, setNext] = useState<Fortune | null>(null);
  const [stage, setStage] = useState<Stage>(saved ? "result" : "idle");
  // Each card drawn is a new element, so the one going back to the deck and the one coming out never share styles.
  const [drawn, setDrawn] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const rng = useRef<Rng | null>(null);
  const report = useRef(onResult);
  report.current = onResult;
  const cats = fortuneCats(exp);
  const fan = cats.length ? cats : FORTUNE_CATS;
  const busy = stage === "shuffling" || stage === "revealing";

  const draw = () => {
    if (busy) return;
    sound.unlock();
    rng.current ??= gameRng(1);
    const f = drawFortune(exp, rng.current, card ?? undefined);
    if (reduced) {
      setCard(f);
      setDrawn((n) => n + 1);
      setStage("result");
      sound.sfx("chime");
      report.current(f);
      return;
    }
    setNext(f);
    setStage("shuffling");
  };

  // The riffle: the card on the table (if any) goes back, the fan shuffles, the drawn card lifts out.
  useEffect(() => {
    if (stage !== "shuffling" || !root.current || !next) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => {
          setCard(next);
          setDrawn((n) => n + 1);
          setStage("revealing");
        },
      });
      if (root.current?.querySelector(".or-card")) {
        tl.to(".or-card", { y: 160, scale: 0.3, opacity: 0, duration: 0.4, ease: "power2.in" });
      }
      tl.add(() => sound.sfx("shuffle"))
        .to(".or-fan-card", { y: -18, rotate: "+=6", duration: 0.16, stagger: 0.05, yoyo: true, repeat: 1, ease: "power1.inOut" })
        .to(".or-fan-card", { y: -10, rotate: "-=4", duration: 0.12, stagger: { each: 0.04, from: "end" }, yoyo: true, repeat: 1, ease: "power1.inOut" })
        .to(`.or-fan-card[data-cat="${next.cat}"]`, { y: -46, opacity: 0, duration: 0.3, ease: "power2.out" });
    }, root);
    return () => ctx.revert();
  }, [stage, next]);

  // The drawn card flies from the fan to the booth and turns over.
  useBeforePaint(() => {
    if (stage !== "revealing" || !root.current) return;
    const el = root.current.querySelector<HTMLElement>(".or-card");
    const from = root.current.querySelector<HTMLElement>(`.or-fan-card[data-cat="${card?.cat}"]`) ?? root.current.querySelector<HTMLElement>(".or-fan");
    if (!el || !from || !card) return;
    const a = el.getBoundingClientRect();
    const b = from.getBoundingClientRect();
    const ctx = gsap.context(() => {
      sound.sfx("whoosh");
      gsap.timeline({
        onComplete: () => {
          setStage("result");
          sound.sfx("chime");
          report.current(card);
        },
      })
        .fromTo(el, { x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2), scale: b.width / a.width, opacity: 1 }, { x: 0, y: 0, scale: 1, duration: 0.7, ease: "power3.out" })
        .fromTo(".or-card-in", { rotateY: 180 }, { rotateY: 0, duration: 0.65, ease: "power2.inOut" }, "-=0.25");
    }, root);
    return () => ctx.revert();
  }, [stage, card]);

  return (
    <StallShell
      exp={exp}
      id="oracle"
      slug={slug}
      clock={clock}
      reduced={reduced}
      finished={stage === "result"}
      share={card ? resultLine("oracle", { oracle: card }, exp) : ""}
      again="Shuffle again"
      onAgain={draw}
      nav={nav}
    >
      <div className="or" ref={root} data-stage={stage}>
        <div className="or-stage">
          <Booth />
          {card && (
            <div key={drawn} className="or-card" data-cat={card.cat} role="group" aria-label="Your card">
              <div className="or-card-in">
                <div className="or-face or-front">
                  <Constellation cat={card.cat} />
                  <p className="or-cat">{FORTUNE_LABEL[card.cat]}</p>
                  <p className="or-text">{card.text}</p>
                </div>
                <div className="or-face or-back" aria-hidden="true">
                  <CardBack />
                </div>
              </div>
            </div>
          )}
        </div>
        {stage !== "result" && (
          <button type="button" className="or-deck" onClick={draw} disabled={busy}>
            <span className="or-fan" aria-hidden="true">
              {fan.map((c, i) => (
                <span key={c} className="or-fan-card" data-cat={c} style={{ "--i": i - (fan.length - 1) / 2 } as CSSProperties}>
                  <CardBack />
                </span>
              ))}
            </span>
            <span className="or-deck-label">{busy ? "The Oracle is reading…" : "Draw a card"}</span>
          </button>
        )}
        <p className="st-sr" role="status">{stage === "result" && card ? `${FORTUNE_LABEL[card.cat]}: ${card.text}` : ""}</p>
      </div>
    </StallShell>
  );
}
