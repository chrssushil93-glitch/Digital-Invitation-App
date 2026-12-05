"use client";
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

const ARROWS: [string, string, number, number][] = [
  ["←", "Move left", -2, 0],
  ["↑", "Move up", 0, -2],
  ["↓", "Move down", 0, 2],
  ["→", "Move right", 2, 0],
];

/**
 * The controls under the preview: pick a piece of text or a photo, then size and move it; add
 * photos or a background photo. Everything here can also be done by dragging on the card; these
 * are the precise and keyboard-friendly way. All buttons are type="button" and nothing has a
 * name, so none of it is sent with the invitation form.
 */
export default function EditTools(p: Props) {
  const { layout, sel } = p;
  const photo = sel?.kind === "photo" ? layout.photos.find((x) => x.id === sel.id) : undefined;
  const el = sel?.kind === "el" ? sel.id : undefined;
  const box = el ? layout.els[el] : undefined;
  const value = el ? `el:${el}` : photo ? `ph:${photo.id}` : "";
  const textMoved = Object.keys(layout.els).length > 0;
  const full = layout.photos.length >= MAX_PHOTOS;

  const pick = (v: string) => {
    if (v.startsWith("el:")) p.onSelect({ kind: "el", id: v.slice(3) as ElId });
    else if (v.startsWith("ph:")) p.onSelect({ kind: "photo", id: v.slice(3) });
    else p.onSelect(null);
  };
  const file = (kind: "photo" | "bg") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) p.onFile(f, kind);
  };

  return (
    <div className="edittools" role="group" aria-labelledby="edit-h">
      <div className="toolhead">
        <p className="toollabel" id="edit-h">Arrange your card</p>
        <div className="toolrow">
          <button type="button" className="toolbtn" onClick={p.onUndo} disabled={!p.canUndo} aria-label="Undo" title="Undo">↶</button>
          <button type="button" className="toolbtn" onClick={p.onRedo} disabled={!p.canRedo} aria-label="Redo" title="Redo">↷</button>
        </div>
      </div>

      <div className="toolrow">
        <label className="sr-only" htmlFor="edit-sel">Item to edit</label>
        <select id="edit-sel" className="grow" value={value} onChange={(e) => pick(e.target.value)}>
          <option value="">Tap text or a photo on the card…</option>
          <optgroup label="Text">
            {ELS.filter((x) => p.present.includes(x.id)).map((x) => <option key={x.id} value={`el:${x.id}`}>{x.label}</option>)}
          </optgroup>
          {layout.photos.length > 0 && (
            <optgroup label="Photos">
              {layout.photos.map((x, i) => <option key={x.id} value={`ph:${x.id}`}>Photo {i + 1}</option>)}
            </optgroup>
          )}
        </select>
      </div>

      {(el || photo) && (
        <div className="toolset">
          <div className="toolrow">
            <label className="toollabel" htmlFor="edit-size">{el ? "Text size" : "Photo size"}</label>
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
            {ARROWS.map(([sym, label, dx, dy]) => (
              <button key={label} type="button" className="toolbtn" aria-label={label} title={label} onClick={() => p.onNudge(dx, dy)}>{sym}</button>
            ))}
            <button type="button" className="toolbtn" onClick={p.onCentre}>Centre</button>
          </div>
          {photo && (
            <>
              <div className="toolrow" role="group" aria-label="Photo shape">
                <span className="toollabel">Shape</span>
                {SHAPES.map((s) => (
                  <button key={s.id} type="button" className="toolbtn" aria-pressed={photo.shape === s.id} onClick={() => p.onShape(s.id)}>{s.label}</button>
                ))}
              </div>
              <div className="toolrow">
                <label className="toolcheck">
                  <input type="checkbox" checked={photo.front} onChange={(e) => p.onFront(e.target.checked)} /> In front of the text
                </label>
                <button type="button" className="toolbtn dangerbtn" onClick={p.onRemovePhoto}>Remove photo</button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="toolrow photorow">
        {p.canUpload ? (
          <>
            <label className={`toolbtn filebtn${full || p.busy ? " off" : ""}`}>
              {p.busy === "photo" ? "Adding…" : `+ Add photo${layout.photos.length ? ` (${layout.photos.length}/${MAX_PHOTOS})` : ""}`}
              <input type="file" accept="image/*" disabled={full || Boolean(p.busy)} onChange={file("photo")} />
            </label>
            <label className={`toolbtn filebtn${p.busy ? " off" : ""}`}>
              {p.busy === "bg" ? "Adding…" : layout.bg ? "Change background" : "Photo as background"}
              <input type="file" accept="image/*" disabled={Boolean(p.busy)} onChange={file("bg")} />
            </label>
          </>
        ) : p.loginHref ? (
          <p className="edithelp"><a href={p.loginHref}>Log in</a> to add your own photos. What you have typed is kept.</p>
        ) : null}
        {textMoved && (
          <button type="button" className="toolbtn" onClick={p.onReset}>Reset text</button>
        )}
      </div>

      {layout.bg && (
        <div className="toolrow">
          <label className="toollabel" htmlFor="edit-dim">Darken</label>
          <input id="edit-dim" className="grow" type="range" min={0} max={80} step={1} value={layout.dim} onChange={(e) => p.onDim(Number(e.target.value))} />
          <output className="toolval" htmlFor="edit-dim">{layout.dim}%</output>
          <button type="button" className="toolbtn dangerbtn" onClick={p.onRemoveBg}>Remove</button>
        </div>
      )}

      {p.err && <p className="note err" role="alert">{p.err}</p>}
      <p className="edithelp" id="edit-help">
        Drag text or photos on the card to move them, and the gold dot to resize. On the card, arrow keys move the selected item and + / − resize it.
      </p>
    </div>
  );
}
