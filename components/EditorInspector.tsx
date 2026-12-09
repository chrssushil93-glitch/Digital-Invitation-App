"use client";
import { useId, useState } from "react";
import {
  AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignLeft, AlignRight, Bold, BringToFront, CaseUpper, ChevronDown,
  Copy, Eye, EyeOff, FlipHorizontal2, FlipVertical2, Italic, Lock, LockOpen, MousePointer2, Play, RotateCcw, SendToBack, Trash2,
  type LucideIcon,
} from "lucide-react";
import { useCardEditor, type Text } from "@/components/CardEditor";
import { useWizard } from "@/components/Wizard";
import { langOf } from "@/components/CardItems";
import { EL_ICON, FileButton, KIND, itemLabel, useLook } from "@/components/EditorPanels";
import { ANIMS, SWATCHES, THEME_COLOURS, artBy, isAnim, type AnimId, type Colour } from "@/lib/cardart";
import type { Lang } from "@/lib/designs";
import { FONT_IDS, FONT_LABEL, stackFor, type TFontId } from "@/lib/docfonts";
import { colorOf, foilCss, type Theme } from "@/lib/doc";
import {
  ELS, SHAPES, SIZE_MAX, SIZE_MIN, TEXT_MAX, TEXT_MIN, MAX_TEXT,
  type ElId, type FontKey, type Item, type TextItem,
} from "@/lib/layout";

// ---------------------------------------------------------------- controls

