"use client";
import { useRef, useState } from "react";
import { Check, Minus, Plus, Trash2, X } from "lucide-react";

/** Interactive pieces of the style guide: overlays, a toast, a stepper, a busy button and a range. */
export function OverlayDemos() {
  const modal = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const [toast, setToast] = useState(0);
  return (
    <div className="row">
      <button className="btn secondary" type="button" onClick={() => modal.current?.showModal()}>Open a dialog</button>
      <button className="btn secondary" type="button" onClick={() => sheet.current?.showModal()}>Open a sheet</button>
      <button className="btn secondary" type="button" onClick={() => setToast((n) => n + 1)}>Show a toast</button>
      {toast > 0 && <p key={toast} className="toast" role="status">Invitation saved</p>}

      <dialog ref={modal} className="modal" aria-labelledby="dm-h" onClick={(e) => e.target === e.currentTarget && modal.current?.close()}>
        <div className="modalhead">
          <h2 className="h3" id="dm-h">Delete this invitation?</h2>
          <button type="button" className="xbtn" aria-label="Close" onClick={() => modal.current?.close()}><X aria-hidden="true" /></button>
        </div>
        <div className="modalbody">
          <p className="note">Guests will no longer be able to open it, and its 14 replies will be deleted with it. This cannot be undone.</p>
        </div>
        <div className="modalfoot">
          <button type="button" className="btn quiet" onClick={() => modal.current?.close()}>Keep it</button>
          <button type="button" className="btn danger" onClick={() => modal.current?.close()}><Trash2 aria-hidden="true" />Delete invitation</button>
        </div>
      </dialog>

      <dialog ref={sheet} className="sheet" aria-labelledby="ds-h" onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
        <div className="sheetbody">
          <div className="sheethead">
            <h2 className="h3" id="ds-h">Text style</h2>
            <button type="button" className="sheetx" aria-label="Close" onClick={() => sheet.current?.close()}><X aria-hidden="true" /></button>
          </div>
          <p className="note">On phones, tools open from the bottom of the screen, within reach of a thumb. On larger screens the same panel opens in the middle.</p>
          <div className="seg" role="group" aria-label="Alignment">
            <button type="button" aria-pressed="false">Left</button>
            <button type="button" aria-pressed="true">Centre</button>
            <button type="button" aria-pressed="false">Right</button>
          </div>
          <button type="button" className="btn block" onClick={() => sheet.current?.close()}><Check aria-hidden="true" />Done</button>
        </div>
      </dialog>
    </div>
  );
}

export function StepperDemo() {
  const [n, setN] = useState(2);
  return (
    <div className="stepper">
      <button type="button" aria-label="Fewer people" disabled={n <= 1} onClick={() => setN(n - 1)}><Minus aria-hidden="true" size={16} /></button>
      <input aria-label="People coming" inputMode="numeric" value={n} onChange={(e) => setN(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
      <button type="button" aria-label="More people" disabled={n >= 20} onClick={() => setN(n + 1)}><Plus aria-hidden="true" size={16} /></button>
    </div>
  );
}

export function BusyDemo() {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn" type="button" aria-busy={busy || undefined} disabled={busy}
      onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 1800); }}>
      {busy ? "Publishing…" : "Publish"}
    </button>
  );
}

export function RangeDemo() {
  const [v, setV] = useState(62);
  return (
    <label className="field">
      <span className="labelrow"><span>Text size</span><span className="meta tnum">{v}%</span></span>
      <input type="range" min={0} max={100} value={v} style={{ ["--fill" as string]: `${v}%` }} onChange={(e) => setV(Number(e.target.value))} />
    </label>
  );
}
