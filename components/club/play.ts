"use client";
import type { Results } from "@/lib/club";
import { seeded, type Rng } from "@/lib/clubgames";

/**
 * What the stalls share: their random numbers, keeping a guest's results with the invitation, and
 * sharing a result. Tests set window.__clubSeed to replay every game the same way; the balloon and
 * ring stalls then also publish window.__clubGame, which tells a test where to aim.
 */
declare global {
  interface Window {
    __clubSeed?: number;
    __clubGame?: unknown;
  }
}

/** True while a test has fixed the games' random numbers. */
export const testing = () => typeof window !== "undefined" && typeof window.__clubSeed === "number";

/** Random numbers for one round of a game: from the test's seed when set (plus the round), otherwise fresh. */
export function gameRng(salt: number): Rng {
  if (testing()) return seeded((window.__clubSeed as number) * 1000 + salt);
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return seeded(a[0]);
}

/**
 * Keeps a guest's results with the invitation (app/api/club/save). Their phone has its own copy, so
 * nothing waits on this and a failure is not shown.
 */
export function saveResults(slug: string, secret: string, name: string, results: Results) {
  if (!secret) return;
  void fetch("/api/club/save", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ slug, secret, name, results }),
    keepalive: true,
  }).catch(() => {});
}

export type Shared = "shared" | "copied" | "cancelled" | "failed";

/** The phone's own share sheet where there is one; otherwise the text and link are copied. */
export async function shareText(text: string, url: string): Promise<Shared> {
  const nav = navigator as Navigator & { share?: (d: { text?: string; url?: string; title?: string }) => Promise<void> };
  if (typeof nav.share === "function") {
    try {
      await nav.share({ text, url });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

export const SHARED_MSG: Record<Shared, string> = {
  shared: "",
  cancelled: "",
  copied: "Copied. Paste it anywhere to share it.",
  failed: "This browser cannot share from here. Take a screenshot instead.",
};

/** The invitation's own address, without the guest's name in it. */
export const inviteUrl = (slug: string) => `${window.location.origin}/i/${slug}`;

/** Saves a file the page made (a picture, a calendar entry) to the guest's device. */
export function saveFile(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
