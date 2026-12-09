"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { STEPS, type StepId } from "@/lib/steps";

export { STEPS, type StepId };

type WizardApi = { step: StepId; index: number; go(s: StepId): void; next(): void; back(): void; published: boolean };
const Ctx = createContext<WizardApi | null>(null);
export function useWizard(): WizardApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWizard must be used inside <Wizard>");
  return v;
}

// One-off messages in the address (a save's result, a payment prompt) are not repeated when moving on.
const ONE_OFF = ["saved", "error", "dbcode", "pay", "published", "restored"];

/**
 * The editor's five steps in one form: what is being celebrated, the template, the details, the card
 * itself, then a preview and publishing. Every step's fields stay in the form whichever step is in view,
 * so saving from any step saves everything. The step is kept in the address (?step=) and sent with the
 * form, so a save or a reload comes back to it.
 */
export default function Wizard({ initial, published = false, children }: { initial: StepId; published?: boolean; children: React.ReactNode }) {
  const [step, setStep] = useState<StepId>(initial);
  // The step last brought into view: moving on scrolls and focuses, the first render does not (and
  // React running effects twice in development changes nothing).
  const shown = useRef<StepId>(initial);
  const index = STEPS.findIndex((s) => s.id === step);

  const go = useCallback((s: StepId) => setStep(s), []);
  const next = useCallback(() => setStep((s) => STEPS[Math.min(STEPS.length - 1, STEPS.findIndex((x) => x.id === s) + 1)].id), []);
  const back = useCallback(() => setStep((s) => STEPS[Math.max(0, STEPS.findIndex((x) => x.id === s) - 1)].id), []);

  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    const u = new URL(window.location.href);
    u.searchParams.set("step", step);
    ONE_OFF.forEach((k) => u.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", u);
    // The new step starts at its top, and its heading is where a screen reader picks up. The card
    // editor wants the whole screen, so for it the page's title scrolls away too.
    const bar = document.getElementById("wizard");
    if (bar) {
      const head = document.querySelector<HTMLElement>(".sitehead")?.offsetHeight ?? 0;
      const y = bar.getBoundingClientRect().top - head - 12;
      if (y < 0 || (step === "customise" && y > 0)) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: y, behavior: reduce ? "auto" : "smooth" });
      }
    }
    document.getElementById(`step-${step}-h`)?.focus({ preventScroll: true });
  }, [step]);

  return (
    <Ctx.Provider value={{ step, index, go, next, back, published }}>
      <input type="hidden" name="step" value={step} />
      {children}
    </Ctx.Provider>
  );
}

/** The five steps across the top: where the host is, and a way to jump to any of them. */
export function StepBar() {
  const { step, index, go, published } = useWizard();
  return (
    <nav className="wsteps" id="wizard" aria-label="Steps">
      <ol>
        {STEPS.map((s, i) => {
          const state = i < index ? "done" : i === index ? "now" : "next";
          return (
            <li key={s.id} className={`wstep ${state}`}>
              <button type="button" onClick={() => go(s.id)} aria-current={s.id === step ? "step" : undefined}>
                <span className="wnum" aria-hidden="true">{state === "done" ? <Check /> : i + 1}</span>
                {s.id === "publish" ? (
                  // phones show the short name; screen readers always get the whole one
                  <span className="wlabel">
                    <span className="wlong">{published ? "Preview & save" : s.label}</span>
                    <span className="wshort" aria-hidden="true">{published ? "Preview" : "Publish"}</span>
                  </span>
                ) : (
                  <span className="wlabel">{s.label}</span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="wcount" aria-hidden="true">Step {index + 1} of {STEPS.length}</p>
    </nav>
  );
}

/** One step's content; the others stay in the form, out of view. */
export function Step({ id, className, children }: { id: StepId; className?: string; children: React.ReactNode }) {
  const { step } = useWizard();
  return (
    <section className={className ? `wpane ${className}` : "wpane"} data-step={id} hidden={step !== id} aria-labelledby={`step-${id}-h`}>
      {children}
    </section>
  );
}

/** A step's heading, which takes focus when the step opens. */
export function StepHead({ id, title, lead, children }: { id: StepId; title: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="whead">
      <div className="wheadtext">
        <h2 id={`step-${id}-h`} tabIndex={-1}>{title}</h2>
        {lead && <p className="note">{lead}</p>}
      </div>
      {children}
    </header>
  );
}

/** Renders its children only while their step is in view (for heavy content such as the template gallery). */
export function WhenStep({ id, children }: { id: StepId; children: React.ReactNode }) {
  const { step } = useWizard();
  return step === id ? <>{children}</> : null;
}
