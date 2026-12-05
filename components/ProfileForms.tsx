"use client";
import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import { changePassword, updateProfile, type FormState } from "@/app/studio/profile/actions";

function Submit({ children, idle }: { children: React.ReactNode; idle?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn" type="submit" disabled={pending || idle} aria-busy={pending || undefined}>
      {children}
    </button>
  );
}

function Result({ state }: { state: FormState }) {
  return (
    <p className={`formmsg ${state ? (state.ok ? "okmsg" : "err") : ""}`} role="status" aria-live="polite">
      {state?.message ?? ""}
    </p>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action] = useFormState(updateProfile, null);
  const [value, setValue] = useState(name);
  return (
    <form action={action} className="setform">
      <div className="field">
        <label htmlFor="pf-name">Your name</label>
        <input id="pf-name" name="name" autoComplete="name" maxLength={80} value={value} onChange={(e) => setValue(e.target.value)} placeholder="How should we greet you?" />
        <p className="hint">Shown on your home page and in the account menu. Guests never see it.</p>
      </div>
      <div className="setfoot">
        <Result state={state} />
        <Submit idle={value.trim() === name.trim()}>Save name</Submit>
      </div>
    </form>
  );
}

export function PasswordForm({ reset }: { reset: boolean }) {
  const [state, action] = useFormState(changePassword, null);
  const [show, setShow] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);
  useEffect(() => {
    if (reset) first.current?.focus();
  }, [reset]);
  return (
    <form action={action} className="setform" ref={form}>
      {reset && <p className="callout">You are signed in from the reset link. Choose a new password to finish.</p>}
      <div className="fgrid">
        <div className="field">
          <label htmlFor="pf-pw">New password</label>
          <input id="pf-pw" ref={first} name="password" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required />
        </div>
        <div className="field">
          <label htmlFor="pf-pw2">Type it again</label>
          <input id="pf-pw2" name="confirm" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required />
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show passwords</label>
      <p className="hint">At least 8 characters, with letters and a number.</p>
      <div className="setfoot">
        <Result state={state} />
        <Submit>Change password</Submit>
      </div>
    </form>
  );
}

type Theme = "system" | "light" | "dark";

/** The same choice as the header's moon/sun button, with "Match my device" added back. */
export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setTheme(t === "light" || t === "dark" ? t : "system");
  }, []);
  const pick = (t: Theme) => {
    const root = document.documentElement;
    if (t === "system") delete root.dataset.theme;
    else root.dataset.theme = t;
    try {
      if (t === "system") localStorage.removeItem("nm-theme");
      else localStorage.setItem("nm-theme", t);
    } catch {
      /* private mode: applies to this page only */
    }
    window.__nmTc?.();
    setTheme(t);
  };
  const opts: { id: Theme; label: string; icon: typeof Sun }[] = [
    { id: "system", label: "Match my device", icon: Monitor },
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
  ];
  return (
    <div className="themepick" role="radiogroup" aria-label="Appearance">
      {opts.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={theme === o.id} className={`themeopt t-${o.id}`} onClick={() => pick(o.id)}>
          <span className="themeprev" aria-hidden="true"><i /><i /><i /></span>
          <span className="themelabel"><o.icon aria-hidden="true" />{o.label}</span>
        </button>
      ))}
    </div>
  );
}
