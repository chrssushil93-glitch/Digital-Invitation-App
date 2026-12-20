"use client";
import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { LIM, PALETTES, type Palette } from "@/lib/club";
import { Choice, Colour, Group, Picture, Pictures, Switch } from "./fields";
import { part, type Edit } from "./edit";

const COLOURS: { k: keyof Palette; label: string }[] = [
  { k: "night", label: "Night sky" },
  { k: "velvet", label: "Velvet" },
  { k: "gold", label: "Gold" },
  { k: "ivory", label: "Ivory" },
  { k: "bulb", label: "Bulbs" },
];

/** Colours, pictures, the drawn scenery, the buttons and the effects. */
export default function SectionLook({ edit }: { edit: Edit }) {
  const look = edit.exp.look;
  const k = part(edit, "look");
  const gate = () => edit.show({ scene: "gate" });
  return (
    <>
      <Group title="Colours" lead="Every scene takes these five colours." onEnter={gate}>
        <div className="cs-palettes" role="group" aria-label="Colour palettes">
          {PALETTES.map((p) => {
            const on = look.palette === p.id;
            return (
              <button key={p.id} type="button" className="cs-pal" aria-pressed={on} onClick={() => edit.setExp((e) => ({ ...e, look: { ...e.look, palette: p.id, colors: { ...p.c } } }))}>
                <span className="cs-sw" aria-hidden="true" style={{ "--n": p.c.night, "--v": p.c.velvet, "--g": p.c.gold, "--i": p.c.ivory, "--b": p.c.bulb } as CSSProperties}>
                  <i /><i /><i /><i /><i />
                </span>
                <span className="cs-pname">{p.name}</span>
                {on && <Check className="cs-pon" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <p className="hint">{look.palette === "custom" ? "Your own colours. Pick a palette to start again from it." : "Or set each colour yourself:"}</p>
        <div className="cs-colours">
          {COLOURS.map((c) => (
            <Colour key={c.k} label={c.label} value={look.colors[c.k]}
              onChange={(v) => edit.setExp((e) => ({ ...e, look: { ...e.look, palette: "custom", colors: { ...e.look.colors, [c.k]: v } } }))} />
          ))}
        </div>
      </Group>

      <Group title="Pictures" lead="Your own, shrunk on this device before they upload." onEnter={gate}>
        <Picture label="Backdrop" value={look.backdrop} onChange={(v) => k("backdrop", v)} canUpload={edit.canUpload} max={1800}
          hint="Fills the sky behind every scene, softly. A dark photo works best." />
        <Picture label="Logo" value={look.logo} onChange={(v) => k("logo", v)} canUpload={edit.canUpload} max={600} shape="square"
          hint="Above the name on the gate and at the top of the letter. A PNG with a clear background looks best." />
        <Pictures label="Photos" values={look.photos} onChange={(v) => { k("photos", v); edit.show({ scene: "letter", part: "cl-photos" }); }}
          limit={LIM.photos} canUpload={edit.canUpload} hint="Snapshots pinned to the letter, in this order." />
      </Group>

      <Group title="Illustrations and buttons" onEnter={gate}>
        <Choice label="Illustrations" value={look.scenery} onChange={(v) => k("scenery", v)}
          options={[{ v: "fair", label: "Fairground" }, { v: "skyline", label: "City skyline" }, { v: "none", label: "None" }]}
          hint="Drawn behind the gate and the midway." />
        <Choice label="Buttons" value={look.buttons} onChange={(v) => k("buttons", v)}
          options={[{ v: "ticket", label: "Ticket" }, { v: "round", label: "Round" }, { v: "square", label: "Square" }]} />
      </Group>

      <Group title="Effects" onEnter={gate}>
        <Switch label="Confetti" hint="Paper confetti drifting through the sky." checked={look.fx.confetti} onChange={(v) => k("fx", { ...look.fx, confetti: v })} />
        <Switch label="Sparkle" hint="Stars that twinkle." checked={look.fx.sparkle} onChange={(v) => k("fx", { ...look.fx, sparkle: v })} />
        <Switch label="Fireworks at midnight" hint="Over the haul when the clock strikes twelve." checked={look.fx.fireworks} onChange={(v) => k("fx", { ...look.fx, fireworks: v })} />
        <p className="hint">Guests who ask their phone for less motion get still versions of all three.</p>
      </Group>
    </>
  );
}
