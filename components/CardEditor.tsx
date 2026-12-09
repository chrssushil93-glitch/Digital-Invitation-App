"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { InviteData } from "@/components/InviteCard";
import { categoryOf, designBy, sampleDates, sampleFor, type Lang } from "@/lib/designs";
import {
  ELS, MAX_ITEMS, MAX_PHOTOS, SIZE_MAX, SIZE_MIN, TEXT_MAX, TEXT_MIN, cleanLayout, isEmptyLayout, isFree, photoItems,
  type ElBox, type ElId, type Item, type Layout,
} from "@/lib/layout";
import { shrinkImage } from "@/lib/shrink";

const FIELDS = ["n1", "n2", "occ", "date_text", "time_text", "venue", "msg", "design", "font"] as const;
export type Text = Omit<InviteData, "layout">;
export type Sel = { kind: "el"; id: ElId } | { kind: "item"; id: string } | null;
/** The selection's frame, in CSS pixels from the card's top left corner: centre, unrotated size, rotation. */
export type Frame = { cx: number; cy: number; w: number; h: number; r: number };
export type Handle = "nw" | "ne" | "sw" | "se" | "e" | "w" | "n" | "s" | "rot";
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** An element to add: everything but its id, and its place unless given. */
export type NewItem = DistOmit<Item, "id" | "x" | "y"> & { x?: number; y?: number };

