"use client";
import { useCallback, useEffect, useState } from "react";
import { STALL_IDS, cleanName, type Results, type StallId } from "@/lib/club";

/**
 * What a guest's device remembers about one invitation: a random secret (the database keeps only its
 * hash, and it is how the guest owns their reply and their pins), their name, how far they have got,
 * the stalls they have finished, what they won, whether midnight has struck for them, and their reply.
 * Kept under "nm-club:<slug>". The host's preview keeps it in memory only and never writes anything.
 */
export type Scene = "gate" | "envelope" | "letter" | "midway" | StallId | "wall" | "midnight";
export const SCENES: readonly Scene[] = ["gate", "envelope", "letter", "midway", ...STALL_IDS, "wall", "midnight"];

export type Reply = { resp: "yes" | "no"; pass?: string; name?: string; phone?: string; email?: string; guests?: number };

export type ClubState = {
  v: 1;
  secret: string;
  name: string;
  scene: Scene;
  /** The furthest the guest has been: 0 at the gate, 1 the letter, 2 the midway. */
  far: 0 | 1 | 2;
  done: StallId[];
  results: Results;
  /** Midnight has struck (the countdown ran or was skipped): the haul opens straight away from now on. */
  struck?: boolean;
  reply?: Reply;
};

const KEY = (slug: string) => `nm-club:${slug}`;

export function newSecret(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

function read(slug: string): ClubState | null {
  try {
    const raw = localStorage.getItem(KEY(slug));
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<ClubState>;
    if (!o || typeof o.secret !== "string" || !/^[0-9a-f]{32}$/.test(o.secret)) return null;
    return {
      v: 1,
      secret: o.secret,
      name: cleanName(o.name),
      scene: SCENES.includes(o.scene as Scene) ? (o.scene as Scene) : "gate",
      far: o.far === 1 || o.far === 2 ? o.far : 0,
      done: Array.isArray(o.done) ? STALL_IDS.filter((s) => o.done!.includes(s)) : [],
      results: o.results && typeof o.results === "object" ? o.results : {},
      struck: o.struck === true,
      reply: o.reply && (o.reply.resp === "yes" || o.reply.resp === "no") ? o.reply : undefined,
    };
  } catch {
    return null;
  }
}

function write(slug: string, s: ClubState) {
  try {
    localStorage.setItem(KEY(slug), JSON.stringify(s));
  } catch {
    /* private mode or full: the visit still works, it is just not remembered */
  }
}

/**
 * The guest's state for one invitation. The first render is the same on the server and the phone (the
 * gate, with the name from a personal link); the saved state is read once the page is running. A guest
 * coming back always enters through the gate, with their name filled in.
 */
export function useClubStore(slug: string, preview: boolean, initialName = "", startScene?: Scene) {
  const [state, setState] = useState<ClubState>(() => ({
    v: 1, secret: "", name: cleanName(initialName), scene: startScene ?? "gate", far: 0, done: [], results: {},
  }));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (preview) {
      setReady(true);
      return;
    }
    const saved = read(slug);
    setState((s) =>
      saved
        ? { ...saved, name: s.name || saved.name, scene: "gate" }
        : { ...s, secret: newSecret() },
    );
    setReady(true);
  }, [slug, preview]);

  // The host's preview jumps to the scene picked in the dashboard.
  useEffect(() => {
    if (preview && startScene) setState((s) => ({ ...s, scene: startScene }));
  }, [preview, startScene]);

  const set = useCallback(
    (patch: Partial<ClubState> | ((s: ClubState) => Partial<ClubState>)) => {
      setState((s) => {
        const next = { ...s, ...(typeof patch === "function" ? patch(s) : patch) };
        if (!preview && next.secret) write(slug, next);
        return next;
      });
    },
    [slug, preview],
  );

  return { state, set, ready };
}
