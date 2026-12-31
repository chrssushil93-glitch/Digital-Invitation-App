import DocCard from "@/components/DocCard";
import type { InviteData } from "@/components/InviteCard";
import { artSvg, sampleDates, sampleFor, type Design, type Lang } from "@/lib/designs";
import { tplId } from "@/lib/doc";

/**
 * A design's picture wherever designs are listed: always the card's own shape, 9:16, the whole card showing.
 * A template drawn from a document shows its real card, with sample details for its occasion, or with a
 * host's own (inv) when the picture stands for their invitation; the original designs show their artwork
 * drawn at the card's shape (lib/designs.ts, artSvg with card).
 */
export default function DesignArt({
  d, className = "", lang = "en", inv, lazy = true,
}: {
  d: Design; className?: string; lang?: Lang; inv?: Partial<InviteData>; lazy?: boolean;
}) {
  if (!d.doc) return <span className={`art ${className}`} dangerouslySetInnerHTML={{ __html: artSvg(d, { card: true }) }} />;
  const sample = sampleFor(d.c, lang);
  const data: InviteData = {
    ...sample,
    occ: d.c,
    date_text: sampleDates()[lang],
    ...(inv ? { n1: inv.n1 ?? "", n2: inv.n2 ?? "", occ: inv.occ || d.c, date_text: inv.date_text ?? "", time_text: inv.time_text ?? "", venue: inv.venue ?? "", msg: inv.msg ?? "" } : {}),
    design: d.n,
  };
  return (
    <span className={`art docart ${className}`} role="img" aria-label={d.n}>
      <DocCard inv={data} lang={lang} doc={d.doc} id={tplId(d.n)} lazy={lazy} />
    </span>
  );
}
