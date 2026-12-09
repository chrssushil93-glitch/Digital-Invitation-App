"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { ArrowLeft, ArrowRight, Eye, X } from "lucide-react";
import InviteCard from "@/components/InviteCard";
import { useCardEditor } from "@/components/CardEditor";
import { useWizard } from "@/components/Wizard";
import { STEPS } from "@/lib/steps";

type Action = (fd: FormData) => Promise<void>;
/** What autosaving a draft answers (app/studio/actions.ts autosaveDraft). */
type AutoSave = (fd: FormData) => Promise<{ ok: true; at: string } | { ok: false; reason: string }>;
/** Where autosaving stands: working, done (with when), or stopped, with the reason. */
type Auto = { state: "idle" } | { state: "saving" } | { state: "saved"; at: string } | { state: "failed"; reason: string };

type EditState = {
  /** The host changed something since the page loaded or since the last save started. */
  dirty: boolean;
  /** A save is on its way to the server. */
  pending: boolean;
  /** Saving was stopped because the invitation has no name yet. */
  nameMissing: boolean;
  clearName(): void;
  /** Checks the name before a save; when it is missing, opens the details step at the name field. */
  checkName(): boolean;
  /** Autosaving, for drafts that have been saved once. */
  auto: Auto;
};

const Ctx = createContext<EditState>({ dirty: false, pending: false, nameMissing: false, clearName() {}, checkName: () => true, auto: { state: "idle" } });
export const useEditState = () => useContext(Ctx);

/** How long after the last change a draft saves itself, and how long it waits at most while the host keeps going. */
const QUIET_MS = 2500;
const MOST_MS = 15000;
const RETRY_MS = 20000;

/**
 * What the save buttons need to know about the whole form: whether the host has changed anything, and
 * whether a save is under way. Only the host's own edits count: what they type or pick in the form
 * (trusted events on named fields), changes the editor marks as theirs (detail.edit, see CardEditor's
 * setField), and arranging the card (input on the layout field). A kept draft being put back, or the
 * font list correcting itself, sends other events, and those are not edits.
 *
 * With `autosave` (a draft saved once), changes save themselves a few seconds after the host stops, and
 * at least every 15 seconds while they keep going; the dock says when. A restore from the history stops
 * it (event "nm:hold-autosave"), so an old copy of the form cannot overwrite what was restored. With
 * `guardUnload`, closing or reloading the page with changes not saved asks first.
 */
export function EditStateProvider({ formId, autosave, guardUnload = false, children }: {
  formId: string; autosave?: AutoSave; guardUnload?: boolean; children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  const { go } = useWizard();
  const [dirty, setDirty] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const [auto, setAuto] = useState<Auto>({ state: "idle" });
  const seq = useRef(0);
  const timer = useRef(0);
  const since = useRef(0);
  const busy = useRef(false);
  const held = useRef(false);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const saveRef = useRef(autosave);
  saveRef.current = autosave;
  const runRef = useRef<() => Promise<void>>(async () => {});

  // After a change: save QUIET_MS after the last one, and no later than MOST_MS after the first.
  const schedule = useCallback(() => {
    if (!saveRef.current || held.current) return;
    const now = Date.now();
    if (!since.current) since.current = now;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void runRef.current(), Math.max(0, Math.min(QUIET_MS, since.current + MOST_MS - now)));
  }, []);

  runRef.current = async () => {
    const save = saveRef.current;
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!save || !form || held.current) return;
    // A save by hand is under way, or the last autosave is still out: try again shortly.
    if (pendingRef.current || busy.current) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void runRef.current(), 1500);
      return;
    }
    const fd = new FormData(form);
    // Nothing is saved without a name; the dock says so until there is one.
    if (!String(fd.get("n1") ?? "").trim()) {
      setAuto({ state: "failed", reason: "name" });
      return;
    }
    busy.current = true;
    since.current = 0;
    const sent = seq.current;
    setAuto({ state: "saving" });
    let r: Awaited<ReturnType<AutoSave>>;
    try {
      r = await save(fd);
    } catch {
      r = { ok: false, reason: "network" };
    }
    busy.current = false;
    if (held.current) return;
    if (r.ok) {
      setAuto({ state: "saved", at: r.at });
      // Changed again while this was on its way: that change saves next.
      if (seq.current === sent) setDirty(false);
      else schedule();
      return;
    }
    setAuto({ state: "failed", reason: r.reason });
    if (r.reason === "network" || r.reason === "save") {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void runRef.current(), RETRY_MS);
    }
  };

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const touched = (e: Event) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const name = t.getAttribute("name");
      if (name === "layout" || (e instanceof CustomEvent && e.detail?.edit) || (e.isTrusted && name)) {
        seq.current++;
        setDirty(true);
        schedule();
      }
    };
    const hold = () => {
      held.current = true;
      window.clearTimeout(timer.current);
    };
    form.addEventListener("input", touched);
    form.addEventListener("change", touched);
    window.addEventListener("nm:hold-autosave", hold);
    return () => {
      form.removeEventListener("input", touched);
      form.removeEventListener("change", touched);
      window.removeEventListener("nm:hold-autosave", hold);
      window.clearTimeout(timer.current);
    };
  }, [formId, schedule]);

  // A save starts: what was changed is on its way, and the server's answer is what to show next.
  useEffect(() => {
    if (!pending) return;
    setDirty(false);
    setAuto({ state: "idle" });
    window.clearTimeout(timer.current);
    since.current = 0;
  }, [pending]);

  // Leaving with changes not saved: the browser asks first (closing, reloading, going to another site).
  useEffect(() => {
    if (!guardUnload || !dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [guardUnload, dirty]);

  const checkName = useCallback(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form || String(new FormData(form).get("n1") ?? "").trim()) {
      setNameMissing(false);
      return true;
    }
    setNameMissing(true);
    go("details");
    window.setTimeout(() => document.getElementById("n1")?.focus(), 80);
    return false;
  }, [formId, go]);

  return (
    <Ctx.Provider value={{ dirty, pending, nameMissing, clearName: () => setNameMissing(false), checkName, auto }}>
      {children}
    </Ctx.Provider>
  );
}

