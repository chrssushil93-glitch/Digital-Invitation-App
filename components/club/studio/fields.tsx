"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { shrinkImage } from "@/lib/shrink";

/**
 * The dashboard's form parts. Every one is controlled by the dashboard's state and reports a change at
 * once, so the preview follows each keystroke; saving happens a moment later (ClubStudio).
 */

const chars = (s: string) => Array.from(s).length;

function Count({ value, max }: { value: string; max: number }) {
  const n = chars(value);
  // Shown once the text is near its limit.
  return n >= max * 0.8 ? <span className={`cs-count${n >= max ? " full" : ""}`} aria-hidden="true">{n}/{max}</span> : null;
}

/** One line of text. An empty field shows the original wording (`def`), which is what guests then get. */
export function Text({
  label, value, onChange, max, def, hint, error, type = "text", placeholder, autoComplete = "off", inputMode,
}: {
  label: string; value: string; onChange: (v: string) => void; max: number; def?: string; hint?: ReactNode; error?: string;
  type?: "text" | "url" | "tel" | "date" | "time"; placeholder?: string; autoComplete?: string; inputMode?: "text" | "url" | "tel";
}) {
  const id = useId();
  const described = [error && `${id}e`, hint && `${id}h`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field cs-f">
      <div className="cs-lrow">
        <label htmlFor={id}>{label}</label>
        {type === "text" && <Count value={value} max={max} />}
      </div>
      <input
        id={id} type={type} value={value} maxLength={max} placeholder={def ?? placeholder} autoComplete={autoComplete} inputMode={inputMode}
        aria-invalid={error ? true : undefined} aria-describedby={described} onChange={(e) => onChange(e.target.value)}
      />
      {error && <p id={`${id}e`} className="err cs-ferr">{error}</p>}
      {hint && <p id={`${id}h`} className="hint">{hint}</p>}
    </div>
  );
}

/** Several lines (paragraphs kept). */
export function Area({ label, value, onChange, max, def, hint, rows = 6 }: {
  label: string; value: string; onChange: (v: string) => void; max: number; def?: string; hint?: ReactNode; rows?: number;
}) {
  const id = useId();
  return (
    <div className="field cs-f">
      <div className="cs-lrow">
        <label htmlFor={id}>{label}</label>
        <Count value={value} max={max} />
      </div>
      <textarea id={id} value={value} maxLength={max} rows={rows} placeholder={def} aria-describedby={hint ? `${id}h` : undefined} onChange={(e) => onChange(e.target.value)} />
      {hint && <p id={`${id}h`} className="hint">{hint}</p>}
    </div>
  );
}

