"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { InviteData } from "@/components/InviteCard";
import EditTools, { type Sel } from "@/components/EditTools";
import { categoryOf, designBy, type Lang } from "@/lib/designs";
import {
  ELS, MAX_PHOTOS, SIZE_MAX, SIZE_MIN, cleanLayout, isEmptyLayout, isFree,
  type ElBox, type ElId, type Layout, type Photo, type PhotoShape,
} from "@/lib/layout";
import { shrinkImage } from "@/lib/shrink";

const FIELDS = ["n1", "n2", "occ", "date_text", "time_text", "venue", "msg", "design", "font"] as const;
type Text = Omit<InviteData, "layout">;
type Box = { x: number; y: number; w: number; h: number; cw: number; ch: number };
type Drag = {
  kind: "move" | "size"; sel: NonNullable<Sel>; pid: number; px: number; py: number; moved: boolean;
  card: DOMRect; node: HTMLElement; base: Layout; before: Layout; ox: number; oy: number; os: number; ow: number; cx: number; cy: number; d0: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const setEl = (l: Layout, id: ElId, patch: ElBox): Layout => ({ ...l, els: { ...l.els, [id]: { ...l.els[id], ...patch } } });
const setPhoto = (l: Layout, id: string, patch: Partial<Photo>): Layout => ({ ...l, photos: l.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.cw === b.cw && a.ch === b.ch);
// Measuring before paint keeps the outline glued to what it marks; on the server there is nothing to measure.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const pack = (l: Layout) => (isEmptyLayout(l) ? "" : JSON.stringify(l));

/**
 * Where every piece of text sits as the template lays it out right now, written into the layout.
 * The first time the host moves text the card switches to free placement from exactly here, so
 * nothing jumps. w is the width the text had to wrap in, as a share of the card.
 */
function freeze(card: HTMLElement, l: Layout): Layout {
  if (isFree(l)) return l;
  const cr = card.getBoundingClientRect();
  let out = l;
  for (const { id } of ELS) {
    const el = card.querySelector<HTMLElement>(`[data-el="${id}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    let w = 84;
    const p = el.parentElement;
    if (p) {
      const cs = getComputedStyle(p);
      w = ((p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / cr.width) * 100 + 0.5;
    }
    out = setEl(out, id, {
      x: r2(((r.left + r.width / 2 - cr.left) / cr.width) * 100),
      y: r2(((r.top + r.height / 2 - cr.top) / cr.height) * 100),
      w: r2(clamp(w, 15, 100)),
    });
  }
  return out;
}
type Api = {
  inv: Text; lang: Lang; layout: Layout; live: Sel; mode: "card" | "opening"; run: number;
  box: Box | null; guide: boolean; handle: { left: number; top: number } | null;
  wrapRef: React.RefObject<HTMLDivElement>;
  setMode(m: "card" | "opening"): void;
  play(): void;
  onCardDown(e: React.PointerEvent<HTMLDivElement>): void;
  onHandleDown(e: React.PointerEvent<HTMLButtonElement>): void;
  onKey(e: React.KeyboardEvent<HTMLDivElement>): void;
  tools: React.ComponentProps<typeof EditTools>;
};

const Ctx = createContext<Api | null>(null);

/** The editor's shared state, for the preview (LivePreview) and the tools (CardTools). */
export function useCardEditor(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCardEditor must be used inside <CardEditor>");
  return v;
}

/**
 * The card editor's state and behaviour, shared by the live preview and the tools. Follows every
 * keystroke in the invitation form, and lets the host drag text and photos on the card, resize them
 * with the gold dot or the sliders, and add their own photos, with undo. The arrangement travels with
 * the form in a hidden "layout" field (JSON, checked again on the server before saving).
 */
export default function CardEditor({
  formId, initial, initialLang, initialLayout = "", canUpload = false, loginHref, children,
}: {
  formId: string; initial: Text; initialLang: Lang; initialLayout?: string; canUpload?: boolean; loginHref?: string;
  children: React.ReactNode;
}) {
  const [inv, setInv] = useState<Text>(initial);
  const [lang, setLang] = useState<Lang>(initialLang);
  const [mode, setMode] = useState<"card" | "opening">("card");
  const [run, setRun] = useState(0);
  const [layout, setLayout] = useState<Layout>(() => cleanLayout(initialLayout));
  const [sel, setSel] = useState<Sel>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [guide, setGuide] = useState(false);
  const [busy, setBusy] = useState<"" | "photo" | "bg">("");
  const [err, setErr] = useState("");
  const [, setTick] = useState(0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const layoutRef = useRef(layout);
  const selRef = useRef(sel);
  // What the hidden field holds (it always follows the layout), to tell a restored draft from our own writes.
  const written = useRef(pack(layout));
  const drag = useRef<Drag | null>(null);
  const past = useRef<Layout[]>([]);
  const future = useRef<Layout[]>([]);
  const lastTag = useRef({ tag: "", at: 0 });
  selRef.current = sel;

  /** Shows a layout without recording it (used while dragging). */
  const show = useCallback((next: Layout) => {
    layoutRef.current = next;
    written.current = pack(next);
    setLayout(next);
  }, []);

  /**
   * Tells the form a change is final, so the kept draft saves it. The field itself follows the layout
   * on every render; it is set here too so listeners read the new value straight away.
   */
  const write = useCallback((next: Layout) => {
    const el = fieldRef.current;
    if (!el) return;
    el.value = pack(next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, []);

  /**
   * Records a change: shown, written to the form, undoable. Changes from the same slider within a
   * second are one undo step, so dragging a slider is not fifty of them.
   */
  const commit = useCallback((next: Layout, tag = "", before?: Layout) => {
    const now = Date.now();
    const prev = before ?? layoutRef.current;
    if (!tag || tag !== lastTag.current.tag || now - lastTag.current.at > 1000) {
      past.current = [...past.current.slice(-49), prev];
      future.current = [];
    }
    lastTag.current = { tag, at: now };
    show(next);
    write(next);
    setTick((t) => t + 1);
  }, [show, write]);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(layoutRef.current);
    lastTag.current = { tag: "", at: 0 };
    show(prev);
    write(prev);
    setTick((t) => t + 1);
  }, [show, write]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(layoutRef.current);
    lastTag.current = { tag: "", at: 0 };
    show(next);
    write(next);
    setTick((t) => t + 1);
  }, [show, write]);

  // A save brings the server's copy back: start a fresh undo history from it.
  useEffect(() => {
    past.current = [];
    future.current = [];
    setTick((t) => t + 1);
  }, [initialLayout]);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const read = () => {
      const fd = new FormData(form);
      const next = { ...initial };
      FIELDS.forEach((k) => (next[k] = String(fd.get(k) ?? "")));
      setInv(next);
      const l = String(fd.get("lang") ?? "en");
      setLang(l === "hi" || l === "mr" ? l : "en");
      // A restored draft puts its own arrangement into the hidden field.
      const raw = fieldRef.current?.value ?? "";
      if (raw !== written.current) {
        show(cleanLayout(raw));
        setSel(null);
      }
    };
    // A birthday template should not say "Wedding": unless the host has picked an occasion themselves,
    // switching to a template from another category switches the occasion to that template's own.
    let occChosen = false;
    const changed = (e: Event) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement | null;
      if (t?.name === "occ") occChosen = true;
      if (t?.name === "design" && !occChosen) {
        const occ = form.elements.namedItem("occ") as HTMLSelectElement | null;
        const next = designBy(t.value).c;
        if (occ && categoryOf(occ.value) !== categoryOf(next)) occ.value = next;
      }
      read();
    };
    form.addEventListener("input", read);
    form.addEventListener("change", changed);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", changed);
    };
  }, [formId, initial, show]);

  // Text pieces on the card now; a selection whose text was emptied goes away.
  const present = ELS.map((e) => e.id).filter((id) =>
    id === "when" ? Boolean(inv.date_text || inv.time_text) : id === "venue" ? Boolean(inv.venue) : id === "msg" ? Boolean(inv.msg) : true);
  const live: Sel =
    sel?.kind === "el" ? (present.includes(sel.id) ? sel : null) : sel?.kind === "photo" ? (layout.photos.some((p) => p.id === sel.id) ? sel : null) : null;

  // ---------------------------------------------------------------- the selection outline and its handle
  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    const s = selRef.current;
    const el = wrap && s ? wrap.querySelector<HTMLElement>(s.kind === "el" ? `[data-el="${s.id}"]` : `[data-photo="${s.id}"]`) : null;
    if (!wrap || !el) {
      setBox((b) => (b === null ? b : null));
      return;
    }
    const wr = wrap.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const next = {
      x: Math.round(r.left - wr.left), y: Math.round(r.top - wr.top), w: Math.round(r.width), h: Math.round(r.height),
      cw: wrap.clientWidth, ch: wrap.clientHeight,
    };
    setBox((b) => (sameBox(b, next) ? b : next));
  }, []);
  useIsoLayoutEffect(() => measure());
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    document.fonts?.addEventListener?.("loadingdone", measure);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, [measure, mode]);

  // ---------------------------------------------------------------- dragging on the card
  const cardEl = () => wrapRef.current?.querySelector<HTMLElement>(".gcard") ?? null;

  const onMove = useCallback((ev: PointerEvent) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.pid) return;
    // The pointer measured against the card where it is now, so what is dragged stays under the pointer
    // even if the page scrolls during the drag.
    const now = d.node.isConnected ? d.node.getBoundingClientRect() : d.card;
    const x0 = ev.clientX - (now.left - d.card.left);
    const y0 = ev.clientY - (now.top - d.card.top);
    const dx = x0 - d.px;
    const dy = y0 - d.py;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      d.moved = true;
    }
    ev.preventDefault();
    if (d.kind === "move") {
      let x = clamp(d.ox + (dx / d.card.width) * 100, 0, 100);
      const y = clamp(d.oy + (dy / d.card.height) * 100, 0, 100);
      const snap = Math.abs(x - 50) < 1.6;
      if (snap) x = 50;
      setGuide(snap);
      show(d.sel.kind === "el" ? setEl(d.base, d.sel.id, { x: r2(x), y: r2(y) }) : setPhoto(d.base, d.sel.id, { x: r2(x), y: r2(y) }));
    } else {
      const k = Math.hypot(x0 - d.cx, y0 - d.cy) / d.d0;
      show(d.sel.kind === "el"
        ? setEl(d.base, d.sel.id, { s: r2(clamp(d.os * k, SIZE_MIN, SIZE_MAX)) })
        : setPhoto(d.base, d.sel.id, { w: r2(clamp(d.ow * k, 10, 100)) }));
    }
  }, [show]);

  const onUp = useCallback((ev: PointerEvent) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.pid) return;
    drag.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    setGuide(false);
    if (d.moved) commit(layoutRef.current, "", d.before);
  }, [commit, onMove]);

  // Both handlers keep their identity for the component's life, so this runs only when it goes away.
  useEffect(() => () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
  }, [onMove, onUp]);

  const begin = (kind: Drag["kind"], s: NonNullable<Sel>, e: React.PointerEvent, target: HTMLElement) => {
    const card = cardEl();
    if (!card) return;
    const cur = layoutRef.current;
    const base = kind === "move" && s.kind === "el" ? freeze(card, cur) : cur;
    const r = target.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const ph = s.kind === "photo" ? base.photos.find((p) => p.id === s.id) : undefined;
    const b = s.kind === "el" ? base.els[s.id] : undefined;
    drag.current = {
      kind, sel: s, pid: e.pointerId, px: e.clientX, py: e.clientY, moved: false, card: card.getBoundingClientRect(), node: card, base, before: cur,
      ox: ph?.x ?? b?.x ?? 50, oy: ph?.y ?? b?.y ?? 50, os: b?.s ?? 1, ow: ph?.w ?? 56,
      cx, cy, d0: Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy)),
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const onCardDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-el],[data-photo]");
    if (!t || !wrapRef.current?.contains(t)) {
      setSel(null);
      return;
    }
    const s: NonNullable<Sel> = t.dataset.el ? { kind: "el", id: t.dataset.el as ElId } : { kind: "photo", id: t.dataset.photo! };
    e.preventDefault();
    setSel(s);
    setErr("");
    wrapRef.current.focus({ preventScroll: true });
    begin("move", s, e, t);
  };

  const onHandleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const s = live;
    const wrap = wrapRef.current;
    const t = s && wrap ? wrap.querySelector<HTMLElement>(s.kind === "el" ? `[data-el="${s.id}"]` : `[data-photo="${s.id}"]`) : null;
    if (!s || !t) return;
    e.preventDefault();
    e.stopPropagation();
    begin("size", s, e, t);
  };

  // ---------------------------------------------------------------- precise controls (toolbar and keys)
  /** Applies a change to the selected item; text switches to free placement first when it is moved. */
  const change = (fn: (l: Layout, s: NonNullable<Sel>) => Layout, tag = "", needFree = false) => {
    const s = live;
    if (!s) return;
    let base = layoutRef.current;
    if (needFree && s.kind === "el") {
      const card = cardEl();
      if (card) base = freeze(card, base);
    }
    commit(fn(base, s), tag);
  };

  const nudge = (dx: number, dy: number) =>
    change((l, s) => {
      if (s.kind === "photo") {
        const p = l.photos.find((x) => x.id === s.id)!;
        return setPhoto(l, s.id, { x: r2(clamp(p.x + dx, 0, 100)), y: r2(clamp(p.y + dy, 0, 100)) });
      }
      const b = l.els[s.id] ?? {};
      return setEl(l, s.id, { x: r2(clamp((b.x ?? 50) + dx, 0, 100)), y: r2(clamp((b.y ?? 50) + dy, 0, 100)) });
    }, "nudge", true);

  const resize = (v: number, tag = "size") =>
    change((l, s) => (s.kind === "el" ? setEl(l, s.id, { s: r2(clamp(v, SIZE_MIN, SIZE_MAX)) }) : setPhoto(l, s.id, { w: r2(clamp(v, 10, 100)) })), tag);

  const grow = (dir: 1 | -1) => {
    const s = live;
    if (!s) return;
    const l = layoutRef.current;
    if (s.kind === "el") resize((l.els[s.id]?.s ?? 1) + dir * 0.1, "grow");
    else resize((l.photos.find((p) => p.id === s.id)?.w ?? 56) + dir * 4, "grow");
  };

  const removePhoto = () => {
    const s = live;
    if (s?.kind !== "photo") return;
    commit({ ...layoutRef.current, photos: layoutRef.current.photos.filter((p) => p.id !== s.id) });
    setSel(null);
  };

  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (!live) return;
    const step = e.shiftKey ? 5 : 1;
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (arrows[e.key]) {
      e.preventDefault();
      nudge(...arrows[e.key]);
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      grow(1);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      grow(-1);
    } else if ((e.key === "Delete" || e.key === "Backspace") && live.kind === "photo") {
      e.preventDefault();
      removePhoto();
    } else if (e.key === "Escape") {
      setSel(null);
    }
  };

  // ---------------------------------------------------------------- photos
  const upload = async (file: File, kind: "photo" | "bg") => {
    setErr("");
    if (kind === "photo" && layoutRef.current.photos.length >= MAX_PHOTOS) {
      setErr(`A card can have up to ${MAX_PHOTOS} photos.`);
      return;
    }
    setBusy(kind);
    try {
      const blob = await shrinkImage(file, kind === "bg" ? 1600 : 1200);
      const fd = new FormData();
      fd.append("file", blob, "photo");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !j.url) throw new Error(j.error || "The photo could not be added. Please try again.");
      const l = layoutRef.current;
      if (kind === "bg") {
        commit({ ...l, bg: j.url });
      } else {
        const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
        const photo: Photo = { id, src: j.url, x: 50, y: 30, w: 44, shape: "round", front: false };
        commit({ ...l, photos: [...l.photos, photo] });
        setMode("card");
        setSel({ kind: "photo", id });
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The photo could not be added. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const free = isFree(layout);
  const play = () => {
    setSel(null);
    setMode("opening");
    setRun((r) => r + 1);
  };
  const handle = live && box && mode === "card" ? { left: clamp(box.x + box.w, 12, box.cw - 12), top: clamp(box.y + box.h, 12, box.ch - 12) } : null;

  const select = (s: Sel) => {
    if (s) setMode("card");
    setSel(s);
    setErr("");
  };

  const api: Api = {
    inv, lang, layout, live: mode === "card" ? live : null, mode, run, box, guide, handle, wrapRef,
    setMode, play, onCardDown, onHandleDown, onKey,
    tools: {
      layout, sel: live, present, free,
      canUndo: past.current.length > 0, canRedo: future.current.length > 0,
      canUpload, loginHref, busy, err,
      onSelect: select,
      onSize: (v) => resize(v),
      onWidth: (v) => change((l, s) => (s.kind === "el" ? setEl(l, s.id, { w: r2(clamp(v, 15, 100)) }) : l), "width", true),
      onNudge: nudge,
      onCentre: () => change((l, s) => (s.kind === "el" ? setEl(l, s.id, { x: 50 }) : setPhoto(l, s.id, { x: 50 })), "", true),
      onShape: (shape: PhotoShape) => change((l, s) => (s.kind === "photo" ? setPhoto(l, s.id, { shape }) : l)),
      onFront: (front) => change((l, s) => (s.kind === "photo" ? setPhoto(l, s.id, { front }) : l)),
      onRemovePhoto: removePhoto,
      onDim: (v) => commit({ ...layoutRef.current, dim: clamp(Math.round(v), 0, 80) }, "dim"),
      onRemoveBg: () => commit({ ...layoutRef.current, bg: "" }),
      onReset: () => {
        if (window.confirm("Put all the text back where the template has it, at its own size?")) commit({ ...layoutRef.current, els: {} });
      },
      onUndo: undo,
      onRedo: redo,
      onFile: upload,
    },
  };

  return (
    <Ctx.Provider value={api}>
      {/* Controlled: React would otherwise reset a hidden field's value to its default on every render. */}
      <input type="hidden" name="layout" ref={fieldRef} value={pack(layout)} />
      {children}
    </Ctx.Provider>
  );
}
