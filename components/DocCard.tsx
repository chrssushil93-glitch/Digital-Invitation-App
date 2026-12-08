import { cloneElement, type CSSProperties, type ReactElement } from "react";
import { catLabel, type Lang } from "@/lib/designs";
import { G } from "@/lib/i18n";
import { fontFor, fontStack } from "@/lib/fonts";
import { ELS, cleanLayout, isFree, type ElId, type Photo } from "@/lib/layout";
import { stackFor, scaleOf } from "@/lib/docfonts";
import {
  AH, AW, artOf, colorOf, fitFactor, foilCss, fontOf, hasDeva, linesOf, setStyle, tr,
  type Block, type Doc, type Item, type TStyle, type Theme,
} from "@/lib/doc";
import type { InviteData } from "@/components/InviteCard";

/** Artboard units as a share of the card's width (font sizes, gaps) or of its width and height (boxes). */
const cqw = (u: number) => `${Math.round((u / AW) * 100000) / 1000}cqw`;
/** A length in a column, shrunk with the column's type when it has to fit (--fit, see column()). */
const fitted = (u: number) => `calc(${cqw(u)} * var(--fit, 1))`;
type ElItem = Extract<Item, { k: "el" }>;
const pctX = (u: number) => `${Math.round((u / AW) * 100000) / 1000}%`;
const pctY = (u: number) => `${Math.round((u / AH) * 100000) / 1000}%`;

type Vars = { ff: string; fs: number; lh: number; fw?: number; ls?: string; tt?: string; fi?: string; o?: number; c: string; foil: boolean };

/** How one piece of text is set, as values for the CSS variables of .dt (see invite.css). */
function textVars(st: TStyle, t: Theme, lang: Lang, fit = 1): Vars {
  const s = setStyle(st, t, lang);
  return {
    ff: stackFor(s.font, lang, s.deva),
    fs: Math.round(((s.size * fit) / (AW / 100)) * 1000) / 1000,
    lh: s.lh,
    ...(st.wt ? { fw: st.wt } : {}),
    ...(s.ls ? { ls: `${s.ls}em` } : {}),
    ...(s.caps ? { tt: "uppercase" } : {}),
    ...(s.it ? { fi: "italic" } : {}),
    ...(st.o !== undefined ? { o: st.o } : {}),
    c: colorOf(st.c, t, false),
    foil: st.c === "foil" && !!t.foil,
  };
}

/** The variables under a prefix: "--ff", "--fs"… for a piece, "--a-ff"… for the word joining the names. */
function cssVars(v: Vars, prefix = "--"): CSSProperties {
  const out: Record<string, string | number> = {};
  for (const [k, val] of Object.entries(v)) if (k !== "foil" && val !== undefined) out[`${prefix}${k}`] = val as string | number;
  return out as CSSProperties;
}

/**
 * A card drawn from a template document (lib/doc.ts) with the host's details: the artwork as two image
 * layers (behind and in front of the text), the text as real text in columns, and the host's own
 * arrangement on top, exactly as InviteCard does for the original designs. Every size is a share of the
 * card's width, so the editor's preview, a gallery thumbnail and the guest's card are the same card.
 */
