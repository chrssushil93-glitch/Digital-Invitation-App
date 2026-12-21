import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { serverClient } from "@/lib/supabase/server";
import { cleanExp, guestFrom, isClub } from "@/lib/club";
import { cardSharePicture } from "@/lib/og/cardshare";
import type { ShareInvite } from "@/lib/share";

export const dynamic = "force-dynamic";

// The marquee face and the sans, as WOFF (the image renderer cannot read WOFF2). SIL Open Font Licence;
// the licences are next to the files. next.config.mjs ships them with this route.
let fonts: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(path.join(process.cwd(), "lib/og/limelight-400.woff")),
    readFile(path.join(process.cwd(), "lib/og/josefin-sans-600.woff")),
  ]));

/**
 * The fonts here draw Latin letters only, and the renderer cannot join up scripts such as Devanagari, so
 * other characters (and emoji) are left out; a line with fewer than three letters left is not drawn.
 */
function latin(s: string, max: number): string {
  const kept = s.replace(/[^\u0020-\u007e\u00a0-\u024f\u2010-\u2027\u20b9]/g, "").replace(/\s+/g, " ").trim();
  if ((kept.match(/[A-Za-z\u00c0-\u024f]/g) ?? []).length < 3) return "";
  return kept.length > max ? `${kept.slice(0, max - 1).trimEnd()}…` : kept;
}

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });

/**
 * The picture a chat app shows with an invitation's link (1200 by 630). For a Midnight Club link: the club's
 * name, the party's title, when and where, under a row of marquee bulbs, in the host's own colours. For a
 * card: the card itself beside the names, when and where (lib/og/cardshare.tsx). Published invitations
 * only, through the same database function as the guest page; anything else is not found.
 */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  if (!/^[a-z0-9]{4,32}$/.test(params.slug)) return notFound();
  const { data, error } = await serverClient().rpc("get_public_invite", { p_slug: params.slug });
  if (error) console.error("poster: get_public_invite failed", error.code, error.message);
  const inv = data as null | ({ design: string; experience?: unknown } & Parameters<typeof guestFrom>[0]);
  if (!inv) return notFound();
  if (!isClub(inv.design)) {
    try {
      return await cardSharePicture(inv as unknown as ShareInvite);
    } catch (e) {
      console.error("share picture: not drawn", params.slug, e instanceof Error ? e.message : e);
      return new Response("Not drawn", { status: 500, headers: { "cache-control": "no-store" } });
    }
  }

  const exp = cleanExp(inv.experience);
  const g = guestFrom(inv);
  const c = exp.look.colors;
  const brand = latin(exp.brand.name, 40);
  const title = latin(g.title, 64) || latin(exp.brand.sub, 64);
  const when = latin(g.when, 60);
  const venue = latin(g.venue, 60);
  const size = title.length > 40 ? 58 : title.length > 22 ? 68 : 84;
  const [marquee, sans] = await loadFonts();

  const bulbs = (n: number) => (
    <div style={{ display: "flex", justifyContent: "space-between", width: "100%" }}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} style={{ width: 14, height: 14, borderRadius: 7, background: c.bulb, boxShadow: `0 0 14px 4px ${c.bulb}66` }} />
      ))}
    </div>
  );
  const star = <div style={{ width: 12, height: 12, background: c.gold, transform: "rotate(45deg)" }} />;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", padding: 26,
          background: `radial-gradient(circle at 50% 0%, ${c.velvet} 0%, ${c.night} 62%)`, fontFamily: "Josefin",
        }}
      >
        <div
          style={{
            flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
            border: `3px solid ${c.gold}`, borderRadius: 18, padding: "26px 44px",
          }}
        >
          {bulbs(19)}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", width: "100%" }}>
            {brand && <div style={{ fontFamily: "Limelight", fontSize: 34, letterSpacing: 6, color: c.gold }}>{brand}</div>}
            <div style={{ display: "flex", alignItems: "center", gap: 18, margin: "18px 0 14px" }}>
              <div style={{ width: 120, height: 2, background: c.gold, opacity: 0.7 }} />
              {star}
              <div style={{ width: 120, height: 2, background: c.gold, opacity: 0.7 }} />
            </div>
            {title && (
              <div style={{ fontFamily: "Limelight", fontSize: size, lineHeight: 1.12, color: c.ivory, maxWidth: 1000, display: "flex", justifyContent: "center" }}>
                {title}
              </div>
            )}
            {when && <div style={{ marginTop: 22, fontSize: 30, color: c.ivory, opacity: 0.88 }}>{when}</div>}
            {venue && <div style={{ marginTop: 8, fontSize: 28, color: c.gold }}>{venue}</div>}
          </div>
          {bulbs(19)}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Limelight", data: marquee, weight: 400, style: "normal" },
        { name: "Josefin", data: sans, weight: 600, style: "normal" },
      ],
      // The address carries a version of what is drawn (app/i/[slug]/page.tsx), so a long cache is safe.
      headers: { "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
