import DocCard from "@/components/DocCard";
import type { InviteData } from "@/components/InviteCard";
import { artSvg, sampleDates, sampleFor, type Design, type Lang } from "@/lib/designs";
import { tplId } from "@/lib/doc";

/**
 * A design's picture wherever designs are listed. A template drawn from a document shows its real card,
 * with sample details for its occasion, or with a host's own (inv) when the picture stands for their
 * invitation; the original designs show their artwork as before.
 *
 * full: the whole 9:16 card (the gallery). Otherwise the card fills the 3:4 frame the original artwork
 * uses, a little more of its top than its foot showing, so lists and fans keep their shape.
 */
export default function DesignArt({
  d, className = "", full = false, lang = "en", inv, lazy = true,
}: {
  d: Design; className?: string; full?: boolean; lang?: Lang; inv?: Partial<InviteData>; lazy?: boolean;
}) {
  if (!d.doc) return <span className={`art ${className}`} dangerouslySetInnerHTML={{ __html: artSvg(d) }} />;
  const sample = sampleFor(d.c, lang);
  const data: InviteData = {
    ...sample,
    occ: d.c,
    date_text: sampleDates()[lang],
    ...(inv ? { n1: inv.n1 ?? "", n2: inv.n2 ?? "", occ: inv.occ || d.c, date_text: inv.date_text ?? "", time_text: inv.time_text ?? "", venue: inv.venue ?? "", msg: inv.msg ?? "" } : {}),
    design: d.n,
  };
  return (
    <span className={`art docart${full ? " full" : ""} ${className}`} role="img" aria-label={d.n}>
      <DocCard inv={data} lang={lang} doc={d.doc} id={tplId(d.n)} lazy={lazy} />
    </span>
  );
}
