"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Eye } from "lucide-react";
import { FORTUNE_CATS, FORTUNE_LABEL, LIM, defaultExp, type Exp, type FortuneCat, type StallId } from "@/lib/club";
import { Colour, Group, List, Num, Picture, Switch, Text } from "./fields";
import { part, type Edit } from "./edit";

const D = defaultExp();
const NAMES: Record<StallId, string> = { oracle: "Oracle", balloons: "Balloons", rings: "Ring toss", mood: "Mood machine" };
const ORDER: StallId[] = ["oracle", "balloons", "rings", "mood"];

/** The midway's heading, the four stalls (on or off, words, colour, background, prizes and lists) and midnight. */
export default function SectionGames({ edit }: { edit: Edit }) {
  const games = edit.exp.games;
  const f = part(edit, "finale");
  const fin = edit.exp.finale;
  return (
    <>
      <Group title="The midway" lead="Where the stalls stand round the clock tower." onEnter={() => edit.show({ scene: "midway" })}>
        <Text label="Heading over the stalls" value={games.heading} def={D.games.heading} max={LIM.line}
          onChange={(v) => edit.setExp((e) => ({ ...e, games: { ...e.games, heading: v } }))} />
        <nav className="cs-jumps" aria-label="Stalls">
          {ORDER.map((id) => (
            <a key={id} href={`#cs-stall-${id}`} className={games[id].on ? undefined : "off"} style={{ "--stall": games[id].color } as CSSProperties}>
              {NAMES[id]}{games[id].on ? "" : " (off)"}
            </a>
          ))}
          <a href="#cs-midnight">Midnight</a>
        </nav>
      </Group>

      <Stall edit={edit} id="oracle">
        <Fortunes edit={edit} />
      </Stall>

      <Stall edit={edit} id="balloons" how="{shots} and {pops} become the numbers below.">
        <List label="Prizes" item="prize" items={games.balloons.prizes} max={LIM.item} maxItems={LIM.list}
          onChange={(v) => setStall(edit, "balloons", { prizes: v })} emptyNote="No prizes of your own: the stall gives the original ones." />
        <div className="cs-two">
          <Num label="Shots" value={games.balloons.shots} min={LIM.shots[0]} max={LIM.shots[1]}
            onChange={(v) => setStall(edit, "balloons", { shots: v, pops: Math.min(v, games.balloons.pops) })} />
          <Num label="Most pops" value={games.balloons.pops} min={LIM.pops[0]} max={Math.min(LIM.pops[1], games.balloons.shots)}
            onChange={(v) => setStall(edit, "balloons", { pops: v })} hint="Balloons that can pop, at most one a shot." />
        </div>
      </Stall>

      <Stall edit={edit} id="rings" how="{rings} and {wins} become the numbers below.">
        <List label="Prizes" item="prize" items={games.rings.prizes} max={LIM.item} maxItems={LIM.list}
          onChange={(v) => setStall(edit, "rings", { prizes: v })} emptyNote="No prizes of your own: the stall gives the original ones." />
        <div className="cs-two">
          <Num label="Rings" value={games.rings.rings} min={LIM.rings[0]} max={LIM.rings[1]}
            onChange={(v) => setStall(edit, "rings", { rings: v, wins: Math.min(v, games.rings.wins) })} />
          <Num label="Most wins" value={games.rings.wins} min={LIM.wins[0]} max={Math.min(LIM.wins[1], games.rings.rings)}
            onChange={(v) => setStall(edit, "rings", { wins: v })} hint="Bottles a guest can ring, at most one a throw." />
        </div>
      </Stall>

      <Stall edit={edit} id="mood">
        {([
          ["moods", "Moods", "mood"],
          ["colours", "Lucky colours", "colour"],
          ["months", "Months", "month"],
          ["snacks", "Snacks", "snack"],
          ["resolutions", "Resolutions", "resolution"],
        ] as const).map(([key, label, item]) => (
          <List key={key} label={label} item={item} items={games.mood[key]} max={LIM.item} maxItems={LIM.fortunes}
            onChange={(v) => setStall(edit, "mood", { [key]: v } as Partial<Exp["games"]["mood"]>)}
            emptyNote="Empty: the machine uses the original list." />
        ))}
      </Stall>

      <Group title="Midnight" lead="The countdown, then the haul each guest takes home." onEnter={() => edit.show({ scene: "midnight", struck: true })}
        className="cs-anchor" data-anchor="midnight">
        <span id="cs-midnight" className="cs-target" />
        <Text label="Haul heading" value={fin.haul} def={D.finale.haul} max={LIM.short} onChange={(v) => f("haul", v)} />
        <Text label="Big line" value={fin.title} def={D.finale.title} max={LIM.short} onChange={(v) => f("title", v)}
          hint={<>Write <code>{"{name}"}</code> where the guest’s name should go.</>} />
        <Text label="Small line" value={fin.line} def={D.finale.line} max={LIM.line} onChange={(v) => f("line", v)} />
        <div className="cs-three">
          <Text label="Share button" value={fin.share} def={D.finale.share} max={LIM.button} onChange={(v) => f("share", v)} />
          <Text label="WhatsApp button" value={fin.whatsapp} def={D.finale.whatsapp} max={LIM.button} onChange={(v) => f("whatsapp", v)} />
          <Text label="Play again button" value={fin.again} def={D.finale.again} max={LIM.button} onChange={(v) => f("again", v)} />
        </div>
      </Group>
    </>
  );
}

