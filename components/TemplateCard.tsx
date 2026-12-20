"use client";
import type { CSSProperties, MouseEvent } from "react";
import { Eye, Heart } from "lucide-react";
import DesignArt from "@/components/DesignArt";
import { catLabel, type Design } from "@/lib/designs";

/** "Free" or "₹399". */
export function priceLabel(price: number, freeAll: boolean): string {
  return freeAll || price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`;
}

/**
 * One template in a gallery: the card lying on a well tinted with its own colour, a heart to save it,
 * then its name, occasion and price. The card is a link to the editor, so it works before the page's
 * script loads; once it has, a plain click opens the preview instead (onOpen). Clicks with a modifier
 * key still open the editor, in a new tab if asked.
 */
export default function TemplateCard({
  d, price, freeAll, saved, onSave, onOpen,
}: {
  d: Design; price: number; freeAll: boolean; saved: boolean; onSave: (name: string) => void; onOpen: () => void;
}) {
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen();
  };
  const label = priceLabel(price, freeAll);
  return (
    <article className="tpl" style={{ "--wa": d.a } as CSSProperties}>
      <a className="tplopen" href={d.x === "club" ? "/create/club" : `/create?d=${encodeURIComponent(d.n)}`} onClick={open} aria-haspopup="dialog" aria-label={`Preview ${d.n}`}>
        <span className="tplwell">
          <DesignArt d={d} className="paper" full />
          <span className="tplhint" aria-hidden="true"><Eye />Preview</span>
        </span>
      </a>
      <button
        type="button"
        className="tplsave"
        aria-pressed={saved}
        aria-label={saved ? `Saved: ${d.n}. Remove from saved` : `Save ${d.n}`}
        title={saved ? "Saved on this device" : "Save on this device"}
        onClick={() => onSave(d.n)}
      >
        <Heart aria-hidden="true" />
      </button>
      <div className="tplinfo">
        <h3 className="tplname">{d.n}</h3>
        <p className="tplmeta">
          <span>{catLabel(d.c)}</span>
          <span className={label === "Free" ? "tplprice free" : "tplprice"}>{label}</span>
        </p>
      </div>
    </article>
  );
}