/** Why a draft did not save itself, and what to do (autosaveDraft's reasons). */
const AUTO_FAILED: Record<string, string> = {
  name: "Not saved: add a name in the details.",
  details: "Not saved: check the map link and the phone number in the details.",
  design: "Not saved: that template is not available. Pick another one.",
  hold: "Not saved: your account is on hold.",
  signin: "Not saved: you have been signed out. Log in again to save.",
  live: "Not saved automatically. Use Save to keep your changes.",
  gone: "Not saved: this invitation no longer exists.",
  network: "Not saved: you seem to be offline. Trying again shortly.",
  save: "Not saved: something went wrong. Trying again shortly.",
};

/** "3:42 pm", in the host's own time. */
function savedAt(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "just now" : d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** The card as guests will see it, full screen, for phones (wide screens keep it beside the form). */
function PreviewSheet({ onClose }: { onClose(): void }) {
  const ed = useCardEditor();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = was;
      back?.focus();
    };
  }, [onClose]);
  return (
    <div className="pvsheet" role="dialog" aria-modal="true" aria-labelledby="pv-h">
      <div className="pvhead">
        <h2 id="pv-h">Your card</h2>
        <button ref={closeRef} type="button" className="iconbtn" onClick={onClose} aria-label="Close the preview"><X /></button>
      </div>
      <div className="pvcard">
        <InviteCard inv={{ ...ed.inv, layout: ed.layout }} lang={ed.lang} />
      </div>
    </div>
  );
}

/**
 * The wizard's buttons, docked at the bottom of the screen: back and next between the steps, and saving.
 * Drafts get "Save draft" and, on the last step, "Save & pay" (or "Save & publish" when the template is
 * free); a live invitation saves its changes. The price follows the template picked. The left side says
 * what happened (the server's message after a save) or that there are changes not saved yet.
 * Ctrl/⌘+S saves without paying, Enter in a one-line field does nothing (the form is the whole wizard),
 * and nothing is saved without a name.
 */
