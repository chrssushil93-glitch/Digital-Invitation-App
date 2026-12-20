import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { currentAccount } from "@/lib/auth";
import { cleanExp, guestFrom, isClub } from "@/lib/club";
import { clubFontVars } from "@/app/club-fonts";
import PreviewFrame from "@/components/club/studio/PreviewFrame";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Row = {
  id: string; owner: string; slug: string; n1: string; venue: string; date_text: string; time_text: string;
  design: string; details: unknown; experience: unknown;
};

/**
 * A Midnight Club invitation as its guests will get it, for its host only (drafts included): the phone
 * frame in the dashboard shows this page, and so does "Open the preview in a new tab". Nothing in it is
 * saved or sent. Anyone else, signed in or not, gets the same "not found" as a missing invitation.
 */
export default async function PreviewPage({ params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const acct = await currentAccount();
  if (!acct) notFound();
  const { data, error } = await serverClient()
    .from("invites")
    .select("id,owner,slug,n1,venue,date_text,time_text,design,details,experience")
    .eq("id", params.id)
    .maybeSingle();
  if (error) console.error("preview: invite query failed", error.code, error.message);
  const inv = data as Row | null;
  if (!inv || inv.owner !== acct.userId || !isClub(inv.design)) notFound();
  return (
    <main id="main" className={`clubpage ${clubFontVars}`}>
      <PreviewFrame slug={inv.slug} owner={inv.owner} exp={cleanExp(inv.experience, inv.owner)} guest={guestFrom(inv)} />
    </main>
  );
}
