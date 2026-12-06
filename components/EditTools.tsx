"use client";
import {
  AlignCenterHorizontal, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarClock, ImageIcon, ImagePlus, MapPin,
  MessageSquareText, Redo2, RotateCcw, Sparkles, Tag, Trash2, Type, Undo2, Wallpaper, type LucideIcon,
} from "lucide-react";
import { ELS, MAX_PHOTOS, SHAPES, SIZE_MAX, SIZE_MIN, type ElId, type Layout, type PhotoShape } from "@/lib/layout";

export type Sel = { kind: "el"; id: ElId } | { kind: "photo"; id: string } | null;

type Props = {
  layout: Layout;
  sel: Sel;
  /** Text pieces the card shows right now (empty venue or message have nothing to move). */
  present: ElId[];
  free: boolean;
  canUndo: boolean;
  canRedo: boolean;
  canUpload: boolean;
  loginHref?: string;
  busy: "" | "photo" | "bg";
  err: string;
  onSelect(s: Sel): void;
  onSize(v: number): void;
  onWidth(v: number): void;
  onNudge(dx: number, dy: number): void;
  onCentre(): void;
  onShape(s: PhotoShape): void;
  onFront(v: boolean): void;
  onRemovePhoto(): void;
  onDim(v: number): void;
  onRemoveBg(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onFile(file: File, kind: "photo" | "bg"): void;
};

const EL_ICON: Record<ElId, LucideIcon> = {
  gk: Sparkles, names: Type, occ: Tag, when: CalendarClock, venue: MapPin, msg: MessageSquareText,
};

const ARROWS: [LucideIcon, string, number, number][] = [
  [ArrowLeft, "Move left", -2, 0],
  [ArrowUp, "Move up", 0, -2],
  [ArrowDown, "Move down", 0, 2],
  [ArrowRight, "Move right", 2, 0],
];

/**
 * The arranging tools beside the card: everything on the card as a list to pick from (or tap it on the
 * card), then the size, line width and position of what is picked, and photos. Everything here can also
 * be done by dragging on the card; these are the precise and keyboard-friendly way. All buttons are
 * type="button" and nothing has a name, so none of it is sent with the invitation form.
 */
export default function EditTools(p: Props) {
  const { layout, sel } = p;
  const photo = sel?.kind === "photo" ? layout.photos.find((x) => x.id === sel.id) : undefined;
  const el = sel?.kind === "el" ? sel.id : undefined;
  const box = el ? layout.els[el] : undefined;
  const value = el ? `el:${el}` : photo ? `ph:${photo.id}` : "";
  const textMoved = Object.keys(layout.els).length > 0;
  const full = layout.photos.length >= MAX_PHOTOS;
  const picked = el ? ELS.find((x) => x.id === el)?.label : photo ? `Photo ${layout.photos.indexOf(photo) + 1}` : "";

  const pick = (v: string) => {
    if (v === value) p.onSelect(null);
    else if (v.startsWith("el:")) p.onSelect({ kind: "el", id: v.slice(3) as ElId });
    else if (v.startsWith("ph:")) p.onSelect({ kind: "photo", id: v.slice(3) });
  };
  const file = (kind: "photo" | "bg") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) p.onFile(f, kind);
  };

  return (
    <div className="edittools" role="group" aria-labelledby="edit-h">
      <div className="toolhead">
        <h3 id="edit-h">Arrange</h3>
        <div className="history" role="group" aria-label="History">
          <button type="button" className="iconbtn" onClick={p.onUndo} disabled={!p.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 aria-hidden="true" />
          </button>
          <button type="button" className="iconbtn" onClick={p.onRedo} disabled={!p.canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="layers" role="group" aria-label="On the card">
        {ELS.filter((x) => p.present.includes(x.id)).map((x) => {
          const Icon = EL_ICON[x.id];
          const v = `el:${x.id}`;
          return (
            <button key={x.id} type="button" className="layer" data-sel={v} aria-pressed={value === v} onClick={() => pick(v)}>
              <Icon aria-hidden="true" /><span>{x.label}</span>
            </button>
          );
        })}
        {layout.photos.map((x, i) => {
          const v = `ph:${x.id}`;
          return (
            <button key={x.id} type="button" className="layer" data-sel={v} aria-pressed={value === v} onClick={() => pick(v)}>
              <ImageIcon aria-hidden="true" /><span>Photo {i + 1}</span>
            </button>
          );
        })}
      </div>

      {el || photo ? (
        <div className="toolset" role="group" aria-label={`${picked}: size and place`}>
          <div className="toolrow">
            <label className="toollabel" htmlFor="edit-size">Size</label>
            {el ? (
              <input id="edit-size" className="grow" type="range" min={SIZE_MIN} max={SIZE_MAX} step={0.05}
                value={box?.s ?? 1} onChange={(e) => p.onSize(Number(e.target.value))} />
            ) : (
              <input id="edit-size" className="grow" type="range" min={10} max={100} step={1}
                value={photo!.w} onChange={(e) => p.onSize(Number(e.target.value))} />
            )}
            <output className="toolval" htmlFor="edit-size">{el ? `${Math.round((box?.s ?? 1) * 100)}%` : `${Math.round(photo!.w)}%`}</output>
          </div>
          {el && p.free && (
            <div className="toolrow">
              <label className="toollabel" htmlFor="edit-width">Line width</label>
              <input id="edit-width" className="grow" type="range" min={15} max={100} step={1}
                value={box?.w ?? 84} onChange={(e) => p.onWidth(Number(e.target.value))} />
              <output className="toolval" htmlFor="edit-width">{Math.round(box?.w ?? 84)}%</output>
            </div>
          )}
          <div className="toolrow" role="group" aria-label="Move">
            <span className="toollabel">Move</span>
            <span className="nudge">
              {ARROWS.map(([Icon, label, dx, dy]) => (
                <button key={label} type="button" className="toolbtn" aria-label={label} title={label} onClick={() => p.onNudge(dx, dy)}>
                  <Icon aria-hidden="true" />
                </button>
              ))}
            </span>
            <button type="button" className="toolbtn" onClick={p.onCentre} title="Centre across the card">
              <AlignCenterHorizontal aria-hidden="true" />Centre
            </button>
          </div>
          {photo && (
            <>
              <div className="toolrow" role="group" aria-label="Photo shape">
                <span className="toollabel">Shape</span>
                <span className="shapes">
                  {SHAPES.map((s) => (
                    <button key={s.id} type="button" className="toolbtn" aria-pressed={photo.shape === s.id} onClick={() => p.onShape(s.id)}>{s.label}</button>
                  ))}
                </span>
              </div>
              <div className="toolrow">
                <label className="toolcheck">
                  <input type="checkbox" checked={photo.front} onChange={(e) => p.onFront(e.target.checked)} /> In front of the text
                </label>
                <button type="button" className="toolbtn dangerbtn" onClick={p.onRemovePhoto}><Trash2 aria-hidden="true" />Remove photo</button>
              </div>
            </>
          )}
        </div>
      ) : (
        <p className="edithelp pickhint">Pick something above, or tap it on the card. Drag to move it, and drag the gold dot to resize.</p>
      )}

      <div className="photorow">
        {p.canUpload ? (
          <>
            <label className={`toolbtn filebtn${full || p.busy ? " off" : ""}`}>
              <ImagePlus aria-hidden="true" />
              {p.busy === "photo" ? "Adding…" : `Add photo${layout.photos.length ? ` (${layout.photos.length}/${MAX_PHOTOS})` : ""}`}
              <input type="file" accept="image/*" disabled={full || Boolean(p.busy)} onChange={file("photo")} />
            </label>
            <label className={`toolbtn filebtn${p.busy ? " off" : ""}`}>
              <Wallpaper aria-hidden="true" />
              {p.busy === "bg" ? "Adding…" : layout.bg ? "Change background" : "Photo as background"}
              <input type="file" accept="image/*" disabled={Boolean(p.busy)} onChange={file("bg")} />
            </label>
          </>
        ) : p.loginHref ? (
          <p className="edithelp"><a href={p.loginHref}>Log in</a> to add your own photos. What you have typed is kept.</p>
        ) : null}
      </div>

      {layout.bg && (
        <div className="toolrow dimrow">
          <label className="toollabel" htmlFor="edit-dim">Darken</label>
          <input id="edit-dim" className="grow" type="range" min={0} max={80} step={1} value={layout.dim} onChange={(e) => p.onDim(Number(e.target.value))} />
          <output className="toolval" htmlFor="edit-dim">{layout.dim}%</output>
          <button type="button" className="toolbtn dangerbtn" onClick={p.onRemoveBg} aria-label="Remove background photo" title="Remove background photo">
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      )}

      {textMoved && (
        <button type="button" className="toolbtn quietbtn" onClick={p.onReset}><RotateCcw aria-hidden="true" />Reset text</button>
      )}

      {p.err && <p className="note err" role="alert">{p.err}</p>}
      <p className="edithelp" id="edit-help">
        On the card, arrow keys move the picked item and + / − resize it. Ctrl+Z undoes.
      </p>
    </div>
  );
}
