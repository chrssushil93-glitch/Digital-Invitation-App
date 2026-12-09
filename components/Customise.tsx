"use client";
import { useEffect, useRef, useState } from "react";
import { BringToFront, Check, Copy, Eye, EyeOff, Lock, LockOpen, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useCardEditor } from "@/components/CardEditor";
import EditorStage from "@/components/EditorStage";
import Panel, { TOOLS, type ToolId } from "@/components/EditorPanels";
import Inspector from "@/components/EditorInspector";

/** Wide screens get the editor's four columns; anything narrower, the card with sheets from the bottom. */
export const WIDE = "(min-width: 1024px)";

function useMedia(q: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(q);
    const read = () => setOn(m.matches);
    read();
    m.addEventListener("change", read);
    return () => m.removeEventListener("change", read);
  }, [q]);
  return on;
}

/**
 * The customise step: tools to add text, ornaments, icons, shapes and photos and to change the background
 * (left), the card (middle) and what is picked on it (right). On phones the card fills the screen, the
 * tools sit in a row under it and open as sheets from the bottom, and picking something swaps the row
 * for that element's quick actions. Sheets leave the card in view above them.
 */
export default function Customise({ watermark, logo }: { watermark: boolean; logo: string }) {
  const ed = useCardEditor();
  const wide = useMedia(WIDE);
  const [tool, setTool] = useState<ToolId>("text");
  const [open, setOpen] = useState<"" | "tool" | "insp">("");
  const rootRef = useRef<HTMLDivElement>(null);
  const edRef = useRef(ed);
  edRef.current = ed;
  const openRef = useRef(open);
  openRef.current = open;

  // The editor's keys work wherever the focus is inside it (or nowhere in particular), but never while
  // the host is typing, and not while another step is in view.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = rootRef.current;
      if (e.defaultPrevented || !root || root.closest("[hidden]")) return;
      const t = e.target as HTMLElement;
      if (t !== document.body && !root.contains(t)) return;
      if (t.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "Escape" && openRef.current) {
        setOpen("");
        return;
      }
      edRef.current.onKey(e as unknown as React.KeyboardEvent<HTMLElement>);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Nothing picked any more: there is nothing to edit in the sheet.
  useEffect(() => {
    if (!ed.sel && open === "insp") setOpen("");
  }, [ed.sel, open]);

  // A sheet opening on a phone brings the card up under the header, so it stays in view above the sheet.
  useEffect(() => {
    if (!open || wide) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rootRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [open, wide]);

  const pick = (id: ToolId) => {
    if (wide) {
      setTool(id);
      return;
    }
    if (open === "tool" && tool === id) setOpen("");
    else {
      setTool(id);
      setOpen("tool");
    }
  };
  // On a phone, something just added is shown on the card, picked, with its quick actions.
  const added = () => {
    if (!wide) setOpen("");
  };
  // Double-clicking (or Edit) goes to what is picked, ready to retype it.
  const edit = () => {
    if (!wide) setOpen("insp");
    window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>(".edinsp [data-first]")?.focus({ preventScroll: !wide }), 80);
  };

  const current = TOOLS.find((x) => x.id === tool) ?? TOOLS[0];
  const { sel, item, elBox } = ed;
  const locked = item ? !!item.lock : !!elBox?.lock;

  return (
    <div className="ed" ref={rootRef} data-open={open || undefined} data-sel={sel ? "" : undefined}>
      <nav className="edrail" aria-label="Add to the card">
        {TOOLS.map((x) => (
          <button
            type="button" key={x.id} className="railbtn" title={x.title} onClick={() => pick(x.id)}
            aria-pressed={wide ? tool === x.id : open === "tool" && tool === x.id}
          >
            <x.icon aria-hidden="true" />
            <span>{x.label}</span>
          </button>
        ))}
      </nav>

      <section className="edpanel" aria-labelledby="edpanel-h">
        <header className="phd">
          <h3 id="edpanel-h">{current.title}</h3>
          <button type="button" className="iconbtn pclose" onClick={() => setOpen("")} aria-label="Close"><X /></button>
        </header>
        <div className="pbody"><Panel tool={tool} onAdded={added} /></div>
      </section>

      <EditorStage watermark={watermark} logo={logo} onEdit={edit} />

      <aside className="edinsp" aria-label="What is picked">
        <header className="phd">
          <span className="sr-only">Edit what is picked</span>
          <button type="button" className="iconbtn pclose" onClick={() => setOpen("")} aria-label="Close"><X /></button>
        </header>
        <div className="pbody"><Inspector /></div>
      </aside>

      {sel && (
        <div className="selbar" role="toolbar" aria-label="What is picked">
          <button type="button" onClick={edit}><SlidersHorizontal aria-hidden="true" /><span>Edit</span></button>
          {item && <button type="button" onClick={() => ed.duplicate(item.id)}><Copy aria-hidden="true" /><span>Copy</span></button>}
          {item && (
            <button type="button" onClick={() => ed.restack(item.id, 1)}><BringToFront aria-hidden="true" /><span>Forward</span></button>
          )}
          {sel.kind === "el" && sel.id !== "names" && (
            <button type="button" aria-pressed={!!elBox?.hide} onClick={() => ed.updateEl(sel.id, { hide: elBox?.hide ? undefined : true })}>
              {elBox?.hide ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}<span>{elBox?.hide ? "Show" : "Hide"}</span>
            </button>
          )}
          <button
            type="button" aria-pressed={locked}
            onClick={() => (item ? ed.update(item.id, { lock: locked ? undefined : true }) : sel.kind === "el" && ed.updateEl(sel.id, { lock: locked ? undefined : true }))}
          >
            {locked ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}<span>{locked ? "Locked" : "Lock"}</span>
          </button>
          {item && (
            <button type="button" className="dangerbtn" onClick={() => ed.remove(item.id)}><Trash2 aria-hidden="true" /><span>Delete</span></button>
          )}
          <button type="button" onClick={() => ed.select(null)}><Check aria-hidden="true" /><span>Done</span></button>
        </div>
      )}
    </div>
  );
}
