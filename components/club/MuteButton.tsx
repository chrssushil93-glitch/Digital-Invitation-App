"use client";
import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { sound } from "./sound";

/** Sound on or off, always in reach (top corner of every scene). */
export default function MuteButton() {
  const on = useSyncExternalStore(sound.subscribe, sound.isOn, () => true);
  return (
    <button
      type="button"
      className="club-mute"
      aria-pressed={on}
      aria-label="Sound"
      title={on ? "Sound is on" : "Sound is off"}
      onClick={() => sound.setOn(!on)}
    >
      {on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
    </button>
  );
}

/** True when the guest's device asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (f) => {
      const m = window.matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
