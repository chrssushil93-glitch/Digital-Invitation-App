"use client";
import { useEffect } from "react";

/**
 * A short confirmation at the bottom of the screen ("Invitation deleted"). It fades away on its own
 * (CSS), and the query parameter that asked for it is taken out of the address so a refresh does not repeat it.
 */
export default function Toast({ children, tone = "ok", clear = ["deleted", "saved", "updated"] }: { children: React.ReactNode; tone?: "ok" | "err"; clear?: string[] }) {
  useEffect(() => {
    const u = new URL(window.location.href);
    let changed = false;
    for (const k of clear) {
      if (u.searchParams.has(k)) {
        u.searchParams.delete(k);
        changed = true;
      }
    }
    if (changed) history.replaceState(history.state, "", u.pathname + (u.search ? u.search : "") + u.hash);
  }, [clear]);
  return (
    <p className={tone === "err" ? "toast err" : "toast"} role={tone === "err" ? "alert" : "status"}>
      {children}
    </p>
  );
}