function setStall<K extends StallId>(edit: Edit, id: K, patch: Partial<Exp["games"][K]>) {
  edit.setExp((e) => ({ ...e, games: { ...e.games, [id]: { ...e.games[id], ...patch } } }));
}

/** One stall: on or off, its words, colour and background, then what it gives. */
function Stall({ edit, id, how, children }: { edit: Edit; id: StallId; how?: string; children: ReactNode }) {
  const st = edit.exp.games[id];
  const d = D.games[id];
  const name = NAMES[id];
  return (
    <fieldset className="cs-group cs-stall" data-stall={id} style={{ "--stall": st.color } as CSSProperties} aria-describedby={st.on ? undefined : `cs-off-${id}`}>
      <span id={`cs-stall-${id}`} className="cs-target" />
      <legend className="cs-gtitle"><span className="cs-dot" aria-hidden="true" />{name}</legend>
      <div className="cs-stallbar">
        <Switch label="Open" checked={st.on} onChange={(v) => { setStall(edit, id, { on: v }); edit.show({ scene: "midway" }); }}
          hint={st.on ? "Guests find it on the midway." : "Closed: guests do not see it."} />
        <button type="button" className="btn ghost small" disabled={!st.on} onClick={() => edit.show({ scene: id })}>
          <Eye aria-hidden="true" />Try it in the preview
        </button>
      </div>
      {!st.on && <p id={`cs-off-${id}`} className="cs-offnote">You can still change it while it is closed.</p>}
      <div className="cs-gbody" onFocus={(e) => { if ((e.target as HTMLElement).closest(".cs-stallbar") === null && st.on) edit.show({ scene: id }); }}>
        <Text label="Title" value={st.title} def={d.title} max={LIM.title} onChange={(v) => setStall(edit, id, { title: v })} />
        <Text label="How to play" value={st.how} def={d.how} max={LIM.how} onChange={(v) => setStall(edit, id, { how: v })} hint={how} />
        <div className="cs-two cs-look2">
          <Colour label="Colour" value={st.color} onChange={(v) => setStall(edit, id, { color: v })} />
          <Picture label="Background" value={st.bg} onChange={(v) => setStall(edit, id, { bg: v })} canUpload={edit.canUpload} max={1600}
            hint="Behind the game, softly." />
        </div>
        {children}
      </div>
    </fieldset>
  );
}

/** The Oracle's fortunes, a category at a time. */
function Fortunes({ edit }: { edit: Edit }) {
  const [cat, setCat] = useState<FortuneCat>("love");
  const fortunes = edit.exp.games.oracle.fortunes;
  const total = FORTUNE_CATS.reduce((n, c) => n + fortunes[c].length, 0);
  return (
    <div className="cs-fortunes">
      <span className="cs-label" id="cs-fcats">Fortunes</span>
      <div className="cs-cats" role="group" aria-labelledby="cs-fcats">
        {FORTUNE_CATS.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>
            {FORTUNE_LABEL[c]}<span className="cs-n" aria-hidden="true">{fortunes[c].length}</span>
          </button>
        ))}
      </div>
      <List label={`${FORTUNE_LABEL[cat]} fortunes`} item="fortune" items={fortunes[cat]} max={LIM.fortune} maxItems={LIM.fortunes}
        onChange={(v) => setStall(edit, "oracle", { fortunes: { ...fortunes, [cat]: v } })}
        emptyNote="None in this category: the Oracle draws from the others."
        hint={total === fortunes[cat].length && total === 0 ? "With every category empty the Oracle uses the original fortunes." : "The Oracle picks a category, then a fortune from it."} />
    </div>
  );
}
