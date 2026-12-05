/**
 * Installing the site as an app on a phone or computer.
 *
 * Chrome, Edge and Samsung Internet offer installation through a `beforeinstallprompt` event. The
 * script in app/layout.tsx keeps that event in window.__nmBip even if it fires before the page is
 * interactive, and announces it with an "nm-bip" event. iPhones and iPads have no such event: there
 * the site explains Share → Add to Home Screen instead.
 */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

declare global {
  interface Window {
    __nmBip?: InstallPrompt | null;
  }
}

/** "prompt": the browser can install it; "ios": explain Add to Home Screen; "none": nothing to offer (or already installed). */
export type InstallState = "none" | "prompt" | "ios";

const subs = new Set<() => void>();
let installed = false;
let listening = false;

const emit = () => subs.forEach((f) => f());

function standalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function apple(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

export function installState(): InstallState {
  if (installed || standalone()) return "none";
  if (window.__nmBip) return "prompt";
  return apple() ? "ios" : "none";
}

/** The server never offers installation, so the first render matches the page's HTML. */
export const serverInstallState = (): InstallState => "none";

export function subscribeInstall(f: () => void): () => void {
  if (!listening) {
    listening = true;
    window.addEventListener("nm-bip", emit);
    window.addEventListener("appinstalled", () => {
      installed = true;
      window.__nmBip = null;
      emit();
    });
  }
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

/** Opens the browser's own install dialog (it can be shown once per offer). */
export async function promptInstall(): Promise<void> {
  const e = window.__nmBip;
  if (!e) return;
  window.__nmBip = null;
  emit();
  await e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === "accepted") {
    installed = true;
    emit();
  }
}

/** Registers public/sw.js, which shows an offline page when there is no connection. Production builds only. */
export function registerServiceWorker(): void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  const go = () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* not supported here (private window, old browser): the site works the same without it */
    });
  };
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}
