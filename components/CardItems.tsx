import type { CSSProperties, ReactElement } from "react";
import type { Design, Lang } from "@/lib/designs";
import { SCRIPT_LANG, scriptOf, scriptOfText } from "@/lib/langs";
import { stackFor } from "@/lib/docfonts";
import { classicTheme, colorOf, hasDeva, ornamentSvg, setStyle, svgUrl, type TStyle, type Theme } from "@/lib/doc";
import { artBy, paperOf, themeOnPaper, themeOnPhoto, type ArtPreset } from "@/lib/cardart";
import type { ArtItem, Item, Layout } from "@/lib/layout";
import CardIcon from "@/components/CardIcon";

/** Artboard units (the card is 900 wide) as a share of the card's width. */
export const cqw = (u: number) => `${Math.round((u / 9) * 1000) / 1000}cqw`;

export type Vars = { ff: string; fs: number; lh: number; fw?: number; ls?: string; tt?: string; fi?: string; o?: number; c: string; foil: boolean };

/** How one piece of text is set, as values for the CSS variables of .dt and .ctext (see invite.css). */
export function textVars(st: TStyle, t: Theme, lang: Lang, fit = 1): Vars {
  const s = setStyle(st, t, lang);
  return {
    ff: stackFor(s.font, lang, s.deva),
    fs: Math.round(((s.size * fit) / 9) * 1000) / 1000,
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
export function cssVars(v: Vars, prefix = "--"): CSSProperties {
  const out: Record<string, string | number> = {};
  for (const [k, val] of Object.entries(v)) if (k !== "foil" && val !== undefined) out[`${prefix}${k}`] = val as string | number;
  return out as CSSProperties;
}

/**
 * The rules a text is set by: those of the alphabet it is written in (the first Indian one among the
 * texts), whatever the invitation's language; Latin rules otherwise. Devanagari keeps the invitation's
 * language when that is Hindi or Marathi.
 */
export function langOf(lang: Lang, ...texts: string[]): Lang {
  const deva = (): Lang => (scriptOf(lang) === "deva" ? lang : "hi");
  for (const x of texts) {
    const sc = scriptOfText(x);
    if (sc === "deva") return deva();
    if (sc !== "latn") return SCRIPT_LANG[sc];
  }
  // dandas and the other Devanagari signs have always been set as Devanagari
  return texts.some(hasDeva) ? deva() : "en";
}

/**
 * The colours a card is drawn in once the host has changed its background: the template's own; on a
 * paper they chose, adjusted so text stands out from it; on their own photo, white for what they added.
 */
export function cardColours(t: Theme, lay: Layout) {
  const paper = !lay.bg && lay.paper ? paperOf(lay.paper) : null;
  const text = paper ? themeOnPaper(t, lay.paper) : t;
  return { paper, text, items: lay.bg ? themeOnPhoto(t) : text };
}

/** A design's colours and faces: its template's theme, or one made from an original design's two colours. */
export const designTheme = (d: Design): Theme => d.doc?.theme ?? classicTheme(d.a, d.b);

/** When an element arrives once the card opens: from the top of the card down, so it reads as one cascade. */
export const animDelay = (y: number) => `${Math.round(Math.min(100, Math.max(0, y)) * 12)}ms`;

const ART_URLS = new Map<string, string>();
/** An ornament, divider or sticker as an image, in the template's colours or its own; drawn once per look. */
export function artImage(p: ArtPreset, it: Pick<ArtItem, "c" | "c2" | "flip">, t: Theme): string {
  const c = it.c ?? p.c;
  const c2 = it.c2 ?? p.c2;
  const key = [p.id, c, c2, it.flip, t.ink, t.accent, t.soft, t.bg, t.foil?.join()].join("|");
  let v = ART_URLS.get(key);
  if (!v) {
    if (ART_URLS.size > 400) ART_URLS.clear();
    v = svgUrl(ornamentSvg({ orn: p.orn, w: p.w0, h: p.h0, c, c2, c3: p.c3, cs: p.cs, p: p.p }, t, it.flip));
    ART_URLS.set(key, v);
  }
  return v;
}

/** A shape as CSS: its proportions, fill, line and corners. */
function shapeStyle(it: Extract<Item, { t: "shape" }>, t: Theme): CSSProperties {
  const stroke = it.stroke ? colorOf(it.stroke, t, false) : "";
  const sw = it.sw > 0 ? cqw(it.sw) : "0px";
  if (it.k === "line") return { height: `max(1px, ${sw})`, background: stroke || colorOf("accent", t, false), borderRadius: 999 };
  const style: CSSProperties = {
    aspectRatio: `1 / ${it.h}`,
    background: !it.fill ? "transparent" : it.fill === "foil" && t.foil ? "var(--foil)" : colorOf(it.fill, t, false),
    ...(stroke && it.sw > 0 ? { border: `${sw} solid ${stroke}` } : {}),
  };
  switch (it.k) {
    case "round":
      style.borderRadius = `8% / ${Math.round((8 / it.h) * 100) / 100}%`;
      break;
    case "circle":
    case "ring":
      style.borderRadius = "50%";
      break;
    case "arch": {
      const v = `${Math.round((50 / it.h) * 100) / 100}%`;
      style.borderRadius = `50% 50% 0 0 / ${v} ${v} 0 0`;
      break;
    }
    case "frame":
      // a second, finer line just inside the first, as on a printed card
      if (stroke) Object.assign(style, { outline: `max(1px, calc(${sw} / 2)) solid ${stroke}`, outlineOffset: `calc(${sw} * -3)` });
      break;
  }
  return style;
}

function content(it: Item, t: Theme, lang: Lang, load?: "lazy"): ReactElement | null {
  switch (it.t) {
    case "text": {
      const l = langOf(lang, it.text);
      const v = textVars({ f: it.f, s: it.s, wt: it.wt, c: it.c, lh: it.lh, ls: it.ls, caps: it.caps, it: it.it }, t, l);
      const style = { ...cssVars(v), ...(it.al ? { "--al": it.al } : {}) } as CSSProperties;
      return <p className={`ctext${v.foil ? " foil" : ""}`} style={style}>{it.text}</p>;
    }
    case "art": {
      const p = artBy(it.k);
      if (!p) return null;
      // eslint-disable-next-line @next/next/no-img-element
      return <img className="cart" src={artImage(p, it, t)} width={p.w0} height={p.h0} alt="" draggable={false} loading={load} decoding="async" />;
    }
    case "icon":
      return (
        <span className="ciconbox" style={{ color: colorOf(it.c, t, false) }}>
          <CardIcon k={it.k} sw={it.sw ?? 1.6} />
        </span>
      );
    case "shape":
      return <span className="cshape" style={shapeStyle(it, t)} />;
    case "photo":
      // eslint-disable-next-line @next/next/no-img-element
      return <img className={`cphoto ${it.shape}`} src={it.src} alt="" draggable={false} loading={load} decoding="async" />;
  }
}

/**
 * What the host added to a card (lib/layout.ts items): text, ornaments, dividers, stickers, icons, shapes
 * and photos, each placed by its centre and width in % of the card, so it lands in the same place on the
 * editor's preview, a thumbnail and the guest's card. A card draws two layers of them: behind its text,
 * and (front) in front of it. Elements carry data-item so the editor can pick them up.
 */
export default function CardItems({ items, theme, lang, front = false, lazy = false }: {
  items: Item[]; theme: Theme; lang: Lang; front?: boolean; lazy?: boolean;
}) {
  const list = items.filter((i) => !!i.front === front);
  if (!list.length) return null;
  const load = lazy ? ("lazy" as const) : undefined;
  return (
    <div className={front ? "citems front" : "citems"}>
      {list.map((it) => {
        const node = content(it, theme, lang, load);
        if (!node) return null;
        const style = {
          left: `${it.x}%`, top: `${it.y}%`, width: `${it.w}%`,
          ...(it.r ? { rotate: `${it.r}deg` } : {}),
          ...(it.o !== undefined ? { "--o": it.o } : {}),
          ...(it.anim ? { "--ad": animDelay(it.y) } : {}),
        } as CSSProperties;
        return (
          <div key={it.id} className="citem" data-item={it.id} data-kind={it.t} data-anim={it.anim} style={style}>
            {node}
          </div>
        );
      })}
    </div>
  );
}
