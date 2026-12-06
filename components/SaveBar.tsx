"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type Action = (fd: FormData) => Promise<void>;

/**
 * The editor's buttons, docked at the bottom of the screen while the editor is in view. Drafts get
 * "Save draft" and "Save & pay"; a published invitation just saves. The price follows the template
 * picked in the form. The left side says what happened (the server's message after a save) or that
 * there are unsaved changes. Ctrl/⌘+S saves without paying.
 */
export default function SaveBar({
  formId, prices, freeAll = false, published, saveDraft, saveAndPay, status, hint, dirtyLabel = "Unsaved changes",
}: {
  formId: string; prices: Record<string, number>; freeAll?: boolean; published: boolean;
  saveDraft: Action; saveAndPay: Action; status?: React.ReactNode;
  /** Shown when nothing has happened yet, e.g. that visitors sign in to save. */
  hint?: React.ReactNode;
  /** What to call edits not saved yet (a new invitation is kept on this device meanwhile). */
  dirtyLabel?: string;
}) {
  const { pending } = useFormStatus();
  const [design, setDesign] = useState("");
  const [dirty, setDirty] = useState(false);
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const read = () => setDesign(String(new FormData(form).get("design") ?? ""));
    // Only the host's own edits count: what they type or pick (trusted events), and arranging the card,
    // which the card editor reports on the layout field. A kept draft being put back, or the font list
    // correcting itself, sends untrusted events to the form itself, and those are not edits.
    const touched = (e: Event) => {
      if (e.isTrusted || (e.type === "input" && (e.target as HTMLInputElement | null)?.name === "layout")) setDirty(true);
    };
    read();
    form.addEventListener("change", read);
    form.addEventListener("input", touched);
    form.addEventListener("change", touched);
    return () => {
      form.removeEventListener("change", read);
      form.removeEventListener("input", touched);
      form.removeEventListener("change", touched);
    };
  }, [formId]);

  // A save starts: what was changed is on its way, and the server's answer (saved, or what went wrong)
  // is what to show next. Saving to the same address twice keeps this bar mounted, so this resets it.
  useEffect(() => {
    if (pending) setDirty(false);
  }, [pending]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s" || e.shiftKey || e.altKey) return;
      const form = document.getElementById(formId) as HTMLFormElement | null;
      if (!form || !saveRef.current) return;
      e.preventDefault();
      if (!saveRef.current.disabled) form.requestSubmit(saveRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formId]);

  const price = prices[design];
  const free = freeAll || price === 0;
  const said = pending ? <span className="savestate busy">Saving…</span>
    : dirty ? <span className="savestate dirty">{dirtyLabel}</span>
    : status ?? (hint ? <span className="savestate">{hint}</span> : null);

  return (
    <div className="savebar" data-dirty={dirty || undefined}>
      <div className="savestatus" aria-live="polite">{said}</div>
      <div className="savebtns">
        {published ? (
          <button ref={saveRef} className="btn" type="submit" formAction={saveDraft} disabled={pending} title="Save (Ctrl+S)">
            {pending ? "Saving…" : "Save changes"}
          </button>
        ) : (
          <>
            <button ref={saveRef} className="btn ghost" type="submit" formAction={saveDraft} disabled={pending} title="Save draft (Ctrl+S)">
              {pending ? "Saving…" : "Save draft"}
            </button>
            <button className="btn" type="submit" formAction={saveAndPay} disabled={pending}>
              {free ? "Save & publish" : price ? `Save & pay ₹${price.toLocaleString("en-IN")}` : "Save & pay"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
