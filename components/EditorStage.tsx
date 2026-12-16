"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ImagePlus, Lock, Play, Redo2, Square, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import InviteCard from "@/components/InviteCard";
import { useCardEditor, type Api, type Frame, type Handle } from "@/components/CardEditor";

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const ZMIN = ZOOMS[0];
const ZMAX = ZOOMS[ZOOMS.length - 1];
/** The next zoom level up or down from z. */
export const zoomStep = (z: number, dir: 1 | -1) =>
  dir > 0 ? ZOOMS.find((v) => v > z + 0.001) ?? ZMAX : [...ZOOMS].reverse().find((v) => v < z - 0.001) ?? ZMIN;

/**
 * The handles a selection gets: text pieces of the template grow from their corners (and, once placed
 * freely, take a width from their sides); added text, shapes and lines also turn; a line only has ends.
 */
function handlesFor(ed: Api): Handle[] {
  const { sel, item, free } = ed;
  if (!sel) return [];
  if (sel.kind === "el") return free ? ["nw", "ne", "sw", "se", "e", "w"] : ["nw", "ne", "sw", "se"];
  if (!item) return [];
  if (item.t === "text") return ["nw", "ne", "sw", "se", "e", "w", "rot"];
  if (item.t === "shape") return item.k === "line" ? ["e", "w", "rot"] : ["nw", "ne", "sw", "se", "e", "w", "n", "s", "rot"];
  return ["nw", "ne", "sw", "se", "rot"];
}

function SelFrame({ f, handles, locked, onDown }: {
  f: Frame; handles: Handle[]; locked: boolean; onDown(e: React.PointerEvent<HTMLElement>, h: Handle): void;
}) {
  // Something tiny gets a frame big enough to see and grab; resizing works from any distance to its centre.
  const w = Math.max(f.w, 30);
  const h = Math.max(f.h, 30);
  const style = { left: f.cx, top: f.cy, width: w, height: h, ...(f.r ? { rotate: `${f.r}deg` } : {}) } as CSSProperties;
  const corners = handles.includes("se");
  // Side handles crowd the corners on a short or narrow frame, and a small one keeps a single corner.
  const shown = handles.filter((k) => {
    if (!corners) return true;
    if (w < 56 && h < 56) return k === "se" || k === "rot";
    if (k === "e" || k === "w") return h >= 48;
    if (k === "n" || k === "s") return w >= 48;
    return true;
  });
  return (
    <div className={`selframe${locked ? " locked" : ""}`} style={style} aria-hidden="true">
      {!locked && shown.map((k) => <span key={k} className={`hdl ${k}`} onPointerDown={(e) => onDown(e, k)} />)}
      {locked && <span className="lockbadge"><Lock /></span>}
    </div>
  );
}

/**
 * The customise step's canvas: the card at a size that fits the screen (or zoomed, Ctrl + scroll or
 * the buttons), with the picked element's frame and handles, snapping guides and the angle while
 * turning. Plays the card's entrances on request. Photos can also be dropped straight onto it.
 * Until the invitation is paid for, the logo is tiled over the card so a screenshot is not a usable
 * invitation.
 */
