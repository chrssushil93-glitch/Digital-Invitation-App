"use client";
import DoorReveal from "@/components/DoorReveal";
import InviteCard from "@/components/InviteCard";
import { useCardEditor } from "@/components/CardEditor";
import { designBy } from "@/lib/designs";
import { G } from "@/lib/i18n";

/**
 * The phone-shaped live preview inside <CardEditor>: the card as guests will see it, which the host
 * can arrange by dragging (outline and gold resize dot on the selected item), and the opening
 * animation on demand. Until the invitation is paid for, the logo is tiled over it so a screenshot
 * is not a usable invitation.
 */
export default function LivePreview({
  watermark = true, logo = "/brand/watermark.svg", prices = {}, freeAll = false,
}: {
  watermark?: boolean; logo?: string; prices?: Record<string, number>; freeAll?: boolean;
}) {
  const e = useCardEditor();
  const { inv, lang, layout, live, box, handle, mode } = e;
  const d = designBy(inv.design);
  const card = { ...inv, layout };

  return (
    <aside className="livepv" id="preview" aria-label="Invitation preview">
      <div className="pvhead">
        <h2 className="h3">Preview</h2>
        <div className="seg" role="group" aria-label="Preview mode">
          <button type="button" aria-pressed={mode === "card"} onClick={() => e.setMode("card")}>Edit card</button>
          <button type="button" aria-pressed={mode === "opening"} onClick={e.play}>{mode === "opening" ? "Replay" : "Play opening"}</button>
        </div>
      </div>
      <div className="phone">
        <div className="phonescreen">
          {mode === "card" ? (
            <div className="editcard" ref={e.wrapRef} tabIndex={0} role="group" aria-label="Card editor" aria-describedby="edit-help"
              onPointerDown={e.onCardDown} onKeyDown={e.onKey}>
              <InviteCard inv={card} lang={lang} />
              {e.guide && <span className="snapline" aria-hidden="true" />}
              {live && box && <span className="selbox" aria-hidden="true" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />}
              {handle && (
                <button type="button" className="edithandle" tabIndex={-1} aria-label="Drag to resize" style={handle} onPointerDown={e.onHandleDown} />
              )}
            </div>
          ) : (
            <DoorReveal key={`${e.run}-${d.n}`} hint={G[lang].tap} autoOpenMs={1500}>
              <InviteCard inv={card} lang={lang} />
            </DoorReveal>
          )}
          {watermark && (
            <div className="wm" aria-hidden="true">
              <div className="wmtile" style={{ backgroundImage: `url(${logo})` }} />
              <span className="wmbadge">Preview</span>
            </div>
          )}
        </div>
      </div>
      <p className="note pvnote">
        {d.n} · {freeAll || prices[d.n] === 0 ? "Free" : `₹${(prices[d.n] ?? d.p).toLocaleString("en-IN")}`}. Changes show here as you type.
        {watermark ? " Guests see it without the watermark once you publish." : " Save to update the guest link."}
      </p>
    </aside>
  );
}
