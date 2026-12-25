import { cloneElement, type CSSProperties, type ReactElement } from "react";
import { catLabel, occLine, type Lang } from "@/lib/designs";
import { G } from "@/lib/i18n";
import { fontFor, fontStack } from "@/lib/fonts";
import { ELS, cleanLayout, isFree, type ElId } from "@/lib/layout";
import { scaleOf } from "@/lib/docfonts";
import {
  AH, AW, artOf, colorOf, fitFactor, foilCss, fontOf, linesOf, setStyle, tr,
  type Block, type Depth, type Doc, type DocFx, type Item, type OrnEl, type TStyle,
} from "@/lib/doc";
import type { InviteData } from "@/components/InviteCard";
import CardItems, { animDelay, cardColours, cssVars, langOf, textVars } from "@/components/CardItems";

/** Artboard units as a share of the card's width (font sizes, gaps) or of its width and height (boxes). */
const cqw = (u: number) => `${Math.round((u / AW) * 100000) / 1000}cqw`;
/** A length in a column, shrunk with the column's type when it has to fit (--fit, see column()). */
const fitted = (u: number) => `calc(${cqw(u)} * var(--fit, 1))`;
type ElItem = Extract<Item, { k: "el" }>;
const pctX = (u: number) => `${Math.round((u / AW) * 100000) / 1000}%`;
const pctY = (u: number) => `${Math.round((u / AH) * 100000) / 1000}%`;

/**
 * A card drawn from a template document (lib/doc.ts) with the host's details: the artwork as two image
 * layers (behind and in front of the text), the text as real text in columns, and the host's own design
 * layer (lib/layout.ts) on top, exactly as InviteCard does for the original designs: what they added
 * behind and in front of the text, the pieces they moved, hid or animated, and a paper or photo of their
 * own in place of the artwork. Every size is a share of the card's width, so the editor's preview, a
 * gallery thumbnail and the guest's card are the same card.
 */
