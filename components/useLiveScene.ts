import { useEffect, type RefObject } from "react";
import { tiltOffset } from "@/lib/tilt";

/**
 * The living scene of an opened card (components/CurtainReveal.tsx; invite.css "the living scene"): the
 * layers of the artwork (DocCard's [data-z]) follow the guest's eye, from the mouse over the card or the
 * tilt of the phone, and a tap on the card bursts petals from that spot, flares the candles near it and
 * swings whatever is hung to swing (OrnEl.swing). Everything reads the card's own markup, so a template
 * takes part simply by having layers, lights, petals or something that swings.
 */

/** Petals from taps on the card at once, at most. */
const MAX_PETALS = 60;
/** How close to a candle a tap makes it flare, as a share of the card's width. */
const FLARE_REACH = 0.045;
/** How quickly the scene follows the eye: the share of the way it closes each frame. */
const EASE = 0.12;
/** How quickly the resting pose of the phone follows the guest's grip: the share per reading. */
const REST_DRIFT = 0.0025;
/** Taps on these are the guest using a control, not touching the scene. */
const CONTROLS = "a,button,input,select,textarea,label,audio,video,[role=button],[contenteditable]";

type Leave = { requestPermission: () => Promise<string> };
/** null: not asked yet (or the phone needs no leave); then asking, granted or refused. */
let motion: "asking" | "granted" | "denied" | null = null;
/** Whether this phone wants the guest's leave before a page may read its tilt (iPhones). */
const needsLeave = () =>
  typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as unknown as Partial<Leave>).requestPermission === "function";

/**
 * Asks for the phone's tilt where the phone wants the guest's leave first, once per visit. Call it straight
 * from the guest's tap (a click), never after anything awaited: the phone only asks during their gesture.
 */
export function askMotion(): void {
  if (motion || !needsLeave()) return;
  motion = "asking";
  (DeviceOrientationEvent as unknown as Leave)
    .requestPermission()
    .then((state) => {
      motion = state === "granted" ? "granted" : "denied";
      if (motion === "granted") window.dispatchEvent(new Event("nm-motion"));
    })
    // not allowed to ask just then (no gesture): ask again on the next tap
    .catch(() => (motion = null));
}

const pct = (v: number) => `${Math.round(v * 10000) / 100}%`;
const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

/** Starts an element's one-off animation (a class) again from the beginning. */
function restart(el: HTMLElement, cls: string) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Petals flung out of a tap at (fx, fy), shares of the card, in the card's own petal colours. */
function burst(card: HTMLElement, fx: number, fy: number) {
  const layer = card.querySelector<HTMLElement>(".dfx.front[data-pc]");
  if (!layer) return;
  const n = Math.min(8 + Math.floor(Math.random() * 5), MAX_PETALS - layer.querySelectorAll(".fxbp").length);
  const cs = (layer.dataset.pc ?? "").split(" ").filter(Boolean);
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i");
    p.className = "fxbp";
    // mostly upwards, fanning out to the sides, a few tumbling down
    const a = ((-90 + (Math.random() - 0.5) * 230) * Math.PI) / 180;
    const d = 6 + Math.random() * 14;
    p.style.cssText =
      `left:${pct(fx)};top:${pct(fy)};--dx:${(Math.cos(a) * d).toFixed(2)}cqw;--dy:${(Math.sin(a) * d).toFixed(2)}cqw;` +
      `--r:${Math.round((200 + Math.random() * 360) * (i % 2 ? 1 : -1))}deg;--z:${(1.5 + Math.random() * 1.2).toFixed(2)}cqw;` +
      `--t:${(2.3 + Math.random() * 0.9).toFixed(2)}s;--pc:${cs[i % cs.length] ?? "#b3122a"}`;
    p.appendChild(document.createElement("b"));
    layer.appendChild(p);
    // should its animation never run (hidden, or motion turned off meanwhile), it still goes
    window.setTimeout(() => p.remove(), 4500);
  }
}