export function Slider({ label, value, min, max, step = 1, fmt = String, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; fmt?(v: number): string; onChange(v: number): void;
}) {
  const id = useId();
  return (
    <div className="ctl">
      <div className="ctlhead">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{fmt(value)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={fmt(value)}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Tbtn({ icon: Icon, label, on, onClick, disabled, danger, title }: {
  icon: LucideIcon; label: string; on?: boolean; onClick(): void; disabled?: boolean; danger?: boolean; title?: string;
}) {
  return (
    <button type="button" className={`tbtn${danger ? " dangerbtn" : ""}`} aria-pressed={on} onClick={onClick} disabled={disabled} title={title ?? label}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Colours for an element: the template's own five (which change with the template), a row of colours
 * that suit invitations, and any colour of the host's own.
 */
export function ColourPicker({ label, value, onChange, theme, none }: {
  label: string; value: Colour | ""; onChange(c: Colour | ""): void; theme: Theme;
  /** Offer "none": true, or "off" to show it but not allow it (when the other colour is already none). */
  none?: boolean | "off";
}) {
  const hex = value.startsWith("#") ? value.toLowerCase() : "";
  const own = !!hex && !SWATCHES.some((s) => s.id === hex);
  return (
    <fieldset className="colours">
      <legend>{label}</legend>
      <div className="swrow">
        {none && (
          <button type="button" className="sw nonesw" aria-pressed={value === ""} disabled={none === "off"} onClick={() => onChange("")}
            title={none === "off" ? "A shape needs a fill or an outline" : "None"} aria-label="None" />
        )}
        {THEME_COLOURS.map((c) => (
          <button type="button" key={c.id} className="sw tsw" aria-pressed={value === c.id} title={`${c.label} (follows the template)`} aria-label={c.label}
            style={{ background: c.id === "foil" ? foilCss(theme) : colorOf(c.id, theme, false) }} onClick={() => onChange(c.id)} />
        ))}
        <span className="swgap" aria-hidden="true" />
        {SWATCHES.map((c) => (
          <button type="button" key={c.id} className="sw" aria-pressed={hex === c.id} title={c.label} aria-label={c.label}
            style={{ background: c.id }} onClick={() => onChange(c.id)} />
        ))}
        <label className={`sw ownsw${own ? " set" : ""}`} title="Your own colour" style={own ? { background: hex } : undefined}>
          <input type="color" value={hex || "#c9a24a"} aria-label={`${label}: your own colour`} onChange={(e) => onChange(e.target.value as Colour)} />
        </label>
      </div>
    </fieldset>
  );
}

const ROLES: { id: "display" | "body" | "script"; label: string }[] = [
  { id: "display", label: "Heading" },
  { id: "body", label: "Body" },
  { id: "script", label: "Script" },
];
const isRole = (f: FontKey): f is "display" | "body" | "script" => f === "display" || f === "body" || f === "script";

/** The typefaces, each written in itself: the template's three first (they change with it), then all of them. */
function FontList({ value, onChange, theme, lang, text }: { value: FontKey; onChange(f: FontKey): void; theme: Theme; lang: Lang; text: string }) {
  const [open, setOpen] = useState(false);
  const l = langOf(lang, text);
  const face = (f: FontKey): TFontId => (isRole(f) ? theme[f] : f);
  const cur = face(value);
  const listId = useId();
  const opt = (f: FontKey, name: string, sub?: string) => (
    <button type="button" key={f} className="fontopt" aria-pressed={value === f} onClick={() => onChange(f)}>
      <span className="fo-name" style={{ fontFamily: stackFor(face(f), l) }}>{name}</span>
      {sub && <span className="fo-sub">{sub}</span>}
    </button>
  );
  return (
    <div className="ctl fontsel">
      <span className="ctllabel">Font</span>
      <button type="button" className="fontcur" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        <span className="fo-name" style={{ fontFamily: stackFor(cur, l) }}>{FONT_LABEL[cur]}</span>
        {isRole(value) && <span className="fo-sub">Template {ROLES.find((r) => r.id === value)?.label.toLowerCase()}</span>}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="fontlist" id={listId}>
          <p className="fontgroup">This template&apos;s faces</p>
          {ROLES.map((r) => opt(r.id, FONT_LABEL[theme[r.id]], r.label))}
          <p className="fontgroup">All faces</p>
          {FONT_IDS.map((id) => opt(id, FONT_LABEL[id]))}
        </div>
      )}
    </div>
  );
}

/** How an element arrives when a guest opens the card; picking one plays the card to show it. */
function AnimPicker({ value, onChange }: { value?: AnimId; onChange(a: AnimId | undefined): void }) {
  const ed = useCardEditor();
  const id = useId();
  return (
    <div className="ctl">
      <label className="ctllabel" htmlFor={id}>Entrance</label>
      <div className="ctlrow">
        <select id={id} value={value ?? ""} onChange={(e) => {
          const a = isAnim(e.target.value) ? e.target.value : undefined;
          onChange(a);
          if (a) ed.play();
        }}>
          <option value="">None</option>
          {ANIMS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
        <button type="button" className="btn ghost small" onClick={ed.play} title="Play the card's entrances"><Play aria-hidden="true" /> Play</button>
      </div>
      <p className="hint">Plays when a guest opens the card. Sway and twinkle keep moving gently.</p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="igroup">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function Head({ icon: Icon, kind, title, children }: { icon: LucideIcon; kind: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="ihead">
      <span className="ikind"><Icon aria-hidden="true" /></span>
      <div className="ititle">
        <p className="ikindname">{kind}</p>
        <h3>{title}</h3>
      </div>
      <div className="iactions">{children}</div>
    </header>
  );
}

const noEnter = (e: React.KeyboardEvent) => {
  // Enter in a one-line field would send the whole invitation form.
  if (e.key === "Enter") e.preventDefault();
};

// ---------------------------------------------------------------- the invitation's own text

/** The wording of a piece of the invitation's text, kept in step with the details form. */
function Wording({ id }: { id: ElId }) {
  const ed = useCardEditor();
  const { go } = useWizard();
  const field = (name: keyof Text, label: string, max: number, first = false, rows = 0) => {
    const fid = `insp-${name}`;
    const v = String(ed.inv[name] ?? "");
    return (
      <div className="ctl">
        <label className="ctllabel" htmlFor={fid}>{label}</label>
        {rows ? (
          <textarea id={fid} rows={rows} maxLength={max} value={v} data-first={first || undefined} onChange={(e) => ed.setField(name, e.target.value)} />
        ) : (
          <input id={fid} type="text" maxLength={max} value={v} data-first={first || undefined} onKeyDown={noEnter}
            onChange={(e) => ed.setField(name, e.target.value)} />
        )}
      </div>
    );
  };
  switch (id) {
    case "names":
      return <>{field("n1", "Name", 80, true)}{field("n2", "Second name", 80)}</>;
    case "when":
      return <>{field("date_text", "Date, as written on the card", 60, true)}{field("time_text", "Time, as written on the card", 40)}</>;
    case "venue":
      return field("venue", "Venue", 160, true);
    case "msg":
      return field("msg", "Message", 500, true, 4);
    case "occ":
      return (
        <p className="note">
          Says the occasion you picked.{" "}
          <button type="button" className="linkbtn" onClick={() => go("occasion")}>Change the occasion</button>
        </p>
      );
    case "gk":
      return <p className="note">This line comes with the template. You can hide it if you would rather not have it.</p>;
  }
}

function ElInspector({ id }: { id: ElId }) {
  const ed = useCardEditor();
  const b = ed.elBox ?? {};
  const label = ELS.find((e) => e.id === id)?.label ?? "Text";
  const set = (patch: Parameters<typeof ed.updateEl>[1], tag = "", needFree = false) => ed.updateEl(id, patch, tag, needFree);
  return (
    <>
      <Head icon={EL_ICON[id]} kind="The invitation's text" title={label}>
        {id !== "names" && (
          <button type="button" className="iconbtn" aria-pressed={!!b.hide} onClick={() => set({ hide: b.hide ? undefined : true })}
            aria-label={b.hide ? `Show ${label.toLowerCase()}` : `Hide ${label.toLowerCase()}`} title={b.hide ? "Show" : "Hide"}>
            {b.hide ? <EyeOff /> : <Eye />}
          </button>
        )}
        <button type="button" className="iconbtn" aria-pressed={!!b.lock} onClick={() => set({ lock: b.lock ? undefined : true })}
          aria-label={b.lock ? "Unlock" : "Lock in place"} title={b.lock ? "Unlock" : "Lock in place"}>
          {b.lock ? <Lock /> : <LockOpen />}
        </button>
      </Head>
      {b.hide && (
        <p className="callout ishow">
          Hidden on the card. <button type="button" className="linkbtn" onClick={() => set({ hide: undefined })}>Show it again</button>
        </p>
      )}
      <Group title="Wording"><Wording id={id} /></Group>
      <Group title="Size and place">
        <Slider label="Size" value={b.s ?? 1} min={SIZE_MIN} max={SIZE_MAX} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set({ s: v === 1 ? undefined : v }, "size")} />
        {ed.free && b.x !== undefined && (
          <Slider label="Line width" value={b.w ?? 84} min={15} max={100} fmt={(v) => `${Math.round(v)}%`} onChange={(v) => set({ w: v }, "width")} />
        )}
        <div className="ctlrow flow">
          <Tbtn icon={AlignCenterVertical} label="Centre across" onClick={() => ed.centre("x")} disabled={b.lock} />
          <Tbtn icon={AlignCenterHorizontal} label="Centre down" onClick={() => ed.centre("y")} disabled={b.lock} />
        </div>
        {ed.free && (
          <button type="button" className="btn quiet small iback" onClick={ed.resetText}>
            <RotateCcw aria-hidden="true" /> Put all the text back in place
          </button>
        )}
      </Group>
      <Group title="Animation"><AnimPicker value={b.anim} onChange={(a) => set({ anim: a })} /></Group>
    </>
  );
}

// ---------------------------------------------------------------- added elements

function TextControls({ it }: { it: TextItem }) {
  const ed = useCardEditor();
  const { theme } = useLook();
  const up = (patch: Partial<TextItem>, tag = "") => ed.update(it.id, patch, tag);
  return (
    <>
      <div className="ctl">
        <label className="ctllabel" htmlFor="insp-text">Words</label>
        <textarea id="insp-text" data-first rows={3} maxLength={MAX_TEXT} value={it.text} onChange={(e) => up({ text: e.target.value }, "text")} />
        {!it.text.trim() && <p className="hint">Empty text is left out when you save.</p>}
      </div>
      <FontList value={it.f} onChange={(f) => up({ f })} theme={theme} lang={ed.lang} text={it.text} />
      <Slider label="Size" value={it.s} min={TEXT_MIN} max={TEXT_MAX} fmt={(v) => String(Math.round(v))} onChange={(v) => up({ s: v }, "size")} />
      <ColourPicker label="Colour" value={it.c} theme={theme} onChange={(c) => c && up({ c }, "colour")} />
      <div className="ctl">
        <span className="ctllabel">Style</span>
        <div className="ctlrow">
          <div className="seg iconseg" role="group" aria-label="Text style">
            <button type="button" aria-pressed={(it.wt ?? 400) >= 600} onClick={() => up({ wt: (it.wt ?? 400) >= 600 ? undefined : 700 })} aria-label="Bold" title="Bold"><Bold /></button>
            <button type="button" aria-pressed={!!it.it} onClick={() => up({ it: it.it ? undefined : true })} aria-label="Italic" title="Italic"><Italic /></button>
            <button type="button" aria-pressed={!!it.caps} onClick={() => up({ caps: it.caps ? undefined : true })} aria-label="Capitals" title="Capitals"><CaseUpper /></button>
          </div>
          <div className="seg iconseg" role="group" aria-label="Alignment">
            {([["start", AlignLeft, "Left"], [undefined, AlignCenter, "Centre"], ["end", AlignRight, "Right"]] as const).map(([al, Icon, name]) => (
              <button type="button" key={name} aria-pressed={it.al === al} onClick={() => up({ al })} aria-label={`Align ${name.toLowerCase()}`} title={name}><Icon /></button>
            ))}
          </div>
        </div>
      </div>
      <Slider label="Letter spacing" value={it.ls ?? 0} min={0} max={0.5} step={0.01} fmt={(v) => `${v.toFixed(2)} em`}
        onChange={(v) => up({ ls: v || undefined }, "ls")} />
      <Slider label="Line height" value={it.lh ?? 1.25} min={0.8} max={2.4} step={0.05} fmt={(v) => v.toFixed(2)}
        onChange={(v) => up({ lh: v === 1.25 ? undefined : v }, "lh")} />
    </>
  );
}

function KindControls({ it }: { it: Item }) {
  const ed = useCardEditor();
  const { theme } = useLook();
  const up = (patch: Partial<Item>, tag = "") => ed.update(it.id, patch, tag);
  switch (it.t) {
    case "text":
      return <TextControls it={it} />;
    case "art": {
      const p = artBy(it.k);
      const fx = it.flip?.includes("x") ?? false;
      const fy = it.flip?.includes("y") ?? false;
      const flip = (x: boolean, y: boolean) => up({ flip: x && y ? "xy" : x ? "x" : y ? "y" : undefined });
      return (
        <>
          {p?.tint ? (
            <>
              <ColourPicker label="Colour" value={it.c ?? p.c ?? "accent"} theme={theme} onChange={(c) => c && up({ c }, "colour")} />
              {p.c2 && <ColourPicker label="Second colour" value={it.c2 ?? p.c2} theme={theme} onChange={(c) => c && up({ c2: c }, "colour2")} />}
            </>
          ) : (
            <p className="note">Stickers keep their own colours, like a printed sticker.</p>
          )}
          <div className="ctl">
            <span className="ctllabel">Flip</span>
            <div className="ctlrow">
              <Tbtn icon={FlipHorizontal2} label="Left to right" on={fx} onClick={() => flip(!fx, fy)} />
              <Tbtn icon={FlipVertical2} label="Upside down" on={fy} onClick={() => flip(fx, !fy)} />
            </div>
          </div>
        </>
      );
    }
    case "icon":
      return (
        <>
          <ColourPicker label="Colour" value={it.c} theme={theme} onChange={(c) => c && up({ c }, "colour")} />
          <Slider label="Line weight" value={it.sw ?? 1.6} min={0.8} max={3} step={0.1} fmt={(v) => v.toFixed(1)}
            onChange={(v) => up({ sw: v === 1.6 ? undefined : v }, "sw")} />
        </>
      );
    case "shape": {
      const line = it.k === "line";
      return (
        <>
          {!line && (
            <ColourPicker label="Fill" value={it.fill} theme={theme} none={it.stroke ? true : "off"} onChange={(c) => up({ fill: c }, "fill")} />
          )}
          <ColourPicker label={line ? "Colour" : "Outline"} value={it.stroke} theme={theme} none={line ? false : it.fill ? true : "off"}
            onChange={(c) => up({ stroke: c, ...(c && !it.sw ? { sw: 2 } : {}) }, "stroke")} />
          {(line || it.stroke) && (
            <Slider label={line ? "Thickness" : "Outline weight"} value={it.sw} min={line ? 1 : 0} max={24} step={0.5} fmt={(v) => String(v)}
              onChange={(v) => up({ sw: v }, "sw")} />
          )}
          {!line && (
            <Slider label="Height" value={it.h} min={0.05} max={4} step={0.01} fmt={(v) => `${Math.round(v * 100)}% of the width`}
              onChange={(v) => up({ h: v }, "h")} />
          )}
        </>
      );
    }
    case "photo":
      return (
        <>
          <div className="ctl">
            <span className="ctllabel">Shape</span>
            <div className="seg wide" role="group" aria-label="Photo shape">
              {SHAPES.map((s) => (
                <button type="button" key={s.id} aria-pressed={it.shape === s.id} onClick={() => up({ shape: s.id })}>{s.label}</button>
              ))}
            </div>
          </div>
          {ed.canUpload && (
            <FileButton className="btn ghost small" label="Replace photo" busyLabel="Adding…" busy={ed.busy === "replace"} disabled={!!ed.busy}
              onFile={(f) => void ed.upload(f, "replace")} />
          )}
        </>
      );
  }
}

function ItemInspector({ it }: { it: Item }) {
  const ed = useCardEditor();
  const items = ed.layout.items;
  const i = items.indexOf(it);
  const canMove = (dir: 1 | -1) => {
    for (let j = i + dir; j >= 0 && j < items.length; j += dir) if (!!items[j].front === !!it.front) return true;
    return false;
  };
  const up = (patch: Partial<Item>, tag = "") => ed.update(it.id, patch, tag);
  return (
    <>
      <Head icon={KIND[it.t].icon} kind={KIND[it.t].label} title={itemLabel(it)}>
        <button type="button" className="iconbtn" onClick={() => ed.duplicate(it.id)} aria-label="Duplicate" title="Duplicate (Ctrl+D)"><Copy /></button>
        <button type="button" className="iconbtn" aria-pressed={!!it.lock} onClick={() => up({ lock: it.lock ? undefined : true })}
          aria-label={it.lock ? "Unlock" : "Lock in place"} title={it.lock ? "Unlock" : "Lock in place"}>
          {it.lock ? <Lock /> : <LockOpen />}
        </button>
        <button type="button" className="iconbtn dangerbtn" onClick={() => ed.remove(it.id)} aria-label="Delete" title="Delete (Del)"><Trash2 /></button>
      </Head>
      <Group title={it.t === "text" ? "Lettering" : it.t === "photo" ? "Photo" : "Look"}><KindControls it={it} /></Group>
      <Group title="Size and place">
        <Slider label="Width" value={it.w} min={it.t === "text" ? 4 : 2} max={100} step={0.5} fmt={(v) => `${Math.round(v)}%`} onChange={(v) => up({ w: v }, "w")} />
        <Slider label="Rotation" value={it.r ?? 0} min={-180} max={180} fmt={(v) => `${Math.round(v)}°`} onChange={(v) => up({ r: v || undefined }, "r")} />
        <Slider label="Opacity" value={Math.round((it.o ?? 1) * 100)} min={10} max={100} fmt={(v) => `${v}%`}
          onChange={(v) => up({ o: v >= 100 ? undefined : v / 100 }, "o")} />
        <div className="ctlrow flow">
          <Tbtn icon={AlignCenterVertical} label="Centre across" onClick={() => ed.centre("x")} disabled={it.lock} />
          <Tbtn icon={AlignCenterHorizontal} label="Centre down" onClick={() => ed.centre("y")} disabled={it.lock} />
          {!!it.r && <Tbtn icon={RotateCcw} label="Straighten" onClick={() => up({ r: undefined })} />}
        </div>
      </Group>
      <Group title="Layer">
        <div className="seg wide" role="group" aria-label="Behind or in front of the invitation's text">
          <button type="button" aria-pressed={!it.front} onClick={() => it.front && ed.setFront(it.id, false)}>Behind the text</button>
          <button type="button" aria-pressed={!!it.front} onClick={() => !it.front && ed.setFront(it.id, true)}>In front</button>
        </div>
        <div className="ctlrow">
          <Tbtn icon={BringToFront} label="Forward" onClick={() => ed.restack(it.id, 1)} disabled={!canMove(1)} title="Bring forward (Ctrl+])" />
          <Tbtn icon={SendToBack} label="Backward" onClick={() => ed.restack(it.id, -1)} disabled={!canMove(-1)} title="Send backward (Ctrl+[)" />
        </div>
      </Group>
      <Group title="Animation"><AnimPicker value={it.anim} onChange={(a) => up({ anim: a })} /></Group>
    </>
  );
}

function Nothing() {
  const ed = useCardEditor();
  return (
    <div className="inone">
      <span className="inoneicon" aria-hidden="true"><MousePointer2 /></span>
      <h3>Pick something on the card</h3>
      <p className="note">Tap any word, ornament or photo to change it, or add more with the tools.</p>
      <dl className="keys onlyhover">
        <div><dt>Arrow keys</dt><dd>Nudge; with Shift, further</dd></div>
        <div><dt>Ctrl+D</dt><dd>Duplicate</dd></div>
        <div><dt>Ctrl+Z</dt><dd>Undo; with Shift, redo</dd></div>
        <div><dt>Ctrl+] and [</dt><dd>Forward and backward</dd></div>
        <div><dt>Delete</dt><dd>Remove what is picked</dd></div>
      </dl>
      {ed.free && (
        <button type="button" className="btn ghost small" onClick={ed.resetText}><RotateCcw aria-hidden="true" /> Put all the text back in place</button>
      )}
    </div>
  );
}

/** Everything about what is picked on the card: its words, look, size and place, layer and animation. */
export default function Inspector() {
  const ed = useCardEditor();
  if (ed.sel?.kind === "el") return <ElInspector key={ed.sel.id} id={ed.sel.id} />;
  if (ed.item) return <ItemInspector key={ed.item.id} it={ed.item} />;
  return <Nothing />;
}