export default function EditorStage({ watermark, logo, onEdit }: { watermark: boolean; logo: string; onEdit(): void }) {
  const ed = useCardEditor();
  const vpRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(ed.zoom);
  const setZoomRef = useRef(ed.setZoom);
  setZoomRef.current = ed.setZoom;
  const [over, setOver] = useState(false);
  const [playNote, setPlayNote] = useState("");
  const stopRef = useRef(ed.stop);
  stopRef.current = ed.stop;

  // Zooming keeps the middle of what is in view in the middle.
  useLayoutEffect(() => {
    const vp = vpRef.current;
    const k = ed.zoom / zoomRef.current;
    zoomRef.current = ed.zoom;
    if (!vp || k === 1) return;
    const cx = vp.scrollLeft + vp.clientWidth / 2;
    const cy = vp.scrollTop + vp.clientHeight / 2;
    vp.scrollLeft = cx * k - vp.clientWidth / 2;
    vp.scrollTop = cy * k - vp.clientHeight / 2;
  }, [ed.zoom]);

  // Ctrl (or ⌘) + scroll, and a trackpad's pinch, zoom the card rather than the page.
  useEffect(() => {
    const vp = vpRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const z = zoomRef.current * Math.exp(-e.deltaY * 0.0025);
      setZoomRef.current(Math.round(Math.min(ZMAX, Math.max(ZMIN, z)) * 100) / 100);
    };
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, []);

  // Play runs the entrances once, as a guest sees them, then gives the card back for editing.
  useEffect(() => {
    if (!ed.playing) {
      setPlayNote("");
      return;
    }
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      // each element's own entrance, and the template's (lettering out of a blur, on a curtain template)
      const anims = (ed.cardRef.current?.getAnimations({ subtree: true }) ?? []).filter((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target;
        return !!t && (!!t.closest("[data-anim]") || (a as CSSAnimation).animationName === "crblur");
      });
      let end = 0;
      for (const a of anims) {
        const t = a.effect?.getComputedTiming();
        if (!t) continue;
        // Sway and twinkle keep going for guests; here they show for a couple of rounds.
        const stop = Number.isFinite(Number(t.endTime)) ? Number(t.endTime) : (t.delay ?? 0) + Number(t.duration || 0) * 2;
        end = Math.max(end, stop - Number(a.currentTime ?? 0));
      }
      if (!anims.length) {
        setPlayNote(
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "This device asks for less motion, so entrances are skipped here. Guests who allow motion will see them."
            : "Nothing on this card has an entrance yet. Pick something, then choose one under Animation.",
        );
      }
      timer = window.setTimeout(() => stopRef.current(), anims.length ? end + 450 : 3200);
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [ed.playing, ed.playKey, ed.cardRef]);

  const card = { ...ed.inv, layout: ed.layout };
  const f = ed.frame;
  const locked = ed.sel?.kind === "item" ? !!ed.item?.lock : !!ed.elBox?.lock;
  const pct = Math.round(ed.zoom * 100);
  const files = (e: React.DragEvent) => ed.canUpload && !ed.busy && Array.from(e.dataTransfer.types).includes("Files");

  return (
    <section className="stage" aria-label="Your card">
      <div className="stagebar">
        <div className="sbgroup" role="group" aria-label="Undo and redo">
          <button type="button" className="iconbtn" onClick={ed.undo} disabled={!ed.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 /></button>
          <button type="button" className="iconbtn" onClick={ed.redo} disabled={!ed.canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)"><Redo2 /></button>
        </div>
        <div className="sbgroup zoombox" role="group" aria-label="Zoom">
          <button type="button" className="iconbtn" onClick={() => ed.setZoom(zoomStep(ed.zoom, -1))} disabled={ed.zoom <= ZMIN} aria-label="Zoom out" title="Zoom out">
            <ZoomOut />
          </button>
          <button type="button" className="zoomval" onClick={() => ed.setZoom(1)} title="Fit the card to the screen"
            aria-label={ed.zoom === 1 ? "Zoom: fitted to the screen" : `Zoom ${pct}%. Fit the card to the screen`}>
            {ed.zoom === 1 ? "Fit" : `${pct}%`}
          </button>
          <button type="button" className="iconbtn" onClick={() => ed.setZoom(zoomStep(ed.zoom, 1))} disabled={ed.zoom >= ZMAX} aria-label="Zoom in" title="Zoom in">
            <ZoomIn />
          </button>
        </div>
        <button type="button" className="btn small ghost playbtn" onClick={ed.playing ? ed.stop : ed.play} aria-pressed={ed.playing}
          title={ed.playing ? "Stop and go back to editing" : "Play the card's entrances as guests will see them"}>
          {ed.playing ? <><Square /> Stop</> : <><Play /> Play</>}
        </button>
      </div>

      <div
        className={`stagewrap${over ? " over" : ""}`}
        onDragOver={(e) => {
          if (!files(e)) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          if (!files(e)) return;
          e.preventDefault();
          setOver(false);
          const file = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith("image/"));
          if (file) void ed.upload(file, "photo");
        }}
      >
        <div className="stagevp" ref={vpRef}>
        <div
          className="cv" ref={ed.cardRef} style={{ "--z": ed.zoom } as CSSProperties} tabIndex={0} role="group"
          aria-label="Card. Pick something on it to change it." aria-describedby="cv-help"
          onPointerDown={(e) => {
            // picked with the pointer: no keyboard focus ring around the whole card
            e.currentTarget.dataset.pointer = "";
            ed.onCanvasDown(e);
          }}
          onKeyDown={(e) => delete e.currentTarget.dataset.pointer}
          onBlur={(e) => delete e.currentTarget.dataset.pointer}
          onDoubleClick={() => ed.sel && onEdit()}
        >
          <div key={ed.playing ? `play-${ed.playKey}` : "edit"} className={ed.playing ? "cvcard cardplay" : "cvcard"}>
            <InviteCard inv={card} lang={ed.lang} />
          </div>
          {ed.guides.x.map((x, i) => <span key={`x${i}`} className="guide gx" style={{ left: `${x}%` }} aria-hidden="true" />)}
          {ed.guides.y.map((y, i) => <span key={`y${i}`} className="guide gy" style={{ top: `${y}%` }} aria-hidden="true" />)}
          {f && <SelFrame f={f} handles={handlesFor(ed)} locked={locked} onDown={ed.onHandleDown} />}
          {f && ed.angle !== null && (
            <span className="anglebub" style={{ left: f.cx, top: Math.max(6, f.cy - Math.max(f.w, f.h) / 2 - 44) }} aria-hidden="true">{ed.angle}°</span>
          )}
          {watermark && (
            <div className="wm" aria-hidden="true">
              <div className="wmtile" style={{ backgroundImage: `url(${logo})` }} />
              <span className="wmbadge">Preview</span>
            </div>
          )}
        </div>
        </div>
        {over && <div className="dropnote" aria-hidden="true"><ImagePlus /> Drop to add the photo</div>}
        {playNote && <p className="stagebusy stagenote" role="status">{playNote}</p>}
        {ed.busy && <p className="stagebusy" role="status"><span className="spin" aria-hidden="true" /> {ed.busy === "bg" ? "Adding the background…" : "Adding your photo…"}</p>}
        {ed.err && (
          <p className="stageerr" role="alert">
            <span>{ed.err}</span>
            <button type="button" className="iconbtn" onClick={() => ed.setErr("")} aria-label="Dismiss"><X /></button>
          </p>
        )}
      </div>
      <p className="edithelp" id="cv-help">
        Drag to move. Pull a corner to resize and the round handle to turn. Alt-click picks what lies underneath; hold Alt while
        dragging to place without snapping.
      </p>
    </section>
  );
}