export default function DocCard({
  inv, lang, doc, id, hideText = false, lazy = false,
}: { inv: InviteData; lang: Lang; doc: Doc; id?: string; hideText?: boolean; lazy?: boolean }) {
  const g = G[lang];
  const page = doc.pages[0];
  const lay = cleanLayout(inv.layout);
  const free = isFree(lay);
  const photoBg = !!lay.bg;
  const colours = cardColours(doc.theme, lay);
  // the template's colours, or on the host's own paper, colours that stand out from it
  const t = colours.text;
  const ownBg = photoBg || !!colours.paper;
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
  const tl = (...texts: string[]): Lang => langOf(lang, ...texts);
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
    const anim = mode === "el" ? lay.els[id]?.anim : undefined;
    const attrs = (extra: CSSProperties, cls: string) => ({
      className: cls,
      style: { ...extra, ...(mode === "el" ? size(id) : {}), ...(anim ? { "--ad": `${ELS.findIndex((e) => e.id === id) * 150}ms` } : {}) },
      ...(mode === "el" ? { "data-el": id, "data-anim": anim } : {}),
    });
    const none = { node: null, h: 0 };
    // a piece the host hid is left out, and its column closes up
    if (lay.els[id]?.hide) return none;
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
        // a ring around the joining word stands 1.62 of its size across, with a little room above and below
        const ring = opt.amp?.ring;
        const h = inline
          ? textH(longest, it, boxW, k * hs)
          : [inv.n1, inv.n2].filter(Boolean).reduce((sum, n) => sum + textH(n, it, boxW, k * hs), 0) +
            (both ? ampSet.size * k * hs * (ring ? 1.9 : ampSet.lh + 0.2) : 0);
        // (a hairline takes the foil's middle colour: a gradient would not show at that width)
        const ringVar = ring ? { "--a-rc": colorOf(ring, t, false) } : {};
        // "dn-stack" / "dn-inline": not the site's own .stack utility, which would add its gap between the names
        const cls = `dt dnames dn-${opt.layout}${v.foil ? " foil" : ""}${a.foil ? " ampfoil" : ""}`;
        return {
          h,
          node: (
            <div {...attrs({ ...cssVars(v), ...cssVars(a, "--a-"), ...ringVar }, cls)}>
              {inv.n1 && <span className="dn">{inv.n1}</span>}
              {both && <span className={ring ? "damp ring" : "damp"}>{amp}</span>}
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
        const occ = catLabel(inv.occ, lang);
        const text =
          id === "gk" ? (it.text ? tr(it.text, lang) : g.inv)
          : id === "occ" ? (it.text ? occLine(tr(it.text, lang), inv.occ, lang) : occ)
          : id === "venue" ? inv.venue : inv.msg;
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
  // Every line carries its place in the reading order (--di), which a card opened behind a curtain brings
  // its lettering in by; the names count as three lines, a name, the word joining them and a name.
  let order = 0;
  const columns = blocks.map((b) => {
    const c = column(b, free);
    const nodes = c.nodes.map((n) => {
      const di = order;
      order += n.props.className?.includes("dnames") ? 3 : 1;
      return cloneElement(n, { style: { ...n.props.style, "--di": di } });
    });
    return { b, fit: c.fit, nodes };
  });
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
        ...(box.anim ? { "--ad": animDelay(box.y ?? 50) } : {}),
        "--di": ELS.findIndex((e) => e.id === id),
      } as CSSProperties;
      return <div key={id} className="fel" data-el={id} data-anim={box.anim} style={style}>{p}</div>;
    });
  };

  // the living layer belongs to the template's own scene: on the host's paper or photo there is none
  const fx = !ownBg ? doc.fx : undefined;
  // what a tap sets swinging on an opened card (OrnEl.swing): its layer turns about the middle of its top edge
  const swingEl = !ownBg ? (page.els.find((e) => e.t === "orn" && e.swing && e.depth) as OrnEl | undefined) : undefined;
  const swing = swingEl && {
    z: swingEl.depth!,
    style: { "--ox": pctX(swingEl.x + swingEl.w / 2), "--oy": pctY(swingEl.y) } as CSSProperties,
  };
  const swingBox = swingEl
    ? [swingEl.x / AW, swingEl.y / AH, swingEl.w / AW, swingEl.h / AH].map((v) => Math.round(v * 10000) / 100).join(" ")
    : undefined;
  const style = {
    background: colours.paper?.css ?? t.bg, color: t.ink, "--foil": foilCss(t), ...fontVars,
    ...(fx?.halo ? { "--halo": fx.halo } : {}),
  } as CSSProperties;
  // a card that opens behind a curtain brings its lettering in out of a blur (also when the host plays it)
  const cls = [
    "gcard", "doc", photoBg ? "photobg" : "", colours.paper ? "paperbg" : "", doc.grain ? "grainy" : "", fx?.halo ? "halo" : "",
    doc.intro === "curtain" ? "blurin" : "",
  ].filter(Boolean).join(" ");
  return (
    <article className={cls} data-font={f?.id} data-swing-box={swingBox} style={style}>
      {photoBg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="bgphoto" src={lay.bg} alt="" draggable={false} />
          <span className="bgdim" style={{ opacity: lay.dim / 100 }} />
        </>
      ) : !ownBg ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="dlayer" src={art.back} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
          {/* each depth in front of the back wall, nearest last (on an opened card they move against each other) */}
          {art.planes.map((p) =>
            swing?.z === p.z ? (
              // the layer that swings turns about its own pivot inside the layer that moves with the rest
              <div key={p.z} className="dlayer" data-z={p.z}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="dswing" data-swing="" style={swing.style} src={p.src} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.z} className="dlayer" data-z={p.z} src={p.src} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
            ),
          )}
        </>
      ) : null}
      {!photoBg && doc.grain ? <span className="dgrain" style={{ opacity: doc.grain }} aria-hidden="true" /> : null}
      {fx && <FxBack fx={fx} swing={swing} />}
      <CardItems items={lay.items} theme={colours.items} lang={lang} lazy={lazy} />
      {!hideText && columns.map(block)}
      {!hideText && free && <div className="freelayer">{placed()}</div>}
      {!ownBg && art.front && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="dlayer front" src={art.front} alt="" aria-hidden="true" draggable={false} loading={load} decoding="async" />
      )}
      <CardItems items={lay.items} theme={colours.items} lang={lang} lazy={lazy} front />
      {fx?.petals && <FxPetals n={fx.petals.n} cs={fx.petals.cs} />}
    </article>
  );
}

