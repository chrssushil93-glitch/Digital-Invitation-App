"use client";
import { LIMITS } from "@/lib/details";
import { GENERAL_MAX } from "@/lib/club";
import { Area, Group, Text } from "./fields";
import type { Edit } from "./edit";

/** The party itself: its names, when and where, and who to call. Kept in the invitation's own columns. */
export default function SectionGeneral({ edit }: { edit: Edit }) {
  const g = edit.general;
  const set = edit.setGeneral;
  const e = edit.errors;
  const programme = () => edit.show({ scene: "letter", part: "cl-details" });
  return (
    <>
      <Group title="The party" onEnter={programme}>
        <Text label="Project name" value={g.project} max={GENERAL_MAX.project} onChange={(v) => set({ project: v })}
          hint="Only you see this. It names the party in your studio." />
        <Text label="Event title" value={g.title} max={GENERAL_MAX.title} error={e.title} onChange={(v) => set({ title: v })}
          hint="On guests’ entry passes and their souvenir." />
        <Text label="Hosted by" value={g.hosts} max={LIMITS.hosts} onChange={(v) => set({ hosts: v })} placeholder="Riya and friends"
          hint="Signs the letter and heads the programme." />
        <div className="cs-two">
          <Text label="Date" type="date" value={g.date} max={10} onChange={(v) => set({ date: v })} />
          <Text label="Starts at" type="time" value={g.time} max={5} onChange={(v) => set({ time: v })} />
        </div>
      </Group>
      <Group title="Where" onEnter={programme}>
        <Text label="Venue" value={g.venue} max={GENERAL_MAX.venue} onChange={(v) => set({ venue: v })} placeholder="The Grand Pavilion, Pune" />
        <Area label="Address" value={g.address} max={LIMITS.address} rows={3} onChange={(v) => set({ address: v })} />
        <Text label="Google Maps link" type="url" inputMode="url" value={g.map} max={LIMITS.map} error={e.map} onChange={(v) => set({ map: v })}
          placeholder="https://maps.app.goo.gl/…" hint="Share the place from Google Maps (or another maps site) and paste the link. Without one, guests get a search for the venue." />
      </Group>
      <Group title="Good to know" onEnter={programme}>
        <Text label="Dress code" value={g.dress} max={LIMITS.dress} onChange={(v) => set({ dress: v })} placeholder="Midnight blue and gold" />
        <div className="cs-two">
          <Text label="Contact name" value={g.contactName} max={LIMITS.contact_name} onChange={(v) => set({ contactName: v })} />
          <Text label="Contact phone" type="tel" inputMode="tel" autoComplete="tel" value={g.contactPhone} max={LIMITS.contact_phone}
            error={e.contactPhone} onChange={(v) => set({ contactPhone: v })} />
        </div>
        <Text label="Reply by" type="date" value={g.rsvpBy} max={10} onChange={(v) => set({ rsvpBy: v })} hint="Shown in the programme. Replies still come in after it." />
      </Group>
    </>
  );
}
