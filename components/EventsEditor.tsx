"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2 } from "lucide-react";
import Icon from "@/components/Icon";
import { useCardEditor } from "@/components/CardEditor";
import { categoryOf } from "@/lib/designs";
import { ICONS, type IconName } from "@/lib/icons";
import {
  EVENT_KINDS, LIMITS, MAX_EVENTS, cleanEvents, eventWhen, formatShortDate, formatTime, isMapUrl, kindName, kindOf, type EventItem,
} from "@/lib/details";

type Row = EventItem & { k: string };

const blank = (k: string): Row => ({ k, id: "", kind: "", name: "", date: "", start: "", end: "", venue: "", address: "", map: "", dress: "", note: "" });
const pack = (rows: Row[]) => (rows.length ? JSON.stringify(rows.map(({ k: _k, ...e }) => e)) : "");
let seq = 0;
const key = () => `f${++seq}`;
const withKeys = (list: EventItem[]): Row[] => list.map((e) => ({ ...e, k: key() }));
const iconOf = (kind: string): IconName => {
  const n = kindOf(kind)?.icon ?? "sparkle";
  return (n in ICONS ? n : "sparkle") as IconName;
};

/** The functions suggested first for each kind of celebration. */
const QUICK: Record<string, string[]> = {
  wedding: ["engagement", "mehendi", "haldi", "sangeet", "wedding", "reception"],
  birthday: ["puja", "party", "dinner"],
  anniversary: ["puja", "party", "dinner"],
  party: ["puja", "party", "dinner"],
  festival: ["puja", "dinner", "party"],
};

/**
 * The functions of the celebration (Mehendi on Friday, the wedding on Sunday…), each with its own date,
 * time and place, in the order guests should read them. The list travels in one hidden field (events)
 * as JSON; the server checks it again (lib/details.ts cleanEvents) before it is saved. A kept draft
 * put back into that field is read back into the list.
 */
