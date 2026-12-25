"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, DoorOpen, Heart, Link2, MessageCircleHeart, Move, X } from "lucide-react";
import DesignArt from "@/components/DesignArt";
import Icon from "@/components/Icon";
import InviteCard from "@/components/InviteCard";
import { priceLabel } from "@/components/TemplateCard";
import { catLabel, categories, categoryOf, sampleFor, type Design, type Lang } from "@/lib/designs";
import { occasionIcon } from "@/lib/icons";
import { LANGS as ALL_LANGS } from "@/lib/langs";

export type TplEntry = { d: Design; price: number };

/** English, Hindi and Marathi keep their labels; the other languages are named in themselves. */
const FIRST: Partial<Record<Lang, string>> = { en: "English", hi: "हिन्दी", mr: "मराठी" };
const LANGS: { id: Lang; label: string }[] = ALL_LANGS.map((l) => ({ id: l.id, label: FIRST[l.id] ?? l.own }));

/**
 * A template, large: the card filled in with sample text for its occasion in any invitation language,
 * what the host gets, the price, and "Use this design". Arrow keys, the side buttons and a swipe
 * move through the list it was opened from; Escape, the X or a click outside close it.
 */
export default function TemplatePreview({
  list, index, onIndex, onClose, freeAll, dates, saved, onSave,
}: {
  list: TplEntry[]; index: number | null; onIndex: (i: number) => void; onClose: () => void; freeAll: boolean;
  dates: Record<Lang, string>; saved: string[]; onSave: (name: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const entry = index !== null ? list[index] : undefined;
  const open = Boolean(entry);
  const many = list.length > 1;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // The page behind stays still while the preview is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  const step = (by: number) => {
    if (index === null || !many) return;
    onIndex((index + by + list.length) % list.length);
  };

  useEffect(() => {
    if (!open || !many) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,select,textarea")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const down = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") swipe.current = { x: e.clientX, y: e.clientY };
  };
  const up = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 56 && Math.abs(e.clientY - s.y) < 48) step(dx < 0 ? 1 : -1);
  };

  const d = entry?.d;
  const sample = d ? sampleFor(d.c, lang) : null;
  const isSaved = d ? saved.includes(d.n) : false;
  const label = entry ? priceLabel(entry.price, freeAll) : "";
  // An interactive experience starts from its own form, not the card editor.
  const useHref = !d ? "/create" : d.x === "club" ? "/create/club" : `/create?d=${encodeURIComponent(d.n)}${lang === "en" ? "" : `&lang=${lang}`}`;
  // Up to four others from the same list and the same kind of occasion, to keep browsing.
  const kind = d ? categoryOf(d.c) : null;
  const similar = d ? list.map((e, i) => ({ e, i })).filter((x) => x.i !== index && categoryOf(x.e.d.c) === kind).slice(0, 4) : [];
  const kindName = categories.find((c) => c.id === kind)?.name.toLowerCase() ?? "";

  return (
    <dialog
      ref={ref}
      className="tplview"
      aria-labelledby="tv-h"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      {d && sample && (
        <div className="tvbody">
          <button type="button" className="tvclose" aria-label="Close preview" onClick={() => ref.current?.close()}>
            <X aria-hidden="true" />
          </button>

          <div className="tvstage" style={{ "--wa": d.a } as CSSProperties} onPointerDown={down} onPointerUp={up} onPointerCancel={() => (swipe.current = null)}>
            <div className="tvcard" key={`${d.n}-${lang}`}>
              <InviteCard
                lang={lang}
                inv={{ n1: sample.n1, n2: sample.n2, occ: d.c, date_text: dates[lang], time_text: sample.time_text, venue: sample.venue, msg: sample.msg, design: d.n }}
              />
            </div>
            {many && (
              <>
                <button type="button" className="tvnav prev" aria-label="Previous template" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></button>
                <button type="button" className="tvnav next" aria-label="Next template" onClick={() => step(1)}><ChevronRight aria-hidden="true" /></button>
              </>
            )}
          </div>

          <div className="tvinfo">
            {many && <p className="tvcount" aria-live="polite">{(index ?? 0) + 1} of {list.length}</p>}
            <div className="tvhead">
              <p className="tvocc"><Icon name={occasionIcon(d.c)} />{catLabel(d.c)}</p>
              <h2 id="tv-h" className="tvname">{d.n}</h2>
              <p className="tvprice">
                <b className={label === "Free" ? "free" : undefined}>{label}</b>
                <span>{label === "Free" ? "to publish" : "once, when you publish"}</span>
              </p>
            </div>

            <fieldset className="tvlang">
              <legend>Show the sample in</legend>
              <div className="seg">
                {LANGS.map((l) => (
                  <span key={l.id}>
                    <input type="radio" id={`tvl-${l.id}`} name="tvlang" value={l.id} checked={lang === l.id} onChange={() => setLang(l.id)} />
                    <label htmlFor={`tvl-${l.id}`} lang={l.id}>{l.label}</label>
                  </span>
                ))}
              </div>
            </fieldset>

            <ul className="tvfeats">
              <li><DoorOpen aria-hidden="true" /><span>Guests open it like a door, then see your card</span></li>
              <li><MessageCircleHeart aria-hidden="true" /><span>They reply with a tap; you see who is coming and how many</span></li>
              <li><Move aria-hidden="true" /><span>Move the text, change the font and add your own photos</span></li>
              <li><Link2 aria-hidden="true" /><span>One link for WhatsApp; change the details any time</span></li>
            </ul>

            {similar.length > 0 && (
              <section className="tvmore" aria-labelledby="tvm-h">
                <h3 id="tvm-h">More {kindName} designs</h3>
                <ul>
                  {similar.map((x) => (
                    <li key={x.e.d.n}>
                      <button type="button" onClick={() => onIndex(x.i)} aria-label={`Preview ${x.e.d.n}`}>
                        <DesignArt d={x.e.d} className="paper" lang={lang} />
                        <span className="tvmorename" aria-hidden="true">{x.e.d.n}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="tvfoot">
              <div className="tvacts">
                <Link className="btn big" href={useHref}>Use this design</Link>
                <button type="button" className="btn secondary big tvsave" aria-pressed={isSaved} onClick={() => onSave(d.n)}>
                  <Heart aria-hidden="true" />{isSaved ? "Saved" : "Save"}
                </button>
              </div>
              <p className="tvnote">Free to design and preview{label === "Free" ? "." : ". You pay only when you publish."}</p>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