type Drag = {
  kind: "move" | Handle; sel: NonNullable<Sel>; pid: number; px: number; py: number; moved: boolean;
  card: DOMRect; node: HTMLElement; base: Layout; before: Layout;
  x0: number; y0: number; w0: number; s0: number; r0: number; h0: number;
  pw: number; ph: number; cx: number; cy: number; a0: number; d0: number;
  targets: { x: number[]; y: number[] }; hw: number; hh: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const setEl = (l: Layout, id: ElId, patch: ElBox): Layout => ({ ...l, els: { ...l.els, [id]: { ...l.els[id], ...patch } } });
const setItem = (l: Layout, id: string, patch: Partial<Item>): Layout =>
  ({ ...l, items: l.items.map((it) => (it.id === id ? ({ ...it, ...patch } as Item) : it)) });
const sameFrame = (a: Frame | null, b: Frame | null) =>
  a === b || (!!a && !!b && a.cx === b.cx && a.cy === b.cy && a.w === b.w && a.h === b.h && a.r === b.r);
const sameSel = (a: Sel, b: Sel) => a === b || (!!a && !!b && a.kind === b.kind && a.id === b.id);
// Measuring before paint keeps the frame glued to what it marks; on the server there is nothing to measure.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const pack = (l: Layout) => (isEmptyLayout(l) ? "" : JSON.stringify(l));
const newId = () => `e${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
const selOf = (n: HTMLElement): NonNullable<Sel> =>
  n.dataset.item ? { kind: "item", id: n.dataset.item } : { kind: "el", id: n.dataset.el as ElId };
const nodeSel = (sel: NonNullable<Sel>) => (sel.kind === "item" ? `[data-item="${sel.id}"]` : `[data-el="${sel.id}"]`);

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

/** The nearest line an element's left, centre or right (or top, middle, bottom) can snap to, within tol. */
function snapAxis(pos: number, half: number, lines: number[], tol: number): { v: number; line: number | null } {
  let best = { d: tol, v: pos, line: null as number | null };
  for (const t of lines) {
    for (const off of [-half, 0, half]) {
      const d = Math.abs(pos + off - t);
      if (d < best.d) best = { d, v: t - off, line: t };
    }
  }
  return { v: best.v, line: best.line };
}

export type Api = {
  formId: string; inv: Text; lang: Lang; layout: Layout; sel: Sel; item: Item | undefined; elBox: ElBox | undefined;
  frame: Frame | null; guides: { x: number[]; y: number[] }; angle: number | null; free: boolean; present: ElId[];
  zoom: number; playKey: number; playing: boolean; canUndo: boolean; canRedo: boolean;
  canUpload: boolean; loginHref?: string; busy: "" | "photo" | "bg" | "replace"; err: string;
  cardRef: React.RefObject<HTMLDivElement>;
  select(s: Sel): void;
  setZoom(z: number): void;
  play(): void;
  stop(): void;
  undo(): void;
  redo(): void;
  add(it: NewItem): void;
  update(id: string, patch: Partial<Item>, tag?: string): void;
  updateEl(id: ElId, patch: ElBox, tag?: string, needFree?: boolean): void;
  remove(id: string): void;
  duplicate(id: string): void;
  restack(id: string, dir: 1 | -1): void;
  setFront(id: string, front: boolean): void;
  centre(axis: "x" | "y"): void;
  nudge(dx: number, dy: number): void;
  grow(dir: 1 | -1): void;
  setBackground(patch: Partial<Pick<Layout, "bg" | "dim" | "paper">>, tag?: string): void;
  resetText(): void;
  upload(file: File, kind: "photo" | "bg" | "replace"): Promise<void>;
  setErr(e: string): void;
  setField(name: string, value: string): void;
  onCanvasDown(e: React.PointerEvent<HTMLElement>): void;
  onHandleDown(e: React.PointerEvent<HTMLElement>, h: Handle): void;
  onKey(e: React.KeyboardEvent<HTMLElement>): void;
};

const Ctx = createContext<Api | null>(null);

/** The editor's shared state, for the canvas, the panels, the inspector and the previews. */
export function useCardEditor(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCardEditor must be used inside <CardEditor>");
  return v;
}

/**
 * The card editor's state and behaviour, shared by every step of the editor. Follows every keystroke in
 * the invitation form; lets the host add text, ornaments, stickers, icons, shapes and photos, move,
 * resize and rotate them on the card with snapping guides, lock, hide, restack and animate them, and
 * change the background, with undo. The design layer travels with the form in a hidden "layout" field
 * (JSON, checked again on the server before saving).
 */
export default function CardEditor({
  formId, initial, initialLang, initialLayout = "", offered, canUpload = false, loginHref, children,
}: {
  formId: string; initial: Text; initialLang: Lang; initialLayout?: string;
  /** The templates the host may pick, for switching template when the occasion changes. */
  offered: { n: string; c: string }[];
  canUpload?: boolean; loginHref?: string; children: React.ReactNode;
}) {
  const [inv, setInv] = useState<Text>(initial);
  const [lang, setLang] = useState<Lang>(initialLang);
  const [layout, setLayout] = useState<Layout>(() => cleanLayout(initialLayout));
  const [sel, setSel] = useState<Sel>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [guides, setGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const [angle, setAngle] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [playKey, setPlayKey] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<"" | "photo" | "bg" | "replace">("");
  const [err, setErr] = useState("");
  const [, setTick] = useState(0);

  const cardRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const layoutRef = useRef(layout);
  const selRef = useRef(sel);
  const written = useRef(pack(layout));
  const drag = useRef<Drag | null>(null);
  const past = useRef<Layout[]>([]);
  const future = useRef<Layout[]>([]);
  const lastTag = useRef({ tag: "", at: 0 });
  const offeredRef = useRef(offered);
  offeredRef.current = offered;
  selRef.current = sel;

  // ---------------------------------------------------------------- recording changes
  /** Shows a layout without recording it (used while dragging). */
  const show = useCallback((next: Layout) => {
    layoutRef.current = next;
    written.current = pack(next);
    setLayout(next);
  }, []);

  /** Tells the form a change is final, so the kept draft and the save bar see it. */
  const write = useCallback((next: Layout) => {
    const el = fieldRef.current;
    if (!el) return;
    el.value = pack(next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, []);

  /** Records a change: shown, written, undoable. Changes with the same tag within a second are one step. */
  const commit = useCallback((next: Layout, tag = "", before?: Layout) => {
    const now = Date.now();
    const prev = before ?? layoutRef.current;
    if (!tag || tag !== lastTag.current.tag || now - lastTag.current.at > 1000) {
      past.current = [...past.current.slice(-79), prev];
      future.current = [];
    }
    lastTag.current = { tag, at: now };
    show(next);
    write(next);
    setTick((t) => t + 1);
  }, [show, write]);

  const step = useCallback((from: React.MutableRefObject<Layout[]>, to: React.MutableRefObject<Layout[]>) => {
    const l = from.current.pop();
    if (!l) return;
    to.current.push(layoutRef.current);
    lastTag.current = { tag: "", at: 0 };
    show(l);
    write(l);
    setTick((t) => t + 1);
  }, [show, write]);
  const undo = useCallback(() => step(past, future), [step]);
  const redo = useCallback(() => step(future, past), [step]);

  // A save brings the server's copy back: start a fresh undo history from it.
  useEffect(() => {
    past.current = [];
    future.current = [];
    setTick((t) => t + 1);
  }, [initialLayout]);

  // ---------------------------------------------------------------- following the form
  const setField = useCallback((name: string, value: string) => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    const el = form?.elements.namedItem(name);
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      if (el.value === value) return;
      el.value = value;
      // marked as the host's own edit (the save bar ignores other untrusted events)
      el.dispatchEvent(new CustomEvent("input", { bubbles: true, detail: { edit: true } }));
    }
  }, [formId]);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let lastOcc = String(new FormData(form).get("occ") ?? initial.occ);
    let lastLang = String(new FormData(form).get("lang") ?? "en") as Lang;
    // An occasion the host picked themselves stays when they pick a template of another category.
    let occChosen = false;
    const read = () => {
      const fd = new FormData(form);
      const next = { ...initial };
      FIELDS.forEach((k) => (next[k] = String(fd.get(k) ?? "")));
      // Only a change to the card's own fields updates it. Typing in any other field of the form (a
      // function's venue, say) must not re-render here: the browser would run that render before React
      // sees the keystroke, and a controlled field would be put back to what it was.
      setInv((cur) => (FIELDS.every((k) => cur[k] === next[k]) ? cur : next));
      const l = String(fd.get("lang") ?? "en");
      setLang(l === "hi" || l === "mr" ? l : "en");
      // A restored draft puts its own design layer into the hidden field.
      const raw = fieldRef.current?.value ?? "";
      if (raw !== written.current) {
        show(cleanLayout(raw));
        setSel(null);
      }
      return fd;
    };
    const changed = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      const fd = new FormData(form);
      const occ = String(fd.get("occ") ?? "");
      const design = String(fd.get("design") ?? "");
      const rl = String(fd.get("lang") ?? "en");
      const l: Lang = rl === "hi" || rl === "mr" ? rl : "en";
      // Picked by the host, not set by the editor (a template's category below, or a restored draft).
      if (t?.name === "occ" && e.isTrusted) occChosen = true;
      if (t?.name === "occ" && occ !== lastOcc) {
        // Sample wording follows the occasion until the host has written their own.
        const was = sampleFor(lastOcc, l);
        const now = sampleFor(occ, l);
        const keys = ["n1", "n2", "time_text", "venue", "msg"] as const;
        if (keys.every((k) => String(fd.get(k) ?? "") === was[k])) keys.forEach((k) => setField(k, now[k]));
        // A birthday should not keep a wedding template: switch to the first one for the new occasion.
        if (categoryOf(designBy(design).c) !== categoryOf(occ)) {
          const first = offeredRef.current.find((d) => categoryOf(d.c) === categoryOf(occ));
          if (first) setField("design", first.n);
        }
      }
      if (t?.name === "design" && !occChosen) {
        // ...and a birthday template should not say "Wedding", unless the host picked that occasion.
        const dc = designBy(design).c;
        if (categoryOf(occ) !== categoryOf(dc)) {
          const radio = form.querySelector<HTMLInputElement>(`input[name="occ"][value="${dc}"]`);
          if (radio) {
            radio.checked = true;
            radio.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
      }
      if (t?.name === "lang" && l !== lastLang) {
        // Sample wording, and the sample date, switch language with the invitation until the host has written their own.
        const was = sampleFor(occ, lastLang);
        const now = sampleFor(occ, l);
        const keys = ["n1", "n2", "time_text", "venue", "msg"] as const;
        if (keys.every((k) => String(fd.get(k) ?? "") === was[k])) keys.forEach((k) => setField(k, now[k]));
        const dates = sampleDates();
        if (String(fd.get("date_text") ?? "") === dates[lastLang]) setField("date_text", dates[l]);
      }
      lastOcc = String(new FormData(form).get("occ") ?? lastOcc);
      const nl = String(new FormData(form).get("lang") ?? lastLang);
      lastLang = nl === "hi" || nl === "mr" ? nl : "en";
      read();
    };
    form.addEventListener("input", read);
    form.addEventListener("change", changed);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", changed);
    };
  }, [formId, initial, show, setField]);

  // Pieces of text on the card now: an empty venue or message has nothing to show.
  const present = ELS.map((e) => e.id).filter((id) =>
    id === "when" ? Boolean(inv.date_text || inv.time_text) : id === "venue" ? Boolean(inv.venue) : id === "msg" ? Boolean(inv.msg) : true);
  const item = sel?.kind === "item" ? layout.items.find((x) => x.id === sel.id) : undefined;
  const live: Sel = sel?.kind === "el" ? (present.includes(sel.id) ? sel : null) : item ? sel : null;
  const elBox = live?.kind === "el" ? layout.els[live.id] : undefined;
  const free = isFree(layout);

  // ---------------------------------------------------------------- the selection's frame
  const cardEl = () => cardRef.current?.querySelector<HTMLElement>(".gcard") ?? null;
  const measure = useCallback(() => {
    const wrap = cardRef.current;
    const s = selRef.current;
    const n = wrap && s ? wrap.querySelector<HTMLElement>(nodeSel(s)) : null;
    if (!wrap || !n) {
      setFrame((f) => (f === null ? f : null));
      return;
    }
    const wr = wrap.getBoundingClientRect();
    const r = n.getBoundingClientRect();
    const it = s?.kind === "item" ? layoutRef.current.items.find((x) => x.id === s.id) : undefined;
    // Placed elements keep their own size under rotation; the frame turns with them.
    const next: Frame = {
      cx: Math.round(r.left + r.width / 2 - wr.left), cy: Math.round(r.top + r.height / 2 - wr.top),
      w: Math.round(it ? n.offsetWidth : r.width), h: Math.round(it ? n.offsetHeight : r.height), r: it?.r ?? 0,
    };
    setFrame((f) => (sameFrame(f, next) ? f : next));
  }, []);
  useIsoLayoutEffect(() => measure());
  useEffect(() => {
    const wrap = cardRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    document.fonts?.addEventListener?.("loadingdone", measure);
    // pictures arriving change nothing's place, but a photo's height is known only once it loads
    wrap.addEventListener("load", measure, true);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", measure);
      wrap.removeEventListener("load", measure, true);
    };
  }, [measure]);

  // ---------------------------------------------------------------- dragging on the card
  const onMove = useCallback((ev: PointerEvent) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.pid) return;
    // The pointer measured against the card where it was at the start, so what is dragged stays under
    // the pointer even if the page scrolls during the drag.
    const now = d.node.isConnected ? d.node.getBoundingClientRect() : d.card;
    const X = ev.clientX - (now.left - d.card.left);
    const Y = ev.clientY - (now.top - d.card.top);
    const dx = X - d.px;
    const dy = Y - d.py;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      d.moved = true;
    }
    ev.preventDefault();
    const W = d.card.width;
    const H = d.card.height;
    const s = d.sel;
    const it = s.kind === "item" ? d.base.items.find((x) => x.id === s.id) : undefined;

    if (d.kind === "move") {
      let x = clamp(d.x0 + (dx / W) * 100, 0, 100);
      let y = clamp(d.y0 + (dy / H) * 100, 0, 100);
      const g = { x: [] as number[], y: [] as number[] };
      if (!ev.altKey) {
        const sx = snapAxis(x, d.hw, d.targets.x, (6 / W) * 100);
        const sy = snapAxis(y, d.hh, d.targets.y, (6 / H) * 100);
        if (sx.line !== null) {
          x = sx.v;
          g.x.push(sx.line);
        }
        if (sy.line !== null) {
          y = sy.v;
          g.y.push(sy.line);
        }
      }
      setGuides(g);
      const p = { x: r2(clamp(x, 0, 100)), y: r2(clamp(y, 0, 100)) };
      show(s.kind === "el" ? setEl(d.base, s.id, p) : setItem(d.base, s.id, p));
      return;
    }

    if (d.kind === "rot") {
      const a = (Math.atan2(Y - d.cy, X - d.cx) * 180) / Math.PI;
      let r = d.r0 + (a - d.a0);
      r = ((((r + 180) % 360) + 360) % 360) - 180;
      const stepDeg = ev.shiftKey ? 15 : 45;
      const near = Math.round(r / stepDeg) * stepDeg;
      if (ev.shiftKey || Math.abs(r - near) < 3) r = near;
      r = Math.round(r === -180 ? 180 : r);
      setAngle(r);
      if (s.kind === "item") show(setItem(d.base, s.id, { r: r || undefined }));
      return;
    }

    if (d.kind === "nw" || d.kind === "ne" || d.kind === "sw" || d.kind === "se") {
      const k = Math.hypot(X - d.cx, Y - d.cy) / d.d0;
      if (s.kind === "el") {
        const patch: ElBox = { s: r2(clamp(d.s0 * k, SIZE_MIN, SIZE_MAX)) };
        if (d.base.els[s.id]?.x !== undefined) patch.w = r2(clamp(d.w0 * k, 15, 100));
        show(setEl(d.base, s.id, patch));
      } else if (it?.t === "text") {
        show(setItem(d.base, s.id, { s: r2(clamp(d.s0 * k, TEXT_MIN, TEXT_MAX)), w: r2(clamp(d.w0 * k, 4, 100)) }));
      } else {
        show(setItem(d.base, s.id, { w: r2(clamp(d.w0 * k, 2, 100)) }));
      }
      return;
    }

    // a side: along the element's own axis, the opposite side stays where it is
    const rr = (d.r0 * Math.PI) / 180;
    const lx = dx * Math.cos(rr) + dy * Math.sin(rr);
    const ly = -dx * Math.sin(rr) + dy * Math.cos(rr);
    const horiz = d.kind === "e" || d.kind === "w";
    const sign = d.kind === "e" || d.kind === "s" ? 1 : -1;
    const along = horiz ? lx : ly;
    const size0 = horiz ? d.pw : d.ph;
    const minPx = horiz ? (s.kind === "el" ? W * 0.15 : W * 0.02) : 4;
    const maxPx = horiz ? W : H * 1.5;
    const grown = clamp(size0 + sign * along, minPx, maxPx) - size0;
    const shift = (sign * grown) / 2;
    const sxp = horiz ? Math.cos(rr) * shift : -Math.sin(rr) * shift;
    const syp = horiz ? Math.sin(rr) * shift : Math.cos(rr) * shift;
    const pos = { x: r2(clamp(d.x0 + (sxp / W) * 100, 0, 100)), y: r2(clamp(d.y0 + (syp / H) * 100, 0, 100)) };
    if (s.kind === "el") {
      show(setEl(d.base, s.id, { ...pos, w: r2(clamp(((d.pw + grown) / W) * 100, 15, 100)) }));
    } else if (it?.t === "shape" && it.k !== "line") {
      if (horiz) show(setItem(d.base, s.id, { ...pos, w: r2(((d.pw + grown) / W) * 100), h: r2(clamp(d.ph / (d.pw + grown), 0.05, 4)) }));
      else show(setItem(d.base, s.id, { ...pos, h: r2(clamp((d.ph + grown) / d.pw, 0.05, 4)) }));
    } else if (horiz) {
      show(setItem(d.base, s.id, { ...pos, w: r2(((d.pw + grown) / W) * 100) }));
    }
  }, [show]);

  const onUp = useCallback((ev: PointerEvent) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.pid) return;
    drag.current = null;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    setGuides({ x: [], y: [] });
    setAngle(null);
    if (d.moved) commit(layoutRef.current, "", d.before);
  }, [commit, onMove]);

  useEffect(() => () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
  }, [onMove, onUp]);

  /** What a drag can snap to: the card's edges and centre lines, and every other element's edges and centre. */
  const snapTargets = (card: HTMLElement, cr: DOMRect, skip: HTMLElement | null) => {
    const t = { x: [0, 50, 100], y: [0, 50, 100] };
    card.querySelectorAll<HTMLElement>("[data-item],[data-el]").forEach((n) => {
      if (n === skip || n.contains(skip) || skip?.contains(n)) return;
      const r = n.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const l = ((r.left - cr.left) / cr.width) * 100;
      const w = (r.width / cr.width) * 100;
      const top = ((r.top - cr.top) / cr.height) * 100;
      const h = (r.height / cr.height) * 100;
      t.x.push(l, l + w / 2, l + w);
      t.y.push(top, top + h / 2, top + h);
    });
    return t;
  };

  const begin = (kind: Drag["kind"], s: NonNullable<Sel>, e: React.PointerEvent) => {
    const card = cardEl();
    const wrap = cardRef.current;
    if (!card || !wrap) return;
    const cur = layoutRef.current;
    // Moving a piece of text switches all of them to free placement, from where they are now.
    const base = s.kind === "el" && kind !== "nw" && kind !== "ne" && kind !== "sw" && kind !== "se" ? freeze(card, cur) : cur;
    const node = wrap.querySelector<HTMLElement>(nodeSel(s));
    if (!node) return;
    const cr = card.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const it = s.kind === "item" ? base.items.find((x) => x.id === s.id) : undefined;
    const b = s.kind === "el" ? base.els[s.id] : undefined;
    drag.current = {
      kind, sel: s, pid: e.pointerId, px: e.clientX, py: e.clientY, moved: false, card: cr, node: card, base, before: cur,
      x0: it?.x ?? b?.x ?? ((cx - cr.left) / cr.width) * 100, y0: it?.y ?? b?.y ?? ((cy - cr.top) / cr.height) * 100,
      w0: it?.w ?? b?.w ?? 84, s0: it?.t === "text" ? it.s : b?.s ?? 1, r0: it?.r ?? 0, h0: it?.t === "shape" ? it.h : 1,
      pw: it ? node.offsetWidth : r.width, ph: it ? node.offsetHeight : r.height, cx, cy,
      a0: (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI,
      d0: Math.max(12, Math.hypot(e.clientX - cx, e.clientY - cy)),
      targets: kind === "move" ? snapTargets(card, cr, node) : { x: [], y: [] },
      hw: ((r.width / cr.width) * 100) / 2, hh: ((r.height / cr.height) * 100) / 2,
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (playing) setPlaying(false);
    const wrap = cardRef.current;
    if (!wrap) return;
    // Everything under the pointer, top first.
    const stack: NonNullable<Sel>[] = [];
    for (const n of document.elementsFromPoint(e.clientX, e.clientY)) {
      const hit = (n as HTMLElement).closest?.<HTMLElement>("[data-item],[data-el]");
      if (!hit || !wrap.contains(hit)) continue;
      const s = selOf(hit);
      if (!stack.some((x) => sameSel(x, s))) stack.push(s);
    }
    if (!stack.length) {
      setSel(null);
      return;
    }
    const cur = selRef.current;
    const i = stack.findIndex((x) => sameSel(x, cur));
    // Pressing on what is picked keeps it, even under something else, so it can be dragged; with Alt (or
    // Ctrl / ⌘) held, each click picks the next thing down at that spot.
    const dig = e.altKey || e.ctrlKey || e.metaKey;
    const s = i >= 0 ? stack[dig ? (i + 1) % stack.length : i] : stack[0];
    e.preventDefault();
    setSel(s);
    setErr("");
    wrap.focus({ preventScroll: true });
    const l = layoutRef.current;
    const locked = s.kind === "item" ? l.items.find((x) => x.id === s.id)?.lock : l.els[s.id]?.lock;
    if (!locked && !dig) begin("move", s, e);
  };

  const onHandleDown = (e: React.PointerEvent<HTMLElement>, h: Handle) => {
    const s = selRef.current;
    if (!s) return;
    e.preventDefault();
    e.stopPropagation();
    begin(h, s, e);
  };

  // ---------------------------------------------------------------- precise changes (panels, inspector, keys)
  const update = (id: string, patch: Partial<Item>, tag = "") => commit(setItem(layoutRef.current, id, patch), tag ? `${tag}:${id}` : "");

  const updateEl = (id: ElId, patch: ElBox, tag = "", needFree = false) => {
    let base = layoutRef.current;
    if (needFree) {
      const card = cardEl();
      if (card) base = freeze(card, base);
    }
    const next = setEl(base, id, patch);
    // a piece back to the template's own everything takes no room in the layout
    const box = Object.fromEntries(Object.entries(next.els[id] ?? {}).filter(([, v]) => v !== undefined && v !== false)) as ElBox;
    const els = { ...next.els };
    if (Object.keys(box).length) els[id] = box;
    else delete els[id];
    commit({ ...next, els }, tag ? `${tag}:${id}` : "");
  };

  const add = (n: NewItem) => {
    const l = layoutRef.current;
    if (l.items.length >= MAX_ITEMS) {
      setErr(`A card can hold up to ${MAX_ITEMS} added elements. Remove one to add another.`);
      return;
    }
    if (n.t === "photo" && photoItems(l).length >= MAX_PHOTOS) {
      setErr(`A card can have up to ${MAX_PHOTOS} photos.`);
      return;
    }
    // New things land in the middle, a little apart from others that landed there before.
    let x = n.x ?? 50;
    let y = n.y ?? 45;
    while (n.x === undefined && l.items.some((it) => Math.abs(it.x - x) < 1 && Math.abs(it.y - y) < 1)) {
      x = clamp(x + 4, 0, 100);
      y = clamp(y + 4, 0, 100);
    }
    const id = newId();
    commit({ ...l, items: [...l.items, { ...n, id, x, y } as Item] });
    setErr("");
    setSel({ kind: "item", id });
  };

  const remove = (id: string) => {
    commit({ ...layoutRef.current, items: layoutRef.current.items.filter((x) => x.id !== id) });
    setSel(null);
  };

  const duplicate = (id: string) => {
    const l = layoutRef.current;
    const it = l.items.find((x) => x.id === id);
    if (!it) return;
    if (l.items.length >= MAX_ITEMS || (it.t === "photo" && photoItems(l).length >= MAX_PHOTOS)) {
      setErr(it.t === "photo" ? `A card can have up to ${MAX_PHOTOS} photos.` : `A card can hold up to ${MAX_ITEMS} added elements.`);
      return;
    }
    const copy = { ...it, id: newId(), x: clamp(it.x + 3, 0, 100), y: clamp(it.y + 3, 0, 100), lock: undefined } as Item;
    const at = l.items.indexOf(it) + 1;
    commit({ ...l, items: [...l.items.slice(0, at), copy, ...l.items.slice(at)] });
    setSel({ kind: "item", id: copy.id });
  };

  /** One step towards the front (1) or the back (-1) among the elements on the same side of the text. */
  const restack = (id: string, dir: 1 | -1) => {
    const l = layoutRef.current;
    const i = l.items.findIndex((x) => x.id === id);
    if (i < 0) return;
    const side = !!l.items[i].front;
    let j = i + dir;
    while (j >= 0 && j < l.items.length && !!l.items[j].front !== side) j += dir;
    if (j < 0 || j >= l.items.length) return;
    const items = [...l.items];
    [items[i], items[j]] = [items[j], items[i]];
    commit({ ...l, items });
  };

  const setFront = (id: string, front: boolean) => {
    const l = layoutRef.current;
    const it = l.items.find((x) => x.id === id);
    if (!it) return;
    // moved to the other side of the text, it goes on top there
    const rest = l.items.filter((x) => x.id !== id);
    commit({ ...l, items: [...rest, { ...it, front: front || undefined } as Item] });
  };

  const centre = (axis: "x" | "y") => {
    const s = selRef.current;
    if (!s) return;
    if (s.kind === "item") update(s.id, { [axis]: 50 } as Partial<Item>);
    else updateEl(s.id, { [axis]: 50 }, "", true);
  };

  const nudge = (dx: number, dy: number) => {
    const s = selRef.current;
    if (!s) return;
    const l = layoutRef.current;
    if (s.kind === "item") {
      const it = l.items.find((x) => x.id === s.id);
      if (!it || it.lock) return;
      update(s.id, { x: r2(clamp(it.x + dx, 0, 100)), y: r2(clamp(it.y + dy, 0, 100)) }, "nudge");
    } else {
      if (l.els[s.id]?.lock) return;
      const card = cardEl();
      const base = card ? freeze(card, l) : l;
      const b = base.els[s.id] ?? {};
      commit(setEl(base, s.id, { x: r2(clamp((b.x ?? 50) + dx, 0, 100)), y: r2(clamp((b.y ?? 50) + dy, 0, 100)) }), `nudge:${s.id}`);
    }
  };

  const grow = (dir: 1 | -1) => {
    const s = selRef.current;
    if (!s) return;
    const l = layoutRef.current;
    if (s.kind === "el") {
      updateEl(s.id, { s: r2(clamp((l.els[s.id]?.s ?? 1) + dir * 0.05, SIZE_MIN, SIZE_MAX)) }, "grow");
      return;
    }
    const it = l.items.find((x) => x.id === s.id);
    if (!it) return;
    if (it.t === "text") update(s.id, { s: r2(clamp(it.s * (1 + dir * 0.06), TEXT_MIN, TEXT_MAX)) }, "grow");
    else update(s.id, { w: r2(clamp(it.w * (1 + dir * 0.06), 2, 100)) }, "grow");
  };

  const setBackground = (patch: Partial<Pick<Layout, "bg" | "dim" | "paper">>, tag = "") =>
    commit({ ...layoutRef.current, ...patch }, tag);

  const resetText = () => {
    if (window.confirm("Put every piece of the invitation's text back where the template has it, at its own size?")) {
      commit({ ...layoutRef.current, els: {} });
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && k === "y") {
      e.preventDefault();
      redo();
      return;
    }
    const s = selRef.current;
    if (!s) return;
    if (mod && k === "d" && s.kind === "item") {
      e.preventDefault();
      duplicate(s.id);
      return;
    }
    if (mod && (e.key === "]" || e.key === "[") && s.kind === "item") {
      e.preventDefault();
      restack(s.id, e.key === "]" ? 1 : -1);
      return;
    }
    const stepPct = e.shiftKey ? 2.5 : 0.5;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-stepPct, 0], ArrowRight: [stepPct, 0], ArrowUp: [0, -stepPct], ArrowDown: [0, stepPct],
    };
    if (arrows[e.key]) {
      e.preventDefault();
      nudge(...arrows[e.key]);
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      grow(1);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      grow(-1);
    } else if ((e.key === "Delete" || e.key === "Backspace") && s.kind === "item") {
      e.preventDefault();
      remove(s.id);
    } else if (e.key === "Escape") {
      setSel(null);
    }
  };

  // ---------------------------------------------------------------- photos
  const upload = async (file: File, kind: "photo" | "bg" | "replace") => {
    setErr("");
    const l0 = layoutRef.current;
    if (kind === "photo" && photoItems(l0).length >= MAX_PHOTOS) {
      setErr(`A card can have up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const target = kind === "replace" && selRef.current?.kind === "item" ? selRef.current.id : "";
    setBusy(kind);
    try {
      const blob = await shrinkImage(file, kind === "bg" ? 1600 : 1200);
      const fd = new FormData();
      fd.append("file", blob, "photo");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const j = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !j.url) throw new Error(j.error || "The photo could not be added. Please try again.");
      if (kind === "bg") setBackground({ bg: j.url, paper: "" });
      else if (target) update(target, { src: j.url } as Partial<Item>);
      else add({ t: "photo", src: j.url, shape: "round", w: 44, y: 32 });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The photo could not be added. Please try again.");
    } finally {
      setBusy("");
    }
  };

  // ---------------------------------------------------------------- playing the entrances
  const play = () => {
    setPlayKey((k) => k + 1);
    setPlaying(true);
  };
  const stop = () => setPlaying(false);

  const select = (s: Sel) => {
    setSel(s);
    setErr("");
    if (s) setPlaying(false);
  };

  const api: Api = {
    formId, inv, lang, layout, sel: live, item: live?.kind === "item" ? item : undefined, elBox,
    frame: live && !playing ? frame : null, guides, angle, free, present,
    zoom, playKey, playing, canUndo: past.current.length > 0, canRedo: future.current.length > 0,
    canUpload, loginHref, busy, err, cardRef,
    select, setZoom, play, stop, undo, redo, add, update, updateEl, remove, duplicate, restack, setFront, centre, nudge, grow,
    setBackground, resetText, upload, setErr, setField, onCanvasDown, onHandleDown, onKey,
  };

  return (
    <Ctx.Provider value={api}>
      {/* Controlled: React would otherwise reset a hidden field's value to its default on every render. */}
      <input type="hidden" name="layout" ref={fieldRef} value={pack(layout)} />
      {children}
    </Ctx.Provider>
  );
}