export default function EventsEditor({ initial, mainDate }: { initial: EventItem[]; mainDate(): string }) {
  const ed = useCardEditor();
  const [rows, setRows] = useState<Row[]>(() => withKeys(initial));
  const [open, setOpen] = useState<string>("");
  const fieldRef = useRef<HTMLInputElement>(null);
  const written = useRef(pack(rows));
  const first = useRef(true);
  const uid = useId();

  // Each change goes into the hidden field and is reported as the host's edit.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = fieldRef.current;
    const v = pack(rows);
    if (!el || v === written.current) return;
    written.current = v;
    el.value = v;
    el.dispatchEvent(new CustomEvent("input", { bubbles: true, detail: { edit: true } }));
  }, [rows]);

  // A kept draft puts its own list into the field.
  useEffect(() => {
    const el = fieldRef.current;
    const form = el?.form;
    if (!el || !form) return;
    const reread = () => {
      if (el.value === written.current) return;
      written.current = el.value;
      setRows(withKeys(cleanEvents(el.value, ed.lang)));
      setOpen("");
    };
    form.addEventListener("change", reread);
    return () => form.removeEventListener("change", reread);
  }, [ed.lang]);

  // A function just added takes the focus once it is on the page: its name field when it still needs
  // one, otherwise the form itself (so a phone does not raise its keyboard for a name already there).
  const arrived = useRef("");
  useEffect(() => {
    const k = arrived.current;
    if (!k) return;
    arrived.current = "";
    const name = document.getElementById(`${uid}-${k}-name`) as HTMLInputElement | null;
    (name && !name.value ? name : document.getElementById(`${uid}-${k}-form`))?.focus();
  });

  const set = (k: string, patch: Partial<EventItem>) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  const add = (kind: string) => {
    const r = { ...blank(key()), kind, name: kind && kind !== "other" ? kindName(kind, ed.lang) : "", date: mainDate() };
    setRows((rs) => [...rs, r]);
    setOpen(r.k);
    arrived.current = r.k;
  };
  const remove = (k: string) => {
    setRows((rs) => rs.filter((r) => r.k !== k));
    if (open === k) setOpen("");
  };
  const move = (k: string, d: -1 | 1) =>
    setRows((rs) => {
      const i = rs.findIndex((r) => r.k === k);
      const j = i + d;
      if (i < 0 || j < 0 || j >= rs.length) return rs;
      const out = rs.slice();
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });
  // Leaving a function with no name drops it, as saving would.
  const done = (r: Row) => {
    if (!r.name.trim()) remove(r.k);
    else setOpen("");
  };

  const quick = QUICK[categoryOf(ed.inv.occ)] ?? QUICK.wedding;
  const full = rows.length >= MAX_EVENTS;

  return (
    <div className="evs">
      <input ref={fieldRef} type="hidden" name="events" defaultValue={written.current} />
      {rows.length > 0 && (
        <ol className="evlist">
          {rows.map((r, i) => {
            const id = `${uid}-${r.k}`;
            const editing = open === r.k;
            const when = [r.date && formatShortDate(r.date, "en"), r.start && formatTime(r.start, "en", r.end)].filter(Boolean).join(", ");
            const mapBad = !!r.map && !isMapUrl(r.map.trim());
            return (
              <li key={r.k} className={editing ? "ev open" : "ev"}>
                <div className="evhead">
                  <span className="evico" aria-hidden="true"><Icon name={iconOf(r.kind)} /></span>
                  <div className="evsum">
                    <b>{r.name || "New function"}</b>
                    <span>{[when, r.venue].filter(Boolean).join(" · ") || "No date or place yet"}</span>
                  </div>
                  <div className="evacts">
                    <button type="button" className="iconbtn" onClick={() => move(r.k, -1)} disabled={i === 0} aria-label={`Move ${r.name || "this function"} up`}><ArrowUp /></button>
                    <button type="button" className="iconbtn" onClick={() => move(r.k, 1)} disabled={i === rows.length - 1} aria-label={`Move ${r.name || "this function"} down`}><ArrowDown /></button>
                    {!editing && (
                      <button type="button" className="iconbtn" onClick={() => setOpen(r.k)} aria-label={`Change ${r.name || "this function"}`} aria-expanded={false}><Pencil /></button>
                    )}
                    <button type="button" className="iconbtn dangerbtn" onClick={() => remove(r.k)} aria-label={`Remove ${r.name || "this function"}`}><Trash2 /></button>
                  </div>
                </div>
                {editing && (
                  <div className="evform" id={`${id}-form`} tabIndex={-1} role="group" aria-label={r.name || "New function"}>
                    <div className="fgrid">
                      <div className="field">
                        <label htmlFor={`${id}-kind`}>Kind of function</label>
                        <select
                          id={`${id}-kind`} value={r.kind}
                          onChange={(e) => {
                            const was = kindName(r.kind, ed.lang);
                            const k = kindOf(e.target.value);
                            // The name follows the kind until the host has written their own.
                            set(r.k, { kind: e.target.value, ...(k && e.target.value !== "other" && (!r.name || r.name === was) ? { name: kindName(e.target.value, ed.lang) } : {}) });
                          }}
                        >
                          <option value="">Choose…</option>
                          {EVENT_KINDS.map((k) => <option key={k.id} value={k.id}>{k.en}</option>)}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor={`${id}-name`}>Name, as guests read it</label>
                        <input id={`${id}-name`} type="text" value={r.name} maxLength={LIMITS.event.name} placeholder="e.g. Mehendi"
                          onChange={(e) => set(r.k, { name: e.target.value })} />
                      </div>
                    </div>
                    <div className="evtimes">
                      <div className="field">
                        <label htmlFor={`${id}-date`}>Date</label>
                        <input id={`${id}-date`} type="date" value={r.date} min="2000-01-01" max="2100-12-31" onChange={(e) => set(r.k, { date: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor={`${id}-start`}>Starts</label>
                        <input id={`${id}-start`} type="time" value={r.start} onChange={(e) => set(r.k, { start: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor={`${id}-end`}>Ends <span className="opt">optional</span></label>
                        <input id={`${id}-end`} type="time" value={r.end} disabled={!r.start} onChange={(e) => set(r.k, { end: e.target.value })} />
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor={`${id}-venue`}>Venue <span className="opt">if it is not the main one</span></label>
                      <input id={`${id}-venue`} type="text" value={r.venue} maxLength={LIMITS.event.venue} placeholder="e.g. The lawns, Taj Lake Palace"
                        onChange={(e) => set(r.k, { venue: e.target.value })} />
                    </div>
                    <div className="fgrid">
                      <div className="field">
                        <label htmlFor={`${id}-address`}>Address <span className="opt">optional</span></label>
                        <textarea id={`${id}-address`} rows={2} value={r.address} maxLength={LIMITS.event.address} onChange={(e) => set(r.k, { address: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor={`${id}-map`}>Map link <span className="opt">optional</span></label>
                        <input id={`${id}-map`} type="url" inputMode="url" value={r.map} maxLength={LIMITS.event.map} placeholder="https://maps.app.goo.gl/…"
                          aria-invalid={mapBad || undefined} aria-describedby={mapBad ? `${id}-maperr` : undefined}
                          onChange={(e) => set(r.k, { map: e.target.value })} />
                        {mapBad && <p className="fielderr" id={`${id}-maperr`}>Paste a link from Google Maps, Apple Maps or another maps site.</p>}
                      </div>
                    </div>
                    <div className="fgrid">
                      <div className="field">
                        <label htmlFor={`${id}-dress`}>Dress code <span className="opt">optional</span></label>
                        <input id={`${id}-dress`} type="text" value={r.dress} maxLength={LIMITS.event.dress} placeholder="e.g. Shades of yellow"
                          onChange={(e) => set(r.k, { dress: e.target.value })} />
                      </div>
                      <div className="field">
                        <label htmlFor={`${id}-note`}>A note for guests <span className="opt">optional</span></label>
                        <input id={`${id}-note`} type="text" value={r.note} maxLength={LIMITS.event.note} placeholder="e.g. Lunch is served after the pooja"
                          onChange={(e) => set(r.k, { note: e.target.value })} />
                      </div>
                    </div>
                    <div className="evdone">
                      {r.date || r.start ? <span className="note">{eventWhen(r, ed.lang)}</span> : <span />}
                      <button type="button" className="btn small" onClick={() => done(r)}><Check aria-hidden="true" />Done</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {full ? (
        <p className="note">That is the most an invitation can list ({MAX_EVENTS}).</p>
      ) : (
        <div className="evadd" role="group" aria-label="Add a function">
          {quick.map((id) => {
            const k = kindOf(id)!;
            return (
              <button key={id} type="button" className="chip" onClick={() => add(id)}>
                <Plus aria-hidden="true" />{k.en}
              </button>
            );
          })}
          <button type="button" className="chip" onClick={() => add("")}><Plus aria-hidden="true" />Another</button>
        </div>
      )}
    </div>
  );
}
