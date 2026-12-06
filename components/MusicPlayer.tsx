"use client";
import { useEffect, useRef, useState } from "react";
import { VolumeX } from "lucide-react";

/**
 * The invitation's music. It starts when the door opens (the tap counts as permission) and the button
 * on the card's corner turns it off or on: a crossed-out speaker while it is quiet, moving bars while it
 * plays. It pauses while the guest is in another app and picks up again when they come back.
 */
export default function MusicPlayer({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const a = new Audio(src);
    a.loop = true;
    a.volume = 0.6;
    ref.current = a;
    // The button follows the audio itself, so a play the browser refuses never shows as playing.
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    const start = () => { a.play().catch(() => {}); };
    let resume = false;
    const away = () => {
      if (document.hidden) {
        resume = !a.paused;
        a.pause();
      } else if (resume) {
        resume = false;
        start();
      }
    };
    window.addEventListener("nm-open", start);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener("nm-open", start);
      document.removeEventListener("visibilitychange", away);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.pause();
      ref.current = null;
    };
  }, [src]);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  return (
    <button type="button" className="music" onClick={toggle} aria-pressed={playing} aria-label={label} title={label}>
      {playing ? (
        <span className="eq" aria-hidden="true"><i /><i /><i /></span>
      ) : (
        <VolumeX aria-hidden="true" />
      )}
    </button>
  );
}
