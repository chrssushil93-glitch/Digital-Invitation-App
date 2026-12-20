"use client";
import { LIM, defaultExp } from "@/lib/club";
import { Area, Choice, Group, Num, Text } from "./fields";
import { part, type Edit } from "./edit";

const D = defaultExp();
const NAME = <>Write <code>{"{name}"}</code> where the guest’s name should go.</>;

/** Every word on the way in: the gate, the envelope, the letter (and how it looks) and the reply. */
export default function SectionInvitation({ edit }: { edit: Edit }) {
  const { brand, letter, rsvp } = edit.exp;
  const b = part(edit, "brand");
  const l = part(edit, "letter");
  const r = part(edit, "rsvp");
  return (
    <>
      <Group title="The letter" lead="What guests read once the seal breaks." onEnter={() => edit.show({ scene: "letter" })}>
        <Text label="Greeting" value={letter.greeting} def={D.letter.greeting} max={LIM.short} onChange={(v) => l("greeting", v)} hint={NAME} />
        <Text label="Heading" value={letter.heading} def={D.letter.heading} max={80} onChange={(v) => l("heading", v)} />
        <Area label="Letter" value={letter.body} def={D.letter.body} max={LIM.body} rows={9} onChange={(v) => l("body", v)}
          hint="Leave an empty line between paragraphs." />
        <Text label="Sign-off" value={letter.signoff} def={D.letter.signoff} max={LIM.short} onChange={(v) => l("signoff", v)}
          hint="“Hosted by” from General follows it." />
        <Choice label="Lettering" value={letter.font} onChange={(v) => l("font", v)} options={[
          { v: "fell", label: "Storybook", sample: <span className="cs-aa f-fell" aria-hidden="true">Aa</span> },
          { v: "josefin", label: "Deco", sample: <span className="cs-aa f-josefin" aria-hidden="true">Aa</span> },
          { v: "limelight", label: "Marquee", sample: <span className="cs-aa f-limelight" aria-hidden="true">Aa</span> },
        ]} />
        <div className="cs-two">
          <Choice label="Size" value={letter.size} onChange={(v) => l("size", v)} options={[{ v: "s", label: "Small" }, { v: "m", label: "Medium" }, { v: "l", label: "Large" }]} />
          <Choice label="Alignment" value={letter.align} onChange={(v) => l("align", v)} options={[{ v: "left", label: "Left" }, { v: "center", label: "Centred" }]} />
        </div>
        <div className="cs-two">
          <Choice label="Paper" value={letter.paper} onChange={(v) => l("paper", v)} options={[{ v: "ivory", label: "Ivory" }, { v: "parchment", label: "Parchment" }, { v: "night", label: "Night" }]} />
          <Choice label="Decorations" value={letter.deco} onChange={(v) => l("deco", v)} options={[{ v: "stars", label: "Stars" }, { v: "bulbs", label: "Bulbs" }, { v: "none", label: "None" }]} />
        </div>
      </Group>

      <Group title="The gate" lead="The first thing guests see, and where they give their name." onEnter={() => edit.show({ scene: "gate" })}>
        <Text label="Name over the gate" value={brand.name} def={D.brand.name} max={LIM.short} onChange={(v) => b("name", v)}
          hint="A name starting with “The” sets “The” small above the rest." />
        <Text label="Line under the name" value={brand.sub} def={D.brand.sub} max={LIM.short} onChange={(v) => b("sub", v)} />
        <Text label="Ribbon" value={brand.tagline} def={D.brand.tagline} max={LIM.line} onChange={(v) => b("tagline", v)} />
        <Text label="Welcome line" value={brand.welcome} def={D.brand.welcome} max={LIM.line} onChange={(v) => b("welcome", v)} />
        <div className="cs-two">
          <Text label="Name question" value={brand.ask} def={D.brand.ask} max={LIM.short} onChange={(v) => b("ask", v)} />
          <Text label="Enter button" value={brand.enter} def={D.brand.enter} max={LIM.button} onChange={(v) => b("enter", v)} />
        </div>
        <Text label="Year on the gates" value={brand.year} def={D.brand.year} max={9} onChange={(v) => b("year", v)} />
      </Group>

      <Group title="The envelope" onEnter={() => edit.show({ scene: "envelope" })}>
        <Text label="Arrival line" value={brand.arrived} def={D.brand.arrived} max={LIM.line} onChange={(v) => b("arrived", v)} hint={NAME} />
        <Text label="Seal hint" value={brand.hold} def={D.brand.hold} max={LIM.short} onChange={(v) => b("hold", v)} />
      </Group>

      <Group title="The reply" lead="Under the letter. A yes asks for a mobile number and gives the guest an entry pass."
        onEnter={() => edit.show({ scene: "letter", part: "cl-reply" })}>
        <Text label="Question" value={rsvp.ask} def={D.rsvp.ask} max={LIM.line} onChange={(v) => r("ask", v)} />
        <div className="cs-three">
          <Text label="Yes button" value={rsvp.yes} def={D.rsvp.yes} max={LIM.button} onChange={(v) => r("yes", v)} />
          <Text label="No button" value={rsvp.no} def={D.rsvp.no} max={LIM.button} onChange={(v) => r("no", v)} />
          <Text label="Later button" value={rsvp.later} def={D.rsvp.later} max={LIM.button} onChange={(v) => r("later", v)} />
        </div>
        <Text label="Sorry heading" value={rsvp.noTitle} def={D.rsvp.noTitle} max={LIM.short} onChange={(v) => r("noTitle", v)}
          hint="For guests who cannot come." />
        <Text label="Sorry line" value={rsvp.noLine} def={D.rsvp.noLine} max={LIM.how} onChange={(v) => r("noLine", v)} />
        <Num label="Most people per reply" value={rsvp.maxGuests} min={LIM.guests[0]} max={LIM.guests[1]} onChange={(v) => r("maxGuests", v)}
          hint="Counting the guest. From 1 to 20." />
      </Group>
    </>
  );
}
