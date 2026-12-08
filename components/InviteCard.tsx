import { cloneElement, type CSSProperties, type ReactElement } from "react";
import { artSvg, catLabel, designBy, type Lang } from "@/lib/designs";
import { G } from "@/lib/i18n";
import type { Scene } from "@/lib/designs";
import { fontFor, fontStack } from "@/lib/fonts";
import { ELS, cleanLayout, isFree, type ElId, type Photo } from "@/lib/layout";
import DocCard from "@/components/DocCard";
import { tplId } from "@/lib/doc";

/** Image layers of each scene design, back to front: [class name, file in /scenes/<scene>/ or absolute path]. */
const SCENE_LAYERS: Record<Scene, [string, string][]> = {
  portico: [["bg", "bg"], ["floor", "floor"], ["couple", "couple"], ["hl", "left"], ["hr", "right"], ["chand", "/scenes/chandelier.webp"]],
  garden: [["bg", "bg"], ["floor", "floor"], ["couple", "couple"], ["hl", "left"], ["hr", "right"], ["chand", "/scenes/chandelier.webp"]],
  haldi: [["bg", "bg"], ["floor", "floor"], ["decor", "decor"], ["couple", "couple"], ["hl", "left"], ["hr", "right"]],
  tropic: [
    ["bg", "bg"], ["line1", "line1"], ["line2", "line2"],
    ["palm1", "palm1"], ["monstera", "monstera"], ["fl1", "fl1"], ["fl2", "fl2"],
    ["palm2", "palm2"], ["leaf1", "leaf1"], ["leaf2", "leaf2"], ["fl3", "fl3"], ["fl4", "fl4"],
  ],
};

/** Where text the host has not placed yet sits once the card is in free layout (y, % of the card). */
const DEFAULT_Y: Record<ElId, number> = { gk: 34, names: 45, occ: 56, when: 72, venue: 79, msg: 87 };

export type InviteData = {
  n1: string; n2: string; occ: string; date_text: string; time_text: string;
  venue: string; msg: string; design: string; font?: string; layout?: unknown;
};

/**
 * The invitation itself: artwork, names, date and venue, plus the host's own arrangement (sizes,
 * positions and photos, see lib/layout.ts). Every size is a share of the card's width, so the
 * editor's preview is an exact small copy of the guest's card. Elements carry data-el / data-photo
 * so the editor can pick them up; guests just see the card.
 */
export default function InviteCard({ inv, lang, hideText = false, lazy = false }: { inv: InviteData; lang: Lang; hideText?: boolean; lazy?: boolean }) {
  const d = designBy(inv.design);
  if (d.doc) return <DocCard inv={inv} lang={lang} doc={d.doc} id={tplId(d.n)} hideText={hideText} lazy={lazy} />;
  return <ClassicCard inv={inv} lang={lang} hideText={hideText} />;
}

/** The original designs: a motif or an illustrated scene, with the text in the template's flowing layout. */
function ClassicCard({ inv, lang, hideText }: { inv: InviteData; lang: Lang; hideText: boolean }) {
  const g = G[lang];
  const d = designBy(inv.design);
  const when = [inv.date_text, inv.time_text].filter(Boolean).join(" · ");
  // The host's font for the names, when it suits the invitation's language.
  const f = fontFor(lang, inv.font);
  const fontVars = f ? ({ "--nf": fontStack(f), "--nw": f.weight, "--ns": f.scale } as CSSProperties) : {};
  const lay = cleanLayout(inv.layout);
  const free = isFree(lay);
  const scene = d.s;
  const size = (id: ElId) => (lay.els[id]?.s ? ({ "--s": lay.els[id]!.s } as CSSProperties) : undefined);

  // The six pieces of text, the same whichever way they are laid out.
  const pieces: Record<ElId, ReactElement | null> = {
    gk: <p className="gk">{g.inv}</p>,
    names: (
      <div className="names">
        <h1 className={scene ? "sname" : "gn"}>{inv.n1}</h1>
        {inv.n2 && (<><div className={scene ? "samp" : "gamp"}>&amp;</div><h1 className={scene ? "sname" : "gn"}>{inv.n2}</h1></>)}
      </div>
    ),
    occ: <p className={scene ? "socc" : "gocc"}>{catLabel(inv.occ, lang)}</p>,
    when: when ? <p className="gwhen">{when}</p> : null,
    venue: inv.venue ? <p className={scene ? "svenue" : "gvenue"}>{inv.venue}</p> : null,
    msg: inv.msg ? <p className="gmsg">{inv.msg}</p> : null,
  };
  const inFlow = (id: ElId) => (pieces[id] ? cloneElement(pieces[id]!, { key: id, "data-el": id, style: size(id) }) : null);
  const placed = (id: ElId) => {
    if (!pieces[id]) return null;
    const b = lay.els[id] ?? {};
    const style = { left: `${b.x ?? 50}%`, top: `${b.y ?? DEFAULT_Y[id]}%`, "--w": b.w ?? 84, ...(b.s ? { "--s": b.s } : {}) } as CSSProperties;
    return <div key={id} className="fel" data-el={id} style={style}>{pieces[id]}</div>;
  };
  const photo = (p: Photo) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={p.id} className={`photo ${p.shape}${p.front ? " front" : ""}`} data-photo={p.id} src={p.src} alt="" draggable={false}
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%` }} />
  );
  const back = lay.photos.filter((p) => !p.front).map(photo);
  const front = lay.photos.filter((p) => p.front).map(photo);
  const backdrop = lay.bg ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="bgphoto" src={lay.bg} alt="" draggable={false} />
      <span className="bgdim" style={{ opacity: lay.dim / 100 }} />
    </>
  ) : null;
  const freeText = !hideText && free ? <div className="freelayer">{ELS.map((e) => placed(e.id))}</div> : null;

  const cls = ["gcard", scene ? `sc sc-${scene}` : "mo", lay.bg ? "photobg" : ""].filter(Boolean).join(" ");
  const style = { background: d.a, color: d.b, borderColor: d.b, ...fontVars };

  if (scene) {
    const base = `/scenes/${scene}`;
    return (
      <article className={cls} data-font={f?.id} style={style}>
        <div className={`scene scene-${scene}`}>
          {backdrop ??
            SCENE_LAYERS[scene].map(([c, file]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c} className={`ly ${c}`} src={file.startsWith("/") ? file : `${base}/${file}.webp`} alt="" />
            ))}
          {!free && back}
          {!hideText && !free && (
            <>
              <div className="stxt">{inFlow("gk")}{inFlow("names")}{inFlow("occ")}</div>
              <div className="sdet">{inFlow("when")}{inFlow("venue")}{inFlow("msg")}</div>
            </>
          )}
          {!free && front}
        </div>
        {free && back}
        {freeText}
        {free && front}
      </article>
    );
  }

  return (
    <article className={cls} data-font={f?.id} style={style}>
      {backdrop ?? <div className="gart" dangerouslySetInnerHTML={{ __html: artSvg(d, { noName: true, crop: true }) }} />}
      {back}
      {!hideText && !free && <div className="gin">{ELS.map((e) => inFlow(e.id))}</div>}
      {freeText}
      {front}
    </article>
  );
}
