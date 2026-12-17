"use client";
import { useId, type CSSProperties } from "react";

/**
 * The Midnight Club's drawn pieces: the fair on the horizon, the iron gates, the wax seal. Colours come
 * from the experience's palette through CSS (app/styles/club.css), so a host's palette repaints them.
 */

const f = (n: number) => +n.toFixed(1);

/**
 * Ferris wheel, big top and string lights along the bottom of the night. The wheel holds the left of the
 * horizon and the big tops the right, each drawn to the height of the band, so a wide screen spreads them
 * apart instead of cropping their tops.
 */
export function Fair({ kind = "fair" }: { kind?: "fair" | "skyline" }) {
  if (kind === "skyline") return <Skyline />;
  const cx = 86;
  const cy = 98;
  const r = 70;
  const spokes = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return `M${cx} ${cy}L${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
  }).join("");
  const lamps = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    return <circle key={i} className="cf-lamp" style={{ animationDelay: `${(i % 4) * -0.4}s` }} cx={f(cx + r * Math.cos(a))} cy={f(cy + r * Math.sin(a))} r="2.4" />;
  });
  // Bulbs along the wire from the wheel to the lamp post (the quadratic curve M150 74 Q188 104 226 72).
  const lights = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const x = (1 - t) ** 2 * 150 + 2 * (1 - t) * t * 188 + t * t * 226;
    const y = (1 - t) ** 2 * 74 + 2 * (1 - t) * t * 104 + t * t * 72;
    return <circle key={i} className="cf-lamp" style={{ animationDelay: `${(i % 3) * -0.5}s` }} cx={f(x)} cy={f(y)} r="1.9" />;
  });
  return (
    <div className="cf" aria-hidden="true">
      <svg className="cf-l" viewBox="0 0 232 200" focusable="false">
        <g className="cf-wheel-legs">
          <path d={`M${cx} ${cy}L${cx - 40} 200M${cx} ${cy}L${cx + 40} 200`} />
        </g>
        <g className="cf-wheel">
          <circle cx={cx} cy={cy} r={r} className="cf-rim" />
          <circle cx={cx} cy={cy} r={r * 0.72} className="cf-rim thin" />
          <path d={spokes} className="cf-spokes" />
          {lamps}
        </g>
        <circle cx={cx} cy={cy} r="5" className="cf-hub" />
        <path className="cf-flagpole" d="M226 200V70" />
        <path d="M150 74Q188 104 226 72" className="cf-wire" />
        {lights}
        <circle className="cf-lamp" cx="226" cy="68" r="2.8" />
      </svg>
      <svg className="cf-r" viewBox="236 40 174 160" focusable="false">
        {/* the big top */}
        <path className="cf-tent" d="M252 200V128L300 70l48 58v72Z" />
        <path className="cf-stripe" d="M300 70 276 200M300 70l24 130M300 70v130" />
        <path className="cf-tent" d="M244 132q14 10 28 0t28 0 28 0 28 0v-6l-56-56-56 56Z" />
        <path className="cf-flagpole" d="M300 70V52" />
        <path className="cf-flag" d="M300 52l14 5-14 5Z" />
        <path className="cf-tent far" d="M346 200v-46l30-34 30 34v46Z" />
        <path className="cf-stripe" d="M376 120v80" />
      </svg>
      <span className="cf-floor" />
    </div>
  );
}

/**
 * A city skyline at midnight, for hosts who prefer it to the fair. One block of the city is repeated
 * side by side (its ends match), so a wide screen gets more city instead of a cropped one.
 */
function Skyline() {
  const blocks = [
    [0, 120, 34], [30, 96, 28], [56, 132, 24], [78, 70, 30], [106, 110, 26], [130, 84, 22], [150, 124, 36],
    [184, 58, 26], [208, 100, 30], [236, 80, 22], [256, 116, 32], [286, 66, 28], [312, 104, 26], [336, 90, 30], [364, 122, 36],
  ];
  const city = blocks.map(([x, y, w], i) => (
    <g key={i}>
      <rect className="cf-tent" x={x} y={y} width={w} height={200 - y} />
      {Array.from({ length: Math.floor((200 - y) / 16) }, (_, j) => (
        <rect key={j} className="cf-lamp win" style={{ animationDelay: `${((i + j) % 5) * -0.7}s` }} x={x + 5} y={y + 8 + j * 16} width={4} height={5} />
      ))}
    </g>
  ));
  return (
    <div className="cf cf-city" aria-hidden="true">
      {[-2, -1, 0, 1, 2].map((k) => (
        <svg key={k} className="cf-tile" data-k={Math.abs(k)} viewBox="0 0 400 200" focusable="false" style={{ "--k": k } as CSSProperties}>
          {city}
        </svg>
      ))}
      <span className="cf-floor" />
    </div>
  );
}

/** One leaf of the iron gates; the left leaf carries "20", the right "27". */
export function GateLeaf({ side, year = "2027" }: { side: "l" | "r"; year?: string }) {
  const half = side === "l" ? year.slice(0, Math.ceil(year.length / 2)) : year.slice(Math.ceil(year.length / 2));
  const top = (x: number) => 72 - (x / 120) * 40 - Math.sin((x / 120) * Math.PI) * 6;
  const bars = [12, 26, 40, 54, 68, 82, 96, 110];
  return (
    <svg className={`cgl cgl-${side}`} viewBox="0 0 120 320" aria-hidden="true" focusable="false">
      <g transform={side === "r" ? "translate(120 0) scale(-1 1)" : undefined}>
        <path className="cgl-frame" d={`M4 312V${f(top(4))}Q60 ${f(top(60) - 8)} 116 ${f(top(116))}V312Z`} />
        {bars.map((x) => (
          <g key={x}>
            <path className="cgl-bar" d={`M${x} 312V${f(top(x) - 6)}`} />
            <path className="cgl-tip" d={`M${x - 4} ${f(top(x) - 6)}L${x} ${f(top(x) - 17)}L${x + 4} ${f(top(x) - 6)}Z`} />
          </g>
        ))}
        <path className="cgl-rail" d="M4 150H116M4 286H116M4 298H116" />
        {[18, 46, 74].map((x) => (
          <path key={x} className="cgl-scroll" d={`M${x} 286c0-14 10-22 20-22s14 8 10 14-12 4-10-2M${x + 28} 286c0-14-10-22-20-22`} />
        ))}
        {[22, 62].map((x) => (
          <path key={x} className="cgl-scroll" d={`M${x} 150c0 14 8 22 18 22s14-8 10-14-12-4-10 2M${x + 36} 150c0 14-8 22-18 22`} />
        ))}
        <path className="cgl-medal" d="M120 150a34 34 0 0 0 0 68Z" />
        <path className="cgl-medal-ring" d="M120 156a28 28 0 0 0 0 56" />
      </g>
      <text className="cgl-year" x={side === "l" ? 104 : 16} y="193" textAnchor="middle">{half}</text>
    </svg>
  );
}

/** The wax seal, whole or split along its crack (halves move apart when it breaks). */
export function WaxSeal({ initials }: { initials: string }) {
  const uid = useId().replace(/:/g, "");
  const pts: string[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const rr = 52 + (rnd() - 0.5) * 5 + (i % 5 === 0 ? 2.5 : 0);
    pts.push(`${f(rr * Math.cos(a))} ${f(rr * Math.sin(a))}`);
  }
  const edge = `M${pts.join("L")}Z`;
  const crack = "M3 -56L-4 -32L5 -14L-3 4L6 22L-2 40L3 58";
  const body = (
    <>
      <path d={edge} fill={`url(#${uid}g)`} />
      <circle r="38" fill={`url(#${uid}d)`} />
      <circle r="34" fill="none" className="ws-ring" />
      <circle r="35.5" fill="none" className="ws-ring-hi" />
      <path
        className="ws-star"
        d="M0 -24L4.6 -11 18 -14.6 10.5 -3 22 4.6 8.8 7.4 9.2 21 0 11.6-9.2 21-8.8 7.4-22 4.6-10.5-3-18-14.6-4.6-11Z"
        transform="scale(.62) translate(0 -8)"
      />
      <text className="ws-initials" y="17" textAnchor="middle">{initials}</text>
      <ellipse cx="-18" cy="-24" rx="14" ry="7" className="ws-shine" transform="rotate(-30 -18 -24)" />
    </>
  );
  return (
    <svg className="ws" viewBox="-62 -62 124 124" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${uid}g`} cx=".38" cy=".32" r=".75">
          <stop offset="0" className="ws-g0" />
          <stop offset=".55" className="ws-g1" />
          <stop offset="1" className="ws-g2" />
        </radialGradient>
        <radialGradient id={`${uid}d`} cx=".6" cy=".7" r=".8">
          <stop offset="0" className="ws-g1" />
          <stop offset="1" className="ws-g2" />
        </radialGradient>
        <clipPath id={`${uid}l`}>
          <path d={`M-70 -70H3L-4 -32L5 -14L-3 4L6 22L-2 40L3 58V70H-70Z`} />
        </clipPath>
        <clipPath id={`${uid}r`}>
          <path d={`M70 -70H3L-4 -32L5 -14L-3 4L6 22L-2 40L3 58V70H70Z`} />
        </clipPath>
      </defs>
      <g className="ws-half ws-l" clipPath={`url(#${uid}l)`}>{body}</g>
      <g className="ws-half ws-r" clipPath={`url(#${uid}r)`}>{body}</g>
      <path className="ws-crack" d={crack} />
    </svg>
  );
}

/** The first letters of a name, for the seal: "THE MIDNIGHT CLUB" gives "MC". */
export function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter((w) => w && !/^(the|a|an)$/i.test(w));
  const s = Array.from(words.map((w) => Array.from(w)[0] ?? "").join("")).slice(0, 2).join("").toUpperCase();
  return s || "MC";
}
