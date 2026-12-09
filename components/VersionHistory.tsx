"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { History, RotateCcw, X } from "lucide-react";
import type { HistoryItem, HistoryResult } from "@/app/studio/actions";

/** Why a copy was kept, as the host reads it (labels written by app/studio/actions.ts). */
const WHY: Record<string, string> = {
  Saved: "Saved",
  Autosaved: "Saved automatically",
  "Before restoring": "Before a restore",
  Restored: "Restored",
};

const time = (d: Date) => d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function dayOf(d: Date): string {
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === new Date(now.getTime() - 86400000).toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}

function summary(v: HistoryItem): string {
  const names = v.n2 ? `${v.n1} & ${v.n2}` : v.n1;
  const fns = v.events === 1 ? "1 function" : v.events > 1 ? `${v.events} functions` : "";
  return [names, v.design, fns].filter(Boolean).join(", ");
}

function RestoreButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn small" type="submit" disabled={pending}>
      <RotateCcw aria-hidden="true" />{pending ? "Restoring…" : "Restore"}
    </button>
  );
}

/**
 * The copies kept of an invitation (each save, and every ten minutes while a draft saves itself; 30 at
 * most), and putting one back. Opens as a panel beside the editor (full screen on phones). Restoring
 * keeps what is there now in the history first, so it can be undone the same way; a live invitation
 * changes for guests at once, and the panel says so before the host confirms.
 */
export default function VersionHistory({ inviteId, live, load, restore }: {
  inviteId: string; live: boolean;
  load(id: string): Promise<HistoryResult>;
  restore(fd: FormData): Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<HistoryResult | null>(null);
  const [asking, setAsking] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const fetchList = useCallback(async () => {
    setRes(null);
    try {
      setRes(await load(inviteId));
    } catch {
      setRes({ ok: false, reason: "fail" });
    }
  }, [inviteId, load]);

  const close = useCallback(() => {
    setOpen(false);
    setAsking("");
    btnRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchList();
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      // Tab stays inside the panel while it is open.
      if (e.key !== "Tab" || !sheetRef.current) return;
      const f = sheetRef.current.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],[tabindex='0']");
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = was;
    };
  }, [open, fetchList, close]);

  const ask = (id: string) => {
    // The editor's dock marks changes not saved yet (EditorDock data-dirty).
    setUnsaved(!!document.querySelector(".dock[data-dirty]"));
    setAsking(id);
  };

  let body: React.ReactNode;
  if (!res) {
    body = (
      <ul className="vhlist" aria-busy="true" aria-label="Loading the history">
        {[0, 1, 2].map((i) => (
          <li key={i} className="vh"><span className="skel text" style={{ width: "38%" }} /><span className="skel text" style={{ width: "72%" }} /></li>
        ))}
      </ul>
    );
  } else if (!res.ok) {
    body = res.reason === "setup" ? (
      <p className="vhnote">Version history is coming soon. It switches on with the next update to the site.</p>
    ) : (
      <div className="vhnote" role="alert">
        <p>{res.reason === "signin" ? "You have been signed out. Log in again to see the history." : "The history could not be loaded."}</p>
        {res.reason !== "signin" && <button type="button" className="btn ghost small" onClick={() => void fetchList()}>Try again</button>}
      </div>
    );
  } else if (!res.items.length) {
    body = <p className="vhnote">Nothing here yet. Each time you save, a copy is kept here.</p>;
  } else {
    const days: { day: string; items: HistoryItem[] }[] = [];
    for (const v of res.items) {
      const d = dayOf(new Date(v.at));
      if (days[days.length - 1]?.day !== d) days.push({ day: d, items: [] });
      days[days.length - 1].items.push(v);
    }
    body = days.map((g) => (
      <section key={g.day} className="vhday" aria-label={g.day}>
        <h3>{g.day}</h3>
        <ul className="vhlist">
          {g.items.map((v, i) => {
            const at = new Date(v.at);
            const newest = g === days[0] && i === 0;
            return (
              <li key={v.id} className={asking === v.id ? "vh asking" : "vh"}>
                <div className="vhrow">
                  <div className="vhtext">
                    <p className="vhwhen"><b>{time(at)}</b><span>{WHY[v.label] ?? "Saved"}</span>{newest && <span className="vhtag">Latest</span>}</p>
                    <p className="vhsum">{summary(v)}</p>
                  </div>
                  {asking !== v.id && (
                    <button type="button" className="btn ghost small" onClick={() => ask(v.id)} aria-label={`Restore the copy from ${g.day.toLowerCase()} at ${time(at)}`}>
                      Restore
                    </button>
                  )}
                </div>
                {asking === v.id && (
                  <form className="vhask" action={restore} onSubmit={() => window.dispatchEvent(new Event("nm:hold-autosave"))}>
                    <input type="hidden" name="id" value={inviteId} />
                    <input type="hidden" name="version" value={v.id} />
                    {live && <input type="hidden" name="view" value="edit" />}
                    <p>
                      Restore this copy? What the invitation has now is kept in the history first.
                      {live && " Guests will see the restored invitation straight away."}
                      {unsaved && " Changes you have not saved will be lost."}
                    </p>
                    <div className="vhbtns">
                      <RestoreButton />
                      <button type="button" className="btn ghost small" onClick={() => setAsking("")}>Cancel</button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    ));
  }

  return (
    <>
      <button ref={btnRef} type="button" className="btn ghost small histbtn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <History aria-hidden="true" />History
      </button>
      {open && createPortal(
        <div className="vhwrap">
          <div className="vhscrim" onClick={close} aria-hidden="true" />
          <div ref={sheetRef} className="vhsheet" role="dialog" aria-modal="true" aria-labelledby="vh-h">
            <div className="vhhead">
              <h2 id="vh-h">Version history</h2>
              <button ref={closeRef} type="button" className="iconbtn" onClick={close} aria-label="Close the history"><X /></button>
            </div>
            <p className="vhlead">
              A copy is kept each time you save{live ? "" : ", and every 10 minutes while a draft saves itself"}. The latest 30 are kept.
            </p>
            <div className="vhbody">{body}</div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
