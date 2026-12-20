"use client";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, RotateCcw } from "lucide-react";
import type { Exp, General } from "@/lib/club";
import type { Scene } from "../store";
import type { Jump } from "./edit";

/** The phone the preview is laid out for beside the editor (scaled down to fit when there is less room). */
const W = 390;
const H = 844;

/** What the scene picker offers: every scene, and midnight both before and after it strikes. */
const PICKS: { v: string; label: string; jump: Jump }[] = [
  { v: "gate", label: "The gate", jump: { scene: "gate" } },
  { v: "envelope", label: "The envelope", jump: { scene: "envelope" } },
  { v: "letter", label: "The letter and reply", jump: { scene: "letter" } },
  { v: "midway", label: "The midway", jump: { scene: "midway" } },
  { v: "oracle", label: "Stall: the Oracle", jump: { scene: "oracle" } },
  { v: "balloons", label: "Stall: balloons", jump: { scene: "balloons" } },
  { v: "rings", label: "Stall: ring toss", jump: { scene: "rings" } },
  { v: "mood", label: "Stall: mood machine", jump: { scene: "mood" } },
  { v: "wall", label: "The wall", jump: { scene: "wall" } },
  { v: "midnight", label: "Midnight: the countdown", jump: { scene: "midnight", struck: false } },
  { v: "haul", label: "Midnight: the haul", jump: { scene: "midnight", struck: true } },
];
const pickOf = (j: Jump | null, scene: Scene) =>
  scene === "midnight" ? (j?.scene === "midnight" && j.struck ? "haul" : "midnight") : scene;

/**
 * The live preview: the preview page (app/preview/[id]) in a phone-sized frame. Every change the host
 * makes is sent to it at once (it is the same experience a guest gets, so it is exact), and so is every
 * jump to a scene. It tells the dashboard where the host has gone inside it.
 */
export default function PhonePreview({ id, exp, general, jump, onPick, onScene }: {
  id: string; exp: Exp; general: General;
  /** The latest jump; its number changes with each one. */
  jump: (Jump & { n: number }) | null;
  onPick: (j: Jump) => void;
  onScene: (scene: Scene) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [scene, setScene] = useState<Scene>("gate");
  // The frame's size and scale: a whole phone scaled to fit beside the editor, or filling the screen.
  const [dims, setDims] = useState({ w: W, h: H, s: 0.75 });
  const latest = useRef({ exp, general, jump });
  latest.current = { exp, general, jump };
  // The number of the last jump the frame has had, so a jump reaches it once (starting over marks the
  // latest as had, so the frame stays at the gate).
  const sent = useRef(0);

  const post = (m: object) => frame.current?.contentWindow?.postMessage(m, location.origin);

  // Messages from the frame: it is ready (on every load, so a reload picks up the unsaved changes), or
  // the host went somewhere inside it.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || !frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data as { type?: unknown; scene?: unknown } | null;
      if (m?.type === "club:ready") {
        setReady(true);
        const { exp: x, general: g, jump: j } = latest.current;
        post({ type: "club:update", exp: x, general: g });
        if (j && j.n !== sent.current) {
          sent.current = j.n;
          post({ type: "club:jump", ...j });
        }
      } else if (m?.type === "club:scene" && typeof m.scene === "string") {
        setScene(m.scene as Scene);
        onScene(m.scene as Scene);
      }
    };
    window.addEventListener("message", onMessage);
    // The frame may have loaded (and said it was ready) before this page was listening: ask again.
    post({ type: "club:hello" });
    return () => window.removeEventListener("message", onMessage);
  }, [onScene]);

  useEffect(() => {
    if (ready) post({ type: "club:update", exp, general });
  }, [ready, exp, general]);

  useEffect(() => {
    if (ready && jump && jump.n !== sent.current) {
      sent.current = jump.n;
      post({ type: "club:jump", ...jump });
    }
    // A jump is sent once, when its number changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, jump?.n]);

  // Beside the editor, a whole phone is drawn, never larger than itself and scaled down to fit. On a phone
  // or tablet the preview has the screen to itself, so the frame fills it at full size, as wide as a
  // phone at most: what a guest would see on their own phone.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      if (window.matchMedia("(max-width: 999px)").matches) setDims({ w: Math.min(Math.floor(r.width), W), h: Math.floor(r.height), s: 1 });
      // Room for the phone's rim on every side.
      else setDims({ w: W, h: H, s: Math.max(0.3, Math.min(1, (r.width - 16) / W, (r.height - 16) / H)) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="cs-pv">
      <div className="cs-pvbar">
        <label htmlFor="cs-scene" className="cs-pvlabel">Showing</label>
        <select
          id="cs-scene" value={pickOf(jump, scene)}
          onChange={(e) => {
            const p = PICKS.find((x) => x.v === e.target.value);
            if (p) onPick(p.jump);
          }}
        >
          {PICKS.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
        </select>
        <button
          type="button" className="btn quiet small icon" aria-label="Start over from the gate" title="Start over from the gate"
          onClick={() => {
            setReady(false);
            sent.current = latest.current.jump?.n ?? 0;
            frame.current?.contentWindow?.location.reload();
          }}
        >
          <RotateCcw aria-hidden="true" />
        </button>
        <a className="btn quiet small icon" href={`/preview/${id}`} target="_blank" rel="noopener" aria-label="Open in a new tab" title="Open in a new tab">
          <ExternalLink aria-hidden="true" />
        </a>
      </div>
      <div className="cs-pvroom" ref={box}>
        <div className="cs-phone" style={{ width: dims.w * dims.s, height: dims.h * dims.s }}>
          <iframe
            ref={frame} className="cs-frame" src={`/preview/${id}`} title="Live preview" width={dims.w} height={dims.h}
            onLoad={() => post({ type: "club:hello" })}
            style={dims.s === 1 ? undefined : { transform: `scale(${dims.s})` }}
          />
        </div>
      </div>
      <p className="cs-pvnote">Your changes show here as you make them. Guests see them once they are saved{"\u00a0"}and the invitation is live.</p>
    </div>
  );
}
