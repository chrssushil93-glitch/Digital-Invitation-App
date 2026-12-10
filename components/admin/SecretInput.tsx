"use client";
import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

/**
 * A field for a secret: hidden while it is typed or pasted, with a button to show it and check it.
 * Browsers and password managers are asked not to fill it with the admin's own password.
 */
export default function SecretInput({ id, name, placeholder, describedBy, disabled }: {
  id: string; name: string; placeholder?: string; describedBy?: string; disabled?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="inputwrap secretwrap">
      <KeyRound aria-hidden="true" />
      <input
        id={id} name={name} type={shown ? "text" : "password"} placeholder={placeholder} aria-describedby={describedBy} disabled={disabled}
        maxLength={200} autoComplete="new-password" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        data-1p-ignore="" data-lpignore="true" data-bwignore="" data-form-type="other"
      />
      <button type="button" className="btn quiet small icon inputbtn" onClick={() => setShown((v) => !v)} disabled={disabled}
        aria-controls={id} aria-pressed={shown} aria-label={shown ? "Hide the secret" : "Show the secret"} title={shown ? "Hide" : "Show"}>
        {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </button>
    </div>
  );
}