/** A choice between a few options, as a row of buttons (radio buttons underneath). */
export function Choice<T extends string>({ label, value, options, onChange, hint, wrap = false }: {
  label: string; value: T; options: readonly { v: T; label: string; sample?: ReactNode }[]; onChange: (v: T) => void; hint?: ReactNode; wrap?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="field cs-choice">
      <legend>{label}</legend>
      <div className={`cs-seg${wrap ? " wrap" : ""}`}>
        {options.map((o) => (
          <label key={o.v} className="cs-opt">
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} />
            <span>{o.sample}{o.label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

/** On or off. The whole row toggles it; its name is the label alone, the hint describes it. */
export function Switch({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode }) {
  const id = useId();
  return (
    <label className="switchrow cs-switch">
      <span>
        <b id={`${id}l`}>{label}</b>
        {hint && <span id={`${id}h`} className="note">{hint}</span>}
      </span>
      <input
        type="checkbox" role="switch" className="switch" checked={checked} aria-labelledby={`${id}l`} aria-describedby={hint ? `${id}h` : undefined}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;

/** A colour: a swatch to pick from, and its code to type or paste. */
export function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="field cs-colour">
      <label htmlFor={id}>{label}</label>
      <div className="cs-crow">
        <input type="color" value={HEX.test(value) ? value : "#000000"} aria-label={`Pick ${label.toLowerCase()}`} onChange={(e) => onChange(e.target.value.toLowerCase())} />
        <input
          id={id} type="text" value={text} maxLength={7} spellCheck={false} autoComplete="off" aria-invalid={HEX.test(text) ? undefined : true}
          onChange={(e) => {
            const v = e.target.value.trim();
            setText(v);
            if (HEX.test(v)) onChange(v.toLowerCase());
          }}
          onBlur={() => setText(value)}
        />
      </div>
    </div>
  );
}

/** A whole number in a range; out of range it is brought back in when the field is left. */
export function Num({ label, value, min, max, onChange, hint }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: ReactNode;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const n = Number(text);
  const bad = text.trim() === "" || !Number.isInteger(n) || n < min || n > max;
  return (
    <div className="field cs-f cs-num">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type="number" inputMode="numeric" min={min} max={max} step={1} value={text} aria-invalid={bad ? true : undefined}
        aria-describedby={`${id}h`}
        onChange={(e) => {
          setText(e.target.value);
          const v = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isFinite(v)) onChange(Math.min(max, Math.max(min, Math.round(v))));
        }}
        onBlur={() => setText(String(value))}
      />
      <p id={`${id}h`} className="hint">{hint ?? `From ${min} to ${max}.`}</p>
    </div>
  );
}

/** A list of short texts: each can be edited or removed, and new ones added at the end. */
export function List({ label, items, onChange, max, maxItems, item, add, hint, emptyNote }: {
  label: string; items: string[]; onChange: (v: string[]) => void; max: number; maxItems: number;
  /** What one entry is called ("fortune"), for its field and buttons. */
  item: string; add?: string; hint?: ReactNode; emptyNote?: string;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const newField = useRef<HTMLInputElement>(null);
  const full = items.length >= maxItems;
  const push = () => {
    const v = draft.trim();
    if (!v || full) return;
    onChange([...items, v]);
    setDraft("");
    newField.current?.focus();
  };
  const cap = item.charAt(0).toUpperCase() + item.slice(1);
  return (
    <div className="field cs-listed" role="group" aria-labelledby={`${id}l`}>
      <div className="cs-lrow">
        <span className="cs-label" id={`${id}l`}>{label}</span>
        <span className="cs-tally">{items.length} of {maxItems}</span>
      </div>
      {items.length ? (
        <ul className="cs-list">
          {items.map((it, i) => (
            <li key={i}>
              <input
                type="text" value={it} maxLength={max} aria-label={`${cap} ${i + 1}`} autoComplete="off"
                onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))}
              />
              <button type="button" className="cs-x" aria-label={`Remove ${item} ${i + 1}`} title="Remove" onClick={() => onChange(items.filter((_, k) => k !== i))}>
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cs-empty">{emptyNote ?? "Nothing here yet."}</p>
      )}
      <div className="cs-add">
        <label htmlFor={`${id}n`} className="sr-only">New {item}</label>
        <input
          id={`${id}n`} ref={newField} type="text" value={draft} maxLength={max} placeholder={full ? `That is the most (${maxItems})` : `New ${item}`}
          disabled={full} autoComplete="off" onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              push();
            }
          }}
        />
        <button type="button" className="btn ghost small" disabled={full || !draft.trim()} onClick={push}>
          <Plus aria-hidden="true" />{add ?? `Add ${item}`}
        </button>
      </div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** Sends a picture to the host's folder (shrunk first); resolves to its address. */
export async function uploadPicture(file: File, max: number): Promise<string> {
  const blob = await shrinkImage(file, max);
  const fd = new FormData();
  fd.append("file", blob, "photo");
  const res = await fetch("/api/media", { method: "POST", body: fd });
  const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !j.url) throw new Error(j.error || "The picture could not be added. Please try again.");
  return j.url;
}

/** One picture: shown small, replaced or removed. */
export function Picture({ label, value, onChange, hint, canUpload, max = 1600, shape = "wide" }: {
  label: string; value: string; onChange: (v: string) => void; hint?: ReactNode; canUpload: boolean; max?: number; shape?: "wide" | "square";
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr("");
    setBusy(true);
    try {
      onChange(await uploadPicture(f, max));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The picture could not be added. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="field cs-pic" role="group" aria-labelledby={`${id}l`}>
      <span className="cs-label" id={`${id}l`}>{label}</span>
      <div className="cs-picrow">
        <span className={`cs-thumb ${shape}${value ? "" : " none"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" /> : <ImagePlus aria-hidden="true" />}
        </span>
        <div className="cs-picact">
          <label className={`btn ghost small cs-upload${!canUpload || busy ? " off" : ""}`}>
            <input
              type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={!canUpload || busy}
              aria-describedby={hint ? `${id}h` : undefined}
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {busy ? "Adding…" : value ? "Replace" : "Add a picture"}
          </label>
          {value && !busy && (
            <button type="button" className="btn quiet small" onClick={() => onChange("")}>
              <Trash2 aria-hidden="true" />Remove
            </button>
          )}
        </div>
      </div>
      {err && <p className="err cs-ferr" role="alert">{err}</p>}
      {!canUpload && <p className="hint">Adding pictures is not available on this account right now.</p>}
      {hint && <p id={`${id}h`} className="hint">{hint}</p>}
    </div>
  );
}

/** Up to `limit` pictures, in order. */
export function Pictures({ label, values, onChange, limit, hint, canUpload }: {
  label: string; values: string[]; onChange: (v: string[]) => void; limit: number; hint?: ReactNode; canUpload: boolean;
}) {
  const id = useId();
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState("");
  const latest = useRef(values);
  latest.current = values;
  const add = async (files: FileList | null) => {
    const list = Array.from(files ?? []).slice(0, Math.max(0, limit - values.length));
    if (!list.length) return;
    setErr("");
    setBusy(list.length);
    for (const f of list) {
      try {
        const url = await uploadPicture(f, 1400);
        onChange([...latest.current, url].slice(0, limit));
      } catch (e) {
        setErr(e instanceof Error ? e.message : "A picture could not be added. Please try again.");
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  return (
    <div className="field cs-pics" role="group" aria-labelledby={`${id}l`}>
      <div className="cs-lrow">
        <span className="cs-label" id={`${id}l`}>{label}</span>
        <span className="cs-tally">{values.length} of {limit}</span>
      </div>
      <ul className="cs-grid">
        {values.map((v, i) => (
          <li key={v}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v} alt={`Photo ${i + 1}`} />
            <button type="button" className="cs-x" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(values.filter((_, k) => k !== i))}>
              <X aria-hidden="true" />
            </button>
          </li>
        ))}
        {values.length < limit && (
          <li className="cs-addpic">
            <label className={!canUpload || busy ? "off" : undefined}>
              <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" multiple disabled={!canUpload || busy > 0}
                onChange={(e) => {
                  void add(e.target.files);
                  e.target.value = "";
                }}
              />
              <ImagePlus aria-hidden="true" />
              <span>{busy ? "Adding…" : "Add photos"}</span>
            </label>
          </li>
        )}
      </ul>
      {err && <p className="err cs-ferr" role="alert">{err}</p>}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** A titled group of fields; working inside it can show its part of the experience in the preview. */
export function Group({ title, lead, children, onEnter, className = "", ...rest }: {
  title: string; lead?: ReactNode; children: ReactNode; onEnter?: () => void; className?: string;
} & Record<`data-${string}`, string>) {
  return (
    <fieldset className={`cs-group ${className}`} onFocus={onEnter} {...rest}>
      <legend className="cs-gtitle">{title}</legend>
      {lead && <p className="cs-glead">{lead}</p>}
      <div className="cs-gbody">{children}</div>
    </fieldset>
  );
}