export default function EditorDock({
  formId, saveDraft, saveAndPay, prices, freeAll = false, published, draftSaved = false, status, hint, dirtyLabel = "Unsaved changes",
}: {
  formId: string; saveDraft: Action; saveAndPay: Action; prices: Record<string, number>; freeAll?: boolean; published: boolean;
  /** A draft already saved: the last step then offers payment itself while nothing has changed. */
  draftSaved?: boolean;
  /** The server's message after a save (or a failed one). */
  status?: React.ReactNode;
  /** Shown when nothing has happened yet, e.g. that visitors sign in to save. */
  hint?: React.ReactNode;
  /** What to call edits not saved yet (a new invitation is kept on this device meanwhile). */
  dirtyLabel?: string;
}) {
  const { index, next, back } = useWizard();
  const { dirty, pending, nameMissing, checkName, auto } = useEditState();
  const ed = useCardEditor();
  const saveRef = useRef<HTMLButtonElement>(null);
  const checkRef = useRef(checkName);
  checkRef.current = checkName;
  const [preview, setPreview] = useState(false);
  const closePreview = useCallback(() => setPreview(false), []);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    // Enter in a one-line field would save the whole invitation; it does nothing here instead.
    const onEnter = (e: KeyboardEvent) => {
      const t = e.target;
      if (e.key === "Enter" && t instanceof HTMLInputElement && !["submit", "button", "reset", "image"].includes(t.type)) e.preventDefault();
    };
    const onSave = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s" || e.shiftKey || e.altKey) return;
      const btn = saveRef.current;
      if (!btn) return;
      e.preventDefault();
      if (!btn.disabled && checkRef.current()) form.requestSubmit(btn);
    };
    form.addEventListener("keydown", onEnter);
    window.addEventListener("keydown", onSave);
    return () => {
      form.removeEventListener("keydown", onEnter);
      window.removeEventListener("keydown", onSave);
    };
  }, [formId]);

  const guard = (e: React.MouseEvent) => {
    if (!checkName()) e.preventDefault();
  };
  // Moving between steps never sends the form, whatever the button under the pointer becomes meanwhile.
  const step = (go: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    go();
  };
  const last = index === STEPS.length - 1;
  const price = prices[ed.inv.design];
  const free = freeAll || price === 0;
  const said = pending || auto.state === "saving" ? <span className="savestate busy">Saving…</span>
    : nameMissing ? <span className="savestate err" role="alert">Add a name first. It is the one thing every invitation needs.</span>
    : auto.state === "failed" && dirty ? <span className="savestate err">{AUTO_FAILED[auto.reason] ?? AUTO_FAILED.save}</span>
    : dirty ? <span className="savestate dirty">{dirtyLabel}</span>
    : auto.state === "saved" ? <span className="savestate done">Saved at {savedAt(auto.at)}</span>
    : status ?? (hint ? <span className="savestate">{hint}</span> : null);
  const nextLabel = !last ? STEPS[index + 1].label : "";

  return (
    <div className="dock" data-dirty={dirty || undefined}>
      <div className="dockstatus" aria-live="polite">{said}</div>
      <div className="dockbtns">
        {index > 0 && (
          <button type="button" className="btn ghost dockback" onClick={step(back)} aria-label={`Back to ${STEPS[index - 1].label}`}>
            <ArrowLeft aria-hidden="true" /><span className="docklong">Back</span>
          </button>
        )}
        {index < 3 && (
          <button type="button" className="btn ghost dockpv" onClick={() => setPreview(true)} aria-haspopup="dialog">
            <Eye aria-hidden="true" />Preview
          </button>
        )}
        <span className="dockgap" />
        {published ? (
          <>
            {!last && (
              <button type="button" className="btn ghost" onClick={step(next)} aria-label={`Next: ${nextLabel}`}>
                <span className="docklong">Next</span><ArrowRight aria-hidden="true" />
              </button>
            )}
            <button ref={saveRef} className="btn" type="submit" formAction={saveDraft} disabled={pending} onClick={guard} title="Save (Ctrl+S)">
              {pending ? "Saving…" : "Save changes"}
            </button>
          </>
        ) : (
          <>
            <button ref={saveRef} className="btn ghost" type="submit" formAction={saveDraft} disabled={pending} onClick={guard} title="Save draft (Ctrl+S)">
              {pending ? "Saving…" : <>Save<span className="dockdraft"> draft</span></>}
            </button>
            {/* Keys keep these two apart: React would otherwise turn the clicked Next into the pay button
                while the click is still being handled, and the browser would then send the form. */}
            {last ? (
              // A saved draft with nothing changed pays from the step itself (PublishStep); one button is enough.
              draftSaved && !free && !dirty ? null : (
              <button key="pay" className="btn" type="submit" formAction={saveAndPay} disabled={pending} onClick={guard}>
                {free ? "Save & publish" : price ? `Save & pay ₹${price.toLocaleString("en-IN")}` : "Save & pay"}
              </button>
              )
            ) : (
              <button key="next" type="button" className="btn docknext" onClick={step(next)}>
                <span>Next<span className="docklong">: {nextLabel}</span></span><ArrowRight aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </div>
      {/* on the body: the dock's blur would otherwise hold a fixed sheet inside it */}
      {preview && createPortal(<PreviewSheet onClose={closePreview} />, document.body)}
    </div>
  );
}
