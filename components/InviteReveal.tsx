import { designBy } from "@/lib/designs";
import { curtainUrls, tplId } from "@/lib/doc";
import CurtainReveal from "@/components/CurtainReveal";
import DoorReveal from "@/components/DoorReveal";

/**
 * How an invitation opens for a guest: behind the velvet stage curtain for templates made for it
 * (Doc.intro), through the carved pooja door for every other design.
 */
export default function InviteReveal({
  design,
  hint,
  replay = false,
  children,
}: {
  design: string;
  hint: string;
  /** offer to open it again once open (the host's preview) */
  replay?: boolean;
  children: React.ReactNode;
}) {
  const d = designBy(design);
  const curtain = curtainUrls(d.doc, tplId(d.n));
  if (curtain)
    return (
      <CurtainReveal hint={hint} curtain={curtain} replayLabel={replay ? "Open the curtain again" : undefined}>
        {children}
      </CurtainReveal>
    );
  return (
    <DoorReveal hint={hint} replayLabel={replay ? "Open the door again" : undefined}>
      {children}
    </DoorReveal>
  );
}

/** Whether a design opens behind the stage curtain rather than the door. */
export const opensWithCurtain = (design: string) => designBy(design).doc?.intro === "curtain";
