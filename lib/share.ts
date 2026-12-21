import { createHash } from "node:crypto";
import { G, asLang } from "@/lib/i18n";
import { catLabel, type Lang } from "@/lib/designs";
import { cleanDetails, formatDate, formatTime } from "@/lib/details";
import { cleanLayout } from "@/lib/layout";

/**
 * What a chat app shows with a card invitation's link (WhatsApp and the rest): a title, a line of text and
 * a picture (lib/og/cardshare.tsx). The Midnight Club has its own (app/i/[slug]/poster/route.tsx).
 */

/** A published card invitation's public fields, as get_public_invite gives them. */
export type ShareInvite = {
  slug: string; n1: string; n2: string; occ: string; lang: string;
  date_text: string; time_text: string; venue: string; design: string;
  font?: string | null; layout?: unknown; details?: unknown;
};

/** Raise when the picture is drawn differently, so apps that kept the old one fetch it again. */
const PICTURE_REV = 1;

/** Who, the occasion, when and where: in the card's own words, as the guest page has them. */
export function shareWords(inv: ShareInvite): { lang: Lang; names: string; occasion: string; date: string; time: string; venue: string } {
  const lang = asLang(inv.lang);
  const d = cleanDetails(inv.details);
  const n1 = inv.n1?.trim() ?? "";
  const n2 = inv.n2?.trim() ?? "";
  return {
    lang,
    names: n1 && n2 ? `${n1} & ${n2}` : n1 || n2,
    occasion: catLabel(inv.occ, lang),
    date: inv.date_text?.trim() || formatDate(d.date, lang),
    time: inv.time_text?.trim() || formatTime(d.time, lang),
    venue: inv.venue?.trim() ?? "",
  };
}

/** The link preview's title (the names and the occasion) and its line of text (when, then where). */
export function sharePreview(inv: ShareInvite): { title: string; description: string } {
  const w = shareWords(inv);
  const when = [w.date, w.time].filter(Boolean).join(", ");
  return {
    title: [w.names, w.occasion].filter(Boolean).join(" · ") || G[w.lang].inv,
    description: [when, w.venue].filter(Boolean).join(" · ") || G[w.lang].inv,
  };
}

/**
 * The version in the picture's address. It changes with anything the picture draws and with each release's
 * artwork, so the address of an edited invitation's picture is new and no cache hands out the old one.
 */
export function shareVersion(inv: ShareInvite): string {
  const w = shareWords(inv);
  const lay = cleanLayout(inv.layout);
  const drawn = [PICTURE_REV, inv.design, w.names, w.occasion, w.date, w.time, w.venue, inv.font ?? "", lay.bg, lay.dim, lay.paper, process.env.NEXT_PUBLIC_ART_V ?? ""];
  return createHash("sha256").update(JSON.stringify(drawn)).digest("hex").slice(0, 10);
}
