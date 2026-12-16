import type { CSSProperties } from "react";
import { AH, AW, type Spark } from "@/lib/doc";

/** Repeatable numbers between 0 and 1 for the i-th light or speck, so every render places them alike. */
export const jit = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const sec = (n: number) => `${Math.round(n * 100) / 100}s`;
const cqw = (u: number) => `${Math.round((u / AW) * 100000) / 1000}cqw`;
const pct = (u: number, of: number) => `${Math.round((u / of) * 100000) / 1000}%`;

/** Specks of gold dust drifting down through the light, slowly, each on its own path (invite.css .fxds). */
export function FxDust({ n, cs }: { n: number; cs: string[] }) {
  return (
    <div className="dfx front" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="fxds"
          style={{
            left: `${Math.round((3 + ((i + jit(i, 11) * 0.9) / n) * 94) * 10) / 10}%`,
            "--t": sec(11 + jit(i, 12) * 9),
            "--dl": sec(-jit(i, 13) * 18),
            "--sx": cqw((jit(i, 14) - 0.5) * 90),
            "--z": cqw(5 + jit(i, 15) * 7),
            "--pc": cs[i % cs.length],
          } as CSSProperties} />
      ))}
    </div>
  );
}

/** Lights catching the eye now and then, where the picture draws them (invite.css .fxgl). */
export function FxGlints({ glints }: { glints: Spark[] }) {
  return (
    <div className="dfx" aria-hidden="true">
      {glints.map(([x, y, s], i) => (
        <i key={i} className="fxgl"
          style={{ left: pct(x, AW), top: pct(y, AH), "--z": cqw(s), "--t": sec(2.6 + jit(i, 3) * 2.8), "--dl": sec(jit(i, 4) * 4) } as CSSProperties} />
      ))}
    </div>
  );
}
