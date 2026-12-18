import type { Metadata } from "next";
import lazy from "next/dynamic";
import { notFound } from "next/navigation";
import { cache } from "react";
import { serverClient } from "@/lib/supabase/server";
import { cleanExp, guestFrom, isClub } from "@/lib/club";
import { PASS_RE, SLUG_RE } from "@/lib/clubreply";
import { clubFontVars } from "@/app/club-fonts";

const PassView = lazy(() => import("@/components/club/PassView"));

export const dynamic = "force-dynamic";

type PassRow = {
  name: string; guests: number; resp: string; pass: string;
  slug: string; n1: string; venue: string; date_text?: string; time_text?: string; design: string;
  details?: unknown; experience?: unknown;
};

/** The pass and its invitation's public details, through a database function (never the phone or email). */
const load = cache(async (slug: string, code: string): Promise<PassRow | null> => {
  if (!SLUG_RE.test(slug) || !PASS_RE.test(code)) return null;
  const { data, error } = await serverClient().rpc("get_club_pass", { p_slug: slug, p_pass: code });
  if (error) console.error("pass page: get_club_pass failed", error.code, error.message);
  const p = data as PassRow | null;
  return p && isClub(p.design) ? p : null;
});

export async function generateMetadata({ params }: { params: { slug: string; code: string } }): Promise<Metadata> {
  const p = await load(params.slug, params.code);
  return {
    title: p ? `Entry pass · ${p.n1}` : "Entry pass",
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** A guest's entry pass for The Midnight Club: what its QR code opens at the door. */
export default async function PassPage({ params }: { params: { slug: string; code: string } }) {
  const p = await load(params.slug, params.code);
  if (!p) notFound();
  return (
    <main id="main" className={`clubpage ${clubFontVars}`}>
      <PassView
        exp={cleanExp(p.experience)}
        guest={guestFrom(p)}
        pass={p.pass}
        name={p.name}
        guests={p.guests}
        coming={p.resp === "yes"}
      />
    </main>
  );
}
