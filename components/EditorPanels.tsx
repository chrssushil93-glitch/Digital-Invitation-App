"use client";
import type { CSSProperties } from "react";
import {
  ArrowDown, ArrowUp, CalendarClock, Eye, EyeOff, Flower2, Heart, ImageIcon, ImagePlus, Layers, Lock, LockOpen,
  MapPin, MessageSquareText, PaintBucket, Shapes, Sparkles, Tag, Type, type LucideIcon,
} from "lucide-react";
import CardIcon from "@/components/CardIcon";
import { useCardEditor, type NewItem } from "@/components/CardEditor";
import { useWizard } from "@/components/Wizard";
import { artImage, cardColours, designTheme, langOf } from "@/components/CardItems";
import {
  ART, ART_GROUPS, ICON_IDS, ICON_LABEL, PAPERS, SHAPE_KINDS, TEXT_PRESETS, artBy, paperBy, textOf,
  type ArtPreset, type Colour, type ShapeKind,
} from "@/lib/cardart";
import { designBy } from "@/lib/designs";
import { stackFor } from "@/lib/docfonts";
import { colorOf, foilCss, type Theme } from "@/lib/doc";
import { ELS, MAX_PHOTOS, photoItems, type ElId, type Item } from "@/lib/layout";

export type ToolId = "text" | "elements" | "icons" | "shapes" | "photos" | "background" | "layers";
export const TOOLS: { id: ToolId; label: string; title: string; icon: LucideIcon }[] = [
  { id: "text", label: "Text", title: "Text", icon: Type },
  { id: "elements", label: "Elements", title: "Ornaments, dividers and stickers", icon: Flower2 },
  { id: "icons", label: "Icons", title: "Icons", icon: Heart },
  { id: "shapes", label: "Shapes", title: "Shapes and lines", icon: Shapes },
  { id: "photos", label: "Photos", title: "Photos", icon: ImagePlus },
  { id: "background", label: "Background", title: "Background", icon: PaintBucket },
  { id: "layers", label: "Layers", title: "Everything on the card", icon: Layers },
];

export const EL_ICON: Record<ElId, LucideIcon> = {
  gk: Sparkles, names: Type, occ: Tag, when: CalendarClock, venue: MapPin, msg: MessageSquareText,
};
export const KIND: Record<Item["t"], { label: string; icon: LucideIcon }> = {
  text: { label: "Text", icon: Type },
  art: { label: "Element", icon: Flower2 },
  icon: { label: "Icon", icon: Heart },
  shape: { label: "Shape", icon: Shapes },
  photo: { label: "Photo", icon: ImageIcon },
};

/** What to call an element in lists: its own words, or what it is. */
export function itemLabel(it: Item): string {
  switch (it.t) {
    case "text": {
      const line = it.text.split("\n").find((l) => l.trim()) ?? "";
      return line.length > 34 ? `${line.slice(0, 32).trimEnd()}…` : line || "Empty text";
    }
    case "art":
      return artBy(it.k)?.label ?? "Element";
    case "icon":
      return `${ICON_LABEL[it.k]} icon`;
    case "shape":
      return SHAPE_KINDS.find((s) => s.id === it.k)?.label ?? "Shape";
    case "photo":
      return "Photo";
  }
}

/**
 * The colours added elements are drawn in on this card (the template's, adjusted to the host's paper,
 * or white over their photo) and the card's background for the tiles they are shown on, so the panels
 * show each element as it will look on the card.
 */
export function useLook(): { theme: Theme; tile: string } {
  const { inv, layout } = useCardEditor();
  const base = designTheme(designBy(inv.design));
  const colours = cardColours(base, layout);
  return { theme: colours.items, tile: layout.bg ? "#2e2824" : colours.paper?.css ?? base.bg };
}

/** A colour as CSS for lettering: foil as a gradient clipped to the letters. */
export function inkStyle(c: Colour, t: Theme): CSSProperties {
  return c === "foil" && t.foil
    ? { backgroundImage: foilCss(t), WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }
    : { color: colorOf(c, t, false) };
}

