"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const KEY = "nm-theme";

declare global {
  interface Window {
    /** Gives the browser's bars the chosen theme's colour (defined by the script in app/layout.tsx). */
    __nmTc?: () => void;
  }
}

/**
 * Light / dark switch for the top right of every header. With no choice saved the site follows
 * the phone or computer's own setting. The choice is applied before the page paints (see the
 * script in app/layout.tsx), so there is no flash of the other theme. Both icons are drawn and
 * CSS shows the right one, so the server's HTML is already correct.
 */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const path = usePathname();

  // A new page can bring fresh copies of the bar colour tags: colour them again.
  useEffect(() => {
    window.__nmTc?.();
  }, [path]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const read = () => {
      const t = document.documentElement.dataset.theme;
      setDark(t ? t === "dark" : mq.matches);
    };
    // Another tab changed it.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      if (e.newValue === "light" || e.newValue === "dark") document.documentElement.dataset.theme = e.newValue;
      else delete document.documentElement.dataset.theme;
      window.__nmTc?.();
      read();
    };
    read();
    mq.addEventListener("change", read);
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", read);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    window.__nmTc?.();
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: it still applies to this page */
    }
    setDark(!dark);
  };

  return (
    <button type="button" className="themetog" onClick={flip} aria-pressed={dark} aria-label="Dark mode" title={dark ? "Switch to light mode" : "Switch to dark mode"}>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}