export default function DocCard({
  inv, lang, doc, id, hideText = false, lazy = false,
}: { inv: InviteData; lang: Lang; doc: Doc; id?: string; hideText?: boolean; lazy?: boolean }) {
  const g = G[lang];
  const t = doc.theme;
  const page = doc.pages[0];
  const lay = cleanLayout(inv.layout);
  const free = isFree(lay);
  const photoBg = !!lay.bg;
  const art = artOf(doc, id);
  const load = lazy ? ("lazy" as const) : undefined;

  // The host's font for the names, at the size the template's own would have.
  const f = fontFor(lang, inv.font);
  const namesItem = page.els.flatMap((e) => (e.t === "block" ? e.items : [])).find((it) => it.k === "el" && it.el === "names") as
    | ElItem
    | undefined;
  const namesFont = namesItem ? fontOf(namesItem.f, t) : t.script;
  const fontVars = f ? ({ "--nf": fontStack(f), "--nw": f.weight, "--nk": f.scale / scaleOf(namesFont) } as CSSProperties) : {};

  /** The rules a text is set by: Devanagari's wherever it is in Devanagari, the template's own otherwise. */
  const tl = (...texts: string[]): Lang => (texts.some(hasDeva) ? (lang === "en" ? "hi" : lang) : "en");
  const when = (sep: string) => [inv.date_text, inv.time_text].filter(Boolean).join(sep);
  const hostS = (id: ElId) => lay.els[id]?.s ?? 1;
  const size = (id: ElId) => (lay.els[id]?.s ? ({ "--s": lay.els[id]!.s } as CSSProperties) : {});
  /** The height a text takes, in artboard units, at its size times k. */
  const textH = (text: string, st: TStyle, boxW: number, k: number) => {
    const s = setStyle(st, t, tl(text));
    const px = s.size * k;
    return linesOf(text, px, boxW, s.font, { caps: s.caps, ls: s.ls, deva: s.deva, wt: s.wt }) * px * s.lh;
  };

  /**
   * One bound piece of the invitation, set in its item's style, with the height it takes; no node when the
   * host left it empty. mode: "el" in a column, marked for the editor and at the host's size; "ghost" an
   * unmarked stand-in at the template's size; "free" inside the editor's placed wrapper, which carries the
   * mark and the host's size itself.
   */
  const piece = (it: ElItem, boxW: number, mode: "el" | "ghost" | "free"): { node: ReactElement | null; h: number } => {
    const id = it.el;
    const hs = mode === "el" ? hostS(id) : 1;
    const attrs = (extra: CSSProperties, cls: string) => ({
      className: cls,
      style: { ...extra, ...(mode === "el" ? size(id) : {}) },
      ...(mode === "el" ? { "data-el": id } : {}),
    });
    const none = { node: null, h: 0 };
    switch (id) {
      case "names": {
        if (!inv.n1 && !inv.n2) return none;
        const opt = it.names ?? { layout: "stack" };
        const amp = opt.amp?.text ? tr(opt.amp.text, lang) : "&";
        const ampStyle = { ...it, c: undefined, ...opt.amp, f: opt.amp?.f ?? it.f, s: opt.amp?.s ?? it.s * 0.4 } as TStyle;
        const nl = tl(inv.n1, inv.n2);
        const s = setStyle(it, t, nl);
        const inline = opt.layout === "inline";
        const longest = inline ? [inv.n1, amp, inv.n2].filter(Boolean).join(" ") : [inv.n1, inv.n2].sort((a, b) => b.length - a.length)[0];
        const k = it.lines ? fitFactor(longest, s.size, boxW, s.font, { caps: s.caps, ls: s.ls, deva: s.deva, wt: s.wt, lines: it.lines, lang: nl }) : 1;
        const v = textVars(it, t, nl, k);
        const a = textVars(ampStyle, t, tl(amp), k);
        const both = !!(inv.n1 && inv.n2);
        const ampSet = setStyle(ampStyle, t, tl(amp));
        const h = inline
          ? textH(longest, it, boxW, k * hs)
          : [inv.n1, inv.n2].filter(Boolean).reduce((sum, n) => sum + textH(n, it, boxW, k * hs), 0) +
            (both ? ampSet.size * k * hs * (ampSet.lh + 0.2) : 0);
        // "dn-stack" / "dn-inline": not the site's own .stack utility, which would add its gap between the names
        const cls = `dt dnames dn-${opt.layout}${v.foil ? " foil" : ""}${a.foil ? " ampfoil" : ""}`;
        return {
          h,
          node: (
            <div {...attrs({ ...cssVars(v), ...cssVars(a, "--a-") }, cls)}>
              {inv.n1 && <span className="dn">{inv.n1}</span>}
              {both && <span className="damp">{amp}</span>}
              {inv.n2 && <span className="dn">{inv.n2}</span>}
            </div>
          ),
        };
      }
      case "when": {
        const text = when(it.sep ?? " · ");
        if (!text) return none;
        const v = textVars(it, t, tl(text));
        const cls = `dt${v.foil ? " foil" : ""}`;
        if (it.when === "stack" && inv.date_text && inv.time_text)
          return {
            h: textH(inv.date_text, it, boxW, hs) + textH(inv.time_text, it, boxW, hs),
            node: (
              <p {...attrs(cssVars(v), cls)}>
                <span className="dl">{inv.date_text}</span>
                <span className="dl">{inv.time_text}</span>
              </p>
            ),
          };
        return { h: textH(text, it, boxW, hs), node: <p {...attrs(cssVars(v), cls)}>{text}</p> };
      }
      default: {
        const text =
          id === "gk" ? (it.text ? tr(it.text, lang) : g.inv) : id === "occ" ? catLabel(inv.occ, lang) : id === "venue" ? inv.venue : inv.msg;
        if (!text) return none;
        const l = tl(text);
        const s = setStyle(it, t, l);
        const k = it.lines ? fitFactor(text, s.size, boxW, s.font, { caps: s.caps, ls: s.ls, deva: s.deva, wt: s.wt, lines: it.lines, lang: l }) : 1;
        const v = textVars(it, t, l, k);
        return { h: textH(text, it, boxW, k * hs), node: <p {...attrs(cssVars(v), `dt${v.foil ? " foil" : ""}`)}>{text}</p> };
      }
    }
  };

  const blocks = page.els.filter((e): e is Block => e.t === "block");

  /**
   * A text block's column, with its items and the share its type is set at: when what the host typed (or a
   * language's taller lines) would overflow the box, the whole column shrinks to fit it. ghost: stand-ins
   * for the bound pieces, which the host has placed freely.
   */
  const column = (b: Block, ghost: boolean) => {
    const el = page.els.indexOf(b);
    const parts = b.items.map((it, j): { node: ReactElement | null; h: number } => {
      switch (it.k) {
        case "el": {
          const p = piece(it, b.w, ghost ? "ghost" : "el");
          if (!p.node) return p;
          return { h: p.h, node: ghost ? <div key={j} className="dghost" aria-hidden="true">{p.node}</div> : cloneElement(p.node, { key: j }) };
        }
        case "text": {
          const text = tr(it.text, lang);
          const l = tl(text);
          const s = setStyle(it, t, l);
          const k = it.lines ? fitFactor(text, s.size, b.w, s.font, { caps: s.caps, ls: s.ls, deva: s.deva, wt: s.wt, lines: it.lines, lang: l }) : 1;
          const v = textVars(it, t, l, k);
          return { h: textH(text, it, b.w, k), node: <p key={j} className={`dt${v.foil ? " foil" : ""}`} style={cssVars(v)}>{text}</p> };
        }
        case "orn":
          return {
            h: (Math.min(it.w, b.w) / it.w) * it.h,
            node: (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={j} className="dorn" src={art.item(el, j)} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async"
                width={it.w} height={it.h}
                style={{ width: fitted(it.w), ...(it.o !== undefined ? { opacity: it.o } : {}) }} />
            ),
          };
        case "gap":
          return { h: it.h, node: <span key={j} className="dgap" style={{ height: fitted(it.h) }} aria-hidden="true" /> };
      }
    });
    const shown = parts.filter((p) => p.node);
    const need = shown.reduce((sum, p) => sum + p.h, 0) + (b.gap ?? 0) * Math.max(0, shown.length - 1);
    const fit = need > b.h ? Math.max(0.55, Math.floor((b.h / need) * 1000) / 1000) : 1;
    return { fit, nodes: shown.map((p) => p.node!) };
  };

  // Each column once, ghosted when the host has placed the pieces freely; the placed pieces keep their column's fit.
  const columns = blocks.map((b) => ({ b, ...column(b, free) }));
  const fitOf = new Map<ElId, number>();
  for (const { b, fit } of columns) for (const it of b.items) if (it.k === "el" && !fitOf.has(it.el)) fitOf.set(it.el, fit);

  const block = ({ b, fit, nodes }: (typeof columns)[number], i: number) => {
    const cls = ["dbox", b.v ?? "middle", b.align && b.align !== "center" ? b.align : ""].filter(Boolean).join(" ");
    const style = {
      left: pctX(b.x), top: pctY(b.y), width: pctX(b.w), height: pctY(b.h),
      ...(b.gap ? { gap: fitted(b.gap) } : {}),
      ...(fit < 1 ? { "--fit": fit } : {}),
    } as CSSProperties;
    return <div key={i} className={cls} style={style}>{nodes}</div>;
  };

  /** The bound pieces, each as the card editor places them when the host has moved text. */
  const placed = () => {
    const items = new Map<ElId, { it: ElItem; w: number }>();
    for (const b of blocks) for (const it of b.items) if (it.k === "el" && !items.has(it.el)) items.set(it.el, { it, w: b.w });
    return ELS.map(({ id }) => {
      const found = items.get(id);
      const p = found ? piece(found.it, found.w, "free").node : null;
      if (!p) return null;
      const box = lay.els[id] ?? {};
      const fit = fitOf.get(id) ?? 1;
      const style = {
        left: `${box.x ?? 50}%`, top: `${box.y ?? 50}%`, "--w": box.w ?? (found!.w / AW) * 100,
        ...(box.s ? { "--s": box.s } : {}),
        ...(fit < 1 ? { "--fit": fit } : {}),
      } as CSSProperties;
      return <div key={id} className="fel" data-el={id} style={style}>{p}</div>;
    });
  };

  const photo = (p: Photo) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={p.id} className={`photo ${p.shape}${p.front ? " front" : ""}`} data-photo={p.id} src={p.src} alt="" draggable={false}
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%` }} />
  );

  const style = { background: t.bg, color: t.ink, "--foil": foilCss(t), ...fontVars } as CSSProperties;
  const cls = ["gcard", "doc", photoBg ? "photobg" : "", doc.grain ? "grainy" : ""].filter(Boolean).join(" ");
  return (
    <article className={cls} data-font={f?.id} style={style}>
      {photoBg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="bgphoto" src={lay.bg} alt="" draggable={false} />
          <span className="bgdim" style={{ opacity: lay.dim / 100 }} />
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="dlayer" src={art.back} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
      )}
      {!photoBg && doc.grain ? <span className="dgrain" style={{ opacity: doc.grain }} aria-hidden="true" /> : null}
      {lay.photos.filter((p) => !p.front).map(photo)}
      {!hideText && columns.map(block)}
      {!hideText && free && <div className="freelayer">{placed()}</div>}
      {!photoBg && art.front && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="dlayer front" src={art.front} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
      )}
      {lay.photos.filter((p) => p.front).map(photo)}
    </article>
  );
}