export function PanelSection({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="psec">
      <div className="psechead">
        <h4>{title}</h4>
        {aside && <span className="psecaside">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** A button that opens the file picker for a photo. */
export function FileButton({ label, busyLabel, busy, disabled, onFile, className = "btn ghost block" }: {
  label: string; busyLabel: string; busy: boolean; disabled: boolean; onFile(f: File): void; className?: string;
}) {
  return (
    <label className={`${className} filebtn`} aria-disabled={disabled || undefined}>
      {busy ? <span className="spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
      <span>{busy ? busyLabel : label}</span>
      <input
        type="file" accept="image/*" disabled={disabled}
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}

// ---------------------------------------------------------------- text

function TextPanel({ onAdded }: { onAdded(): void }) {
  const ed = useCardEditor();
  const { go } = useWizard();
  const { theme, tile } = useLook();
  return (
    <>
      <PanelSection title="Add a line">
        <div className="tpresets">
          {TEXT_PRESETS.map((p) => {
            const text = textOf(p.text, ed.lang);
            const px = Math.round(Math.min(30, Math.max(p.caps ? 12 : 15, p.s * 0.36)));
            const style: CSSProperties = {
              fontFamily: stackFor(theme[p.f], langOf(ed.lang, text)), fontSize: px,
              ...(p.caps ? { textTransform: "uppercase", letterSpacing: `${p.ls ?? 0.1}em` } : {}),
              ...(p.it ? { fontStyle: "italic" } : {}),
              ...inkStyle(p.c, theme),
            };
            return (
              <button
                type="button" key={p.id} className="tpreset" style={{ background: tile }} aria-label={`Add ${p.label.toLowerCase()}`}
                onClick={() => {
                  ed.add({
                    t: "text", text, f: p.f, s: p.s, c: p.c, w: p.w,
                    ...(p.caps ? { caps: true } : {}), ...(p.ls ? { ls: p.ls } : {}), ...(p.it ? { it: true } : {}),
                  });
                  onAdded();
                }}
              >
                <span style={style}>{text}</span>
              </button>
            );
          })}
        </div>
      </PanelSection>
      <PanelSection title="Your invitation's own text">
        <p className="note">The names, date and venue come from Details. Pick them on the card to move, resize or animate them.</p>
        <button type="button" className="btn ghost small" onClick={() => go("details")}>Change the details</button>
      </PanelSection>
    </>
  );
}

// ---------------------------------------------------------------- ornaments, dividers and stickers

const HANGING = new Set(["toran", "swag", "lights", "strand", "bells", "kandil", "fanoos"]);
/** Where an element lands: things that hang from the top edge at the top, whole-card frames in the middle. */
function placeFor(p: ArtPreset): { y?: number } {
  const h = ((p.dw / 100) * 900 * (p.h0 / p.w0) * 100) / 1600;
  if (HANGING.has(p.orn)) return { y: Math.round(h / 2) };
  return h > 70 ? { y: 50 } : {};
}

function ElementsPanel({ onAdded }: { onAdded(): void }) {
  const ed = useCardEditor();
  const { theme, tile } = useLook();
  return (
    <>
      {ART_GROUPS.map((g) => (
        <PanelSection key={g.id} title={g.label} aside={g.id === "sticker" ? "In their own colours" : "In the template's colours"}>
          <div className={`artgrid g-${g.id}`}>
            {ART.filter((a) => a.group === g.id).map((p) => (
              <button
                type="button" key={p.id} className="artopt" style={{ background: tile }} title={p.label} aria-label={`Add ${p.label.toLowerCase()}`}
                onClick={() => {
                  ed.add({ t: "art", k: p.id, w: p.dw, ...placeFor(p) });
                  onAdded();
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={artImage(p, {}, theme)} alt="" width={p.w0} height={p.h0} loading="lazy" decoding="async" draggable={false} />
              </button>
            ))}
          </div>
        </PanelSection>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- icons

function IconsPanel({ onAdded }: { onAdded(): void }) {
  const ed = useCardEditor();
  const { theme, tile } = useLook();
  const groups = [
    { title: "Occasions", ids: ICON_IDS.slice(0, 18) },
    { title: "Details", ids: ICON_IDS.slice(18) },
  ];
  return (
    <>
      {groups.map((g) => (
        <PanelSection key={g.title} title={g.title}>
          <div className="icongrid">
            {g.ids.map((k) => (
              <button
                type="button" key={k} className="iconopt" style={{ background: tile, color: colorOf("accent", theme, false) }}
                title={ICON_LABEL[k]} aria-label={`Add ${ICON_LABEL[k].toLowerCase()} icon`}
                onClick={() => {
                  ed.add({ t: "icon", k, c: "accent", w: 12 });
                  onAdded();
                }}
              >
                <CardIcon k={k} />
              </button>
            ))}
          </div>
        </PanelSection>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- shapes

/** A new shape: plaques in the paper's colour with a fine line, a solid circle, and lines in the template's accent. */
export function newShape(k: ShapeKind): NewItem {
  const h = SHAPE_KINDS.find((s) => s.id === k)?.h ?? 1;
  switch (k) {
    case "line":
      return { t: "shape", k, h: 0, fill: "", stroke: "accent", sw: 3, w: 50 };
    case "ring":
      return { t: "shape", k, h, fill: "", stroke: "accent", sw: 4, w: 30 };
    case "frame":
      return { t: "shape", k, h, fill: "", stroke: "foil", sw: 3, w: 80, y: 50 };
    case "circle":
      return { t: "shape", k, h, fill: "accent", stroke: "", sw: 0, w: 28 };
    case "arch":
      return { t: "shape", k, h, fill: "bg", stroke: "foil", sw: 3, w: 56 };
    default:
      return { t: "shape", k, h, fill: "bg", stroke: "accent", sw: 2, w: 70 };
  }
}

function ShapePreview({ k, theme }: { k: ShapeKind; theme: Theme }) {
  const n = newShape(k) as Extract<NewItem, { t: "shape" }>;
  const fill = !n.fill ? "transparent" : n.fill === "foil" ? foilCss(theme) : colorOf(n.fill, theme, false);
  const stroke = n.stroke ? (n.stroke === "foil" ? colorOf("foil", theme, false) : colorOf(n.stroke, theme, false)) : "";
  if (k === "line") return <span className="shp line" style={{ background: stroke }} />;
  const style: CSSProperties = {
    aspectRatio: `1 / ${n.h}`, background: fill, ...(stroke ? { border: `2px solid ${stroke}` } : {}),
    ...(k === "frame" && stroke ? { outline: `1px solid ${stroke}`, outlineOffset: -6 } : {}),
  };
  return <span className={`shp ${k}`} style={style} />;
}

function ShapesPanel({ onAdded }: { onAdded(): void }) {
  const ed = useCardEditor();
  const { theme, tile } = useLook();
  return (
    <PanelSection title="Add a shape" aside="Starts behind the text">
      <div className="shapegrid">
        {SHAPE_KINDS.map((s) => (
          <button
            type="button" key={s.id} className="shapeopt" style={{ background: tile }} aria-label={`Add ${s.label.toLowerCase()}`}
            onClick={() => {
              ed.add(newShape(s.id));
              onAdded();
            }}
          >
            <ShapePreview k={s.id} theme={theme} />
            <span className="shapename">{s.label}</span>
          </button>
        ))}
      </div>
    </PanelSection>
  );
}

// ---------------------------------------------------------------- photos

function SignInFirst() {
  const { loginHref } = useCardEditor();
  return loginHref ? (
    <div className="pempty">
      <ImagePlus aria-hidden="true" />
      <p>Sign in to add your own photos. What you have made so far stays on this device.</p>
      <a className="btn small" href={loginHref}>Sign in</a>
    </div>
  ) : (
    <div className="pempty">
      <ImagePlus aria-hidden="true" />
      <p>Photos cannot be added while your account is on hold.</p>
    </div>
  );
}

function PhotosPanel({ onAdded }: { onAdded(): void }) {
  const ed = useCardEditor();
  const photos = photoItems(ed.layout);
  if (!ed.canUpload) return <PanelSection title="Your photos"><SignInFirst /></PanelSection>;
  const full = photos.length >= MAX_PHOTOS;
  return (
    <PanelSection title="Your photos" aside={`${photos.length} of ${MAX_PHOTOS}`}>
      <FileButton
        label={full ? "This card has all its photos" : "Upload a photo"} busyLabel="Adding your photo…" busy={ed.busy === "photo"}
        disabled={!!ed.busy || full} onFile={(f) => void ed.upload(f, "photo").then(onAdded)}
      />
      <p className="hint">
        Any photo from your phone or computer; large ones are made smaller first.<span className="onlyhover"> You can also drop a photo onto the card.</span>
      </p>
      {photos.length > 0 ? (
        <div className="photogrid">
          {photos.map((p) => (
            <button
              type="button" key={p.id} className="photoopt" aria-pressed={ed.sel?.kind === "item" && ed.sel.id === p.id}
              aria-label="Pick this photo on the card" onClick={() => ed.select({ kind: "item", id: p.id })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt="" loading="lazy" decoding="async" draggable={false} />
            </button>
          ))}
        </div>
      ) : (
        <p className="note">Couples often add one photo of the two of them; a birthday card looks lovely with the birthday child.</p>
      )}
    </PanelSection>
  );
}

// ---------------------------------------------------------------- background

function BackgroundPanel() {
  const ed = useCardEditor();
  const { layout } = ed;
  const base = designTheme(designBy(ed.inv.design));
  const own = !layout.bg && !layout.paper;
  const hex = /^#[0-9a-f]{6}$/i.test(layout.paper) ? layout.paper : "";
  return (
    <>
      <PanelSection title="Paper">
        <div className="papers">
          <button type="button" className="paperopt" aria-pressed={own} onClick={() => !own && ed.setBackground({ paper: "", bg: "" })}>
            <span className="papersw tplsw" style={{ background: base.bg }}><Flower2 aria-hidden="true" /></span>
            <span className="papername">Template</span>
          </button>
          {PAPERS.map((p) => (
            <button
              type="button" key={p.id} className="paperopt" aria-pressed={!layout.bg && layout.paper === p.id}
              onClick={() => ed.setBackground({ paper: p.id, bg: "" })}
            >
              <span className="papersw" style={{ background: p.css }} />
              <span className="papername">{p.label}</span>
            </button>
          ))}
          <label className="paperopt" data-on={(!layout.bg && !!hex) || undefined}>
            <span className={`papersw ownsw${hex ? " set" : ""}`} style={hex ? { background: hex } : undefined}>
              <input
                type="color" value={hex || "#f3e3c7"} aria-label="Your own paper colour"
                onChange={(e) => ed.setBackground({ paper: e.target.value, bg: "" }, "paper")}
              />
            </span>
            <span className="papername">Custom</span>
          </label>
        </div>
        <p className="hint">A paper of your own replaces the template&apos;s artwork; its text turns light or dark to stay readable.</p>
      </PanelSection>
      <PanelSection title="Your photo">
        {!ed.canUpload ? (
          <SignInFirst />
        ) : layout.bg ? (
          <div className="bgnow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="bgthumb" src={layout.bg} alt="" />
            <div className="ctl">
              <div className="ctlhead"><label htmlFor="bg-dim">Darken</label><output htmlFor="bg-dim">{layout.dim}%</output></div>
              <input id="bg-dim" type="range" min={0} max={80} step={1} value={layout.dim} aria-valuetext={`${layout.dim}%`}
                onChange={(e) => ed.setBackground({ dim: Number(e.target.value) }, "dim")} />
            </div>
            <div className="row">
              <FileButton className="btn ghost small" label="Change photo" busyLabel="Adding…" busy={ed.busy === "bg"} disabled={!!ed.busy}
                onFile={(f) => void ed.upload(f, "bg")} />
              <button type="button" className="btn quiet small dangerbtn" onClick={() => ed.setBackground({ bg: "" })}>Remove photo</button>
            </div>
          </div>
        ) : (
          <>
            <FileButton label="Use a photo as the background" busyLabel="Adding the background…" busy={ed.busy === "bg"} disabled={!!ed.busy}
              onFile={(f) => void ed.upload(f, "bg")} />
            <p className="hint">It fills the card behind everything; the text turns white over it.</p>
          </>
        )}
      </PanelSection>
    </>
  );
}

// ---------------------------------------------------------------- layers

function LayerRow({ icon: Icon, label, on, hidden, lock, onPick, children }: {
  icon: LucideIcon; label: string; on: boolean; hidden?: boolean; lock?: boolean; onPick(): void; children?: React.ReactNode;
}) {
  return (
    <li className={`lrow${on ? " on" : ""}${hidden ? " off" : ""}`}>
      <button type="button" className="lpick" aria-pressed={on} onClick={onPick}>
        <Icon aria-hidden="true" />
        <span>{label}</span>
        {lock && <Lock className="lstate" aria-label="Locked" />}
        {hidden && <EyeOff className="lstate" aria-label="Hidden" />}
      </button>
      <span className="ltools">{children}</span>
    </li>
  );
}

function LayersPanel() {
  const ed = useCardEditor();
  const { layout, sel } = ed;
  const items = layout.items;
  const side = (front: boolean) => items.filter((i) => !!i.front === front).reverse();
  const canMove = (it: Item, dir: 1 | -1) => {
    const i = items.indexOf(it);
    for (let j = i + dir; j >= 0 && j < items.length; j += dir) if (!!items[j].front === !!it.front) return true;
    return false;
  };
  const itemRow = (it: Item) => {
    const label = itemLabel(it);
    return (
      <LayerRow key={it.id} icon={KIND[it.t].icon} label={label} lock={it.lock}
        on={sel?.kind === "item" && sel.id === it.id} onPick={() => ed.select({ kind: "item", id: it.id })}>
        <button type="button" className="ltool" onClick={() => ed.restack(it.id, 1)} disabled={!canMove(it, 1)} aria-label={`Bring ${label} forward`} title="Forward">
          <ArrowUp />
        </button>
        <button type="button" className="ltool" onClick={() => ed.restack(it.id, -1)} disabled={!canMove(it, -1)} aria-label={`Send ${label} backward`} title="Backward">
          <ArrowDown />
        </button>
        <button type="button" className="ltool" aria-pressed={!!it.lock} onClick={() => ed.update(it.id, { lock: it.lock ? undefined : true })}
          aria-label={`Lock ${label}`} title={it.lock ? "Unlock" : "Lock"}>
          {it.lock ? <Lock /> : <LockOpen />}
        </button>
      </LayerRow>
    );
  };
  const front = side(true);
  const back = side(false);
  const paper = layout.paper ? paperBy(layout.paper)?.label ?? "Your colour" : "";
  return (
    <>
      <p className="note lnote">Top of the list is in front. Pick a row to change it on the card.</p>
      {front.length > 0 && (
        <PanelSection title="In front of the text"><ul className="lrows">{front.map(itemRow)}</ul></PanelSection>
      )}
      <PanelSection title="The invitation's text">
        <ul className="lrows">
          {ELS.filter((e) => ed.present.includes(e.id)).map((e) => {
            const b = layout.els[e.id] ?? {};
            return (
              <LayerRow key={e.id} icon={EL_ICON[e.id]} label={e.label} lock={b.lock} hidden={b.hide}
                on={sel?.kind === "el" && sel.id === e.id} onPick={() => ed.select({ kind: "el", id: e.id })}>
                {e.id !== "names" && (
                  <button type="button" className="ltool" aria-pressed={!!b.hide} onClick={() => ed.updateEl(e.id, { hide: b.hide ? undefined : true })}
                    aria-label={`Hide ${e.label.toLowerCase()}`} title={b.hide ? "Show" : "Hide"}>
                    {b.hide ? <EyeOff /> : <Eye />}
                  </button>
                )}
                <button type="button" className="ltool" aria-pressed={!!b.lock} onClick={() => ed.updateEl(e.id, { lock: b.lock ? undefined : true })}
                  aria-label={`Lock ${e.label.toLowerCase()}`} title={b.lock ? "Unlock" : "Lock"}>
                  {b.lock ? <Lock /> : <LockOpen />}
                </button>
              </LayerRow>
            );
          })}
        </ul>
      </PanelSection>
      {back.length > 0 && (
        <PanelSection title="Behind the text"><ul className="lrows">{back.map(itemRow)}</ul></PanelSection>
      )}
      <p className="lbg">
        <PaintBucket aria-hidden="true" />
        <span>Background: {layout.bg ? "your photo" : paper ? `${paper} paper` : "the template's artwork"}</span>
      </p>
    </>
  );
}

/** One tool's panel: beside the card on wide screens, in a sheet from the bottom on phones. */
export default function Panel({ tool, onAdded }: { tool: ToolId; onAdded(): void }) {
  switch (tool) {
    case "text":
      return <TextPanel onAdded={onAdded} />;
    case "elements":
      return <ElementsPanel onAdded={onAdded} />;
    case "icons":
      return <IconsPanel onAdded={onAdded} />;
    case "shapes":
      return <ShapesPanel onAdded={onAdded} />;
    case "photos":
      return <PhotosPanel onAdded={onAdded} />;
    case "background":
      return <BackgroundPanel />;
    case "layers":
      return <LayersPanel />;
  }
}