export function useLiveScene(wrap: RefObject<HTMLElement>, on: boolean): void {
  useEffect(() => {
    const el = wrap.current;
    if (!on || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cardOf = () => el.querySelector<HTMLElement>(".crcard .gcard");
    el.setAttribute("data-live", "");

    // ---- following the eye: the scene eases towards where it is, one frame at a time
    const cur = { x: 0, y: 0 };
    const goal = { x: 0, y: 0 };
    let raf = 0;
    const tick = () => {
      raf = 0;
      // off screen: the next movement picks it up again
      if (el.hasAttribute("data-idle")) return;
      cur.x += (goal.x - cur.x) * EASE;
      cur.y += (goal.y - cur.y) * EASE;
      const done = Math.abs(goal.x - cur.x) < 0.002 && Math.abs(goal.y - cur.y) < 0.002;
      if (done) Object.assign(cur, goal);
      el.style.setProperty("--px", cur.x.toFixed(4));
      el.style.setProperty("--py", cur.y.toFixed(4));
      if (!done) raf = requestAnimationFrame(tick);
    };
    const aim = (x: number, y: number) => {
      goal.x = clamp1(x);
      goal.y = clamp1(y);
      if (!raf) raf = requestAnimationFrame(tick);
    };

    // the mouse (or a pen) over the card; fingers are for tapping
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = (cardOf() ?? el).getBoundingClientRect();
      aim(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onLeave = (e: PointerEvent) => e.pointerType !== "touch" && aim(0, 0);
    const toRest = () => aim(0, 0);

    // the phone's tilt, against the pose it is held in, which slowly follows the guest's grip
    let rest: { beta: number; gamma: number } | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null || (needsLeave() && motion !== "granted")) return;
      // a new grip (or the phone turned over the top): start again from here
      if (!rest || Math.abs(e.beta - rest.beta) > 50 || Math.abs(e.gamma - rest.gamma) > 50) rest = { beta: e.beta, gamma: e.gamma };
      rest.beta += (e.beta - rest.beta) * REST_DRIFT;
      rest.gamma += (e.gamma - rest.gamma) * REST_DRIFT;
      const angle = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
      aim(...tiltOffset(e.beta, e.gamma, angle, rest));
    };
    const onTurn = () => {
      rest = null;
      aim(0, 0);
    };
    // granted only now (iPhone): listen afresh
    const onGranted = () => {
      window.removeEventListener("deviceorientation", onTilt);
      window.addEventListener("deviceorientation", onTilt);
    };

    // ---- touching the scene
    const onDown = (e: PointerEvent) => {
      const card = cardOf();
      if (!card || e.button > 0 || (e.target as Element | null)?.closest?.(CONTROLS)) return;
      const r = card.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const fy = (e.clientY - r.top) / r.height;
      if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
      burst(card, fx, fy);
      card.querySelectorAll<HTMLElement>(".fxfl").forEach((f) => {
        const b = f.getBoundingClientRect();
        if (Math.hypot(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY) < r.width * FLARE_REACH) restart(f, "flare");
      });
      const box = card.dataset.swingBox?.split(" ").map(Number);
      if (box?.length === 4 && fx * 100 >= box[0] && fx * 100 <= box[0] + box[2] && fy * 100 >= box[1] && fy * 100 <= box[1] + box[3]) {
        card.querySelectorAll<HTMLElement>("[data-swing]").forEach((s) => restart(s, "swing"));
        card.querySelectorAll<HTMLElement>("[data-swing] .fxgl").forEach((g) => {
          g.style.setProperty("--bd", `${Math.round(Math.random() * 450)}ms`);
          restart(g, "sparkle");
        });
      }
    };
    // a tap is the guest's leave to ask for the tilt (the curtain's own tap asks first)
    const onClick = () => askMotion();
    const onEnd = (e: AnimationEvent) => {
      const t = e.target as HTMLElement;
      if (e.animationName === "fxburst") t.remove();
      else if (e.animationName === "fxflare") t.classList.remove("flare");
      else if (e.animationName === "swing") t.classList.remove("swing");
      else if (e.animationName === "fxglburst") t.classList.remove("sparkle");
    };

    const stage = el.querySelector<HTMLElement>(".crcard") ?? el;
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("animationend", onEnd);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("click", onClick);
    window.addEventListener("blur", toRest);
    window.addEventListener("deviceorientation", onTilt);
    window.addEventListener("orientationchange", onTurn);
    window.addEventListener("nm-motion", onGranted);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("animationend", onEnd);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("click", onClick);
      window.removeEventListener("blur", toRest);
      window.removeEventListener("deviceorientation", onTilt);
      window.removeEventListener("orientationchange", onTurn);
      window.removeEventListener("nm-motion", onGranted);
      el.removeAttribute("data-live");
      el.style.removeProperty("--px");
      el.style.removeProperty("--py");
      el.querySelectorAll(".fxbp").forEach((p) => p.remove());
      el.querySelectorAll(".flare,.swing,.sparkle").forEach((x) => x.classList.remove("flare", "swing", "sparkle"));
    };
  }, [wrap, on]);
}