/** Repeatable numbers between 0 and 1 for the i-th light or petal, so every render places them alike. */
const jit = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const sec = (n: number) => `${Math.round(n * 100) / 100}s`;

/**
 * Behind the lettering: the dim that falls over the scene, flames that flicker and crystals that glint on
 * the artwork's own candles and chandelier (invite.css shows them moving only on an opened card). The
 * lights are gathered by the depth of the artwork they belong to (.fxz), so each group moves with its layer.
 */
function FxBack({ fx, swing }: { fx: DocFx; swing?: { z: Depth; style: CSSProperties } }) {
  const dim = fx.dim;
  const groups = new Map<number, ReactElement[]>();
  const add = (z: number | undefined, node: ReactElement) => groups.set(z ?? 0, [...(groups.get(z ?? 0) ?? []), node]);
  fx.flames?.forEach(([x, y, s, z], i) =>
    add(z, <i key={`f${i}`} className="fxfl"
      style={{ left: pctX(x), top: pctY(y), "--z": cqw(s), "--t": sec(0.9 + jit(i, 1) * 1.3), "--dl": sec(-jit(i, 2) * 2.2) } as CSSProperties} />),
  );
  fx.glints?.forEach(([x, y, s, z], i) =>
    add(z, <i key={`g${i}`} className="fxgl"
      style={{ left: pctX(x), top: pctY(y), "--z": cqw(s), "--t": sec(2.6 + jit(i, 3) * 2.8), "--dl": sec(jit(i, 4) * 4) } as CSSProperties} />),
  );
  return (
    <div className="dfx" aria-hidden="true">
      {dim && (
        <span className="fxdim"
          style={{ background: `radial-gradient(ellipse 72% 48% at 50% 54%,${hexA(dim.c, dim.o)},${hexA(dim.c, dim.o * 0.55)} 62%,${hexA(dim.c, dim.o * 0.25)})` }} />
      )}
      {[...groups].sort(([a], [b]) => a - b).map(([z, nodes]) => (
        <div key={z} className="fxz" data-z={z}>
          {swing?.z === z ? <div className="fxsw" data-swing="" style={swing.style}>{nodes}</div> : nodes}
        </div>
      ))}
    </div>
  );
}

/**
 * Petals drifting down over the whole card, each on its own path and in its own time (and, data-pc, the
 * colours of the petals a guest's tap bursts out of an opened card, components/useLiveScene.ts).
 */
function FxPetals({ n, cs }: { n: number; cs: string[] }) {
  return (
    <div className="dfx front" data-pc={cs.join(" ")} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="fxpt"
          style={{
            left: `${Math.round((4 + ((i + jit(i, 5) * 0.8) / n) * 92) * 10) / 10}%`,
            "--t": sec(9 + jit(i, 6) * 7),
            "--dl": sec(0.4 + (i % 7) * 1.1 + jit(i, 7) * 1.4),
            "--sx": cqw((jit(i, 8) - 0.5) * 120),
            "--r": `${Math.round(200 + jit(i, 9) * 420) * (i % 2 ? 1 : -1)}deg`,
            "--z": cqw(22 + jit(i, 10) * 16),
            "--pc": cs[i % cs.length],
          } as CSSProperties}>
          <b />
        </i>
      ))}
    </div>
  );
}

/** A #rrggbb colour at an opacity, as rgba(). */
function hexA(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  return `rgba(${m.slice(1).map((x) => parseInt(x, 16)).join(",")},${Math.round(a * 1000) / 1000})`;
}
