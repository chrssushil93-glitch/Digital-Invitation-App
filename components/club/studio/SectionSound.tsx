"use client";
import { Group, Switch } from "./fields";
import { part, type Edit } from "./edit";

/** Music and sound: on or off when guests arrive. Every guest also has a speaker button to mute it. */
export default function SectionSound({ edit }: { edit: Edit }) {
  const a = part(edit, "audio");
  const audio = edit.exp.audio;
  return (
    <>
      <Group title="Sound" onEnter={() => edit.show({ scene: "gate" })}>
        <Switch label="Sound on when guests arrive" checked={audio.on} onChange={(v) => a("on", v)}
          hint="Music starts when a guest taps the enter button. A speaker button on every scene mutes it, and the choice is remembered." />
        <p className="cs-p">
          Built in: a music-box arrangement of Auld Lang Syne, and sounds for the gate, the seal, each win and miss, and the
          clock striking twelve. All of it is made in the guest’s browser, so nothing extra downloads.
        </p>
      </Group>
      <Group title="Your own music and sounds">
        <p className="cs-soon" role="note">Coming soon: upload your own music, and a sound for each of the five moments.</p>
      </Group>
    </>
  );
}
