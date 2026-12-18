"use client";
import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

/**
 * Props for an aiming button: one step per press, more steps while it is held down (after a short
 * pause), one step per key press. A long press on a phone does not open the browser's menu.
 */
export function useRepeat(act: () => void) {
  const fn = useRef(act);
  fn.current = act;
  const timers = useRef({ wait: 0, every: 0 });
  const stop = () => {
    clearTimeout(timers.current.wait);
    clearInterval(timers.current.every);
  };
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      stop();
      fn.current();
      timers.current.wait = window.setTimeout(() => {
        timers.current.every = window.setInterval(() => fn.current(), 70);
      }, 320);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    // A click from a pointer was already handled on pointerdown; a click from the keyboard has detail 0.
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) fn.current();
    },
    onContextMenu: (e: MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  };
}
