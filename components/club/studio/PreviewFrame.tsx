"use client";
import { useCallback, useEffect, useState } from "react";
import { asGeneral, cleanExp, guestOf, type Exp, type Guest } from "@/lib/club";
import ClubGuest, { type PreviewJump } from "../ClubGuest";
import { SCENES, type Scene } from "../store";

/**
 * The preview page's experience (app/preview/[id]/page.tsx). Opened on its own it shows the saved
 * invitation. Inside the dashboard's phone frame it also follows the dashboard: each change the host
 * makes arrives as a message (cleaned again here, exactly as before saving), and so does each jump to a
 * scene. Messages are taken only from the dashboard that holds the frame, on this site. Either side may
 * load first: this page says it is ready when it starts, and again whenever the dashboard says hello.
 */
export default function PreviewFrame({ slug, owner, exp: saved, guest: savedGuest }: { slug: string; owner: string; exp: Exp; guest: Guest }) {
  const [exp, setExp] = useState(saved);
  const [guest, setGuest] = useState(savedGuest);
  const [jump, setJump] = useState<PreviewJump>();
  // On its own (not in the dashboard's frame), known once the page runs: so the dashboard's frame never
  // shows the note, even for a moment.
  const [alone, setAlone] = useState(false);
  useEffect(() => setAlone(window.parent === window), []);

  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return;
      const m = e.data as { type?: unknown; exp?: unknown; general?: unknown; scene?: unknown; part?: unknown; struck?: unknown; n?: unknown } | null;
      if (!m || typeof m !== "object") return;
      // The dashboard started listening after this page loaded: say again that it is ready.
      if (m.type === "club:hello") window.parent.postMessage({ type: "club:ready" }, location.origin);
      else if (m.type === "club:update") {
        setExp(cleanExp(m.exp, owner));
        setGuest(guestOf(slug, asGeneral(m.general)));
      } else if (m.type === "club:jump" && SCENES.includes(m.scene as Scene)) {
        setJump({
          scene: m.scene as Scene,
          part: typeof m.part === "string" && /^[\w-]{1,40}$/.test(m.part) ? m.part : undefined,
          struck: typeof m.struck === "boolean" ? m.struck : undefined,
          n: typeof m.n === "number" ? m.n : Date.now(),
        });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "club:ready" }, location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, [owner, slug]);

  const onScene = useCallback((scene: Scene) => {
    if (window.parent !== window) window.parent.postMessage({ type: "club:scene", scene }, location.origin);
  }, []);

  return <ClubGuest slug={slug} exp={exp} guest={guest} preview notice={alone} jump={jump} onScene={onScene} />;
}
