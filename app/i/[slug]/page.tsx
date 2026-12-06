import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarClock, ExternalLink, MapPin } from "lucide-react";
import { serverClient } from "@/lib/supabase/server";
import { G, asLang } from "@/lib/i18n";
import GuestForm from "@/components/GuestForm";
import DoorReveal from "@/components/DoorReveal";
import InviteCard from "@/components/InviteCard";
import DoorCredit from "@/components/DoorCredit";
import MusicPlayer from "@/components/MusicPlayer";
import { Monogram } from "@/components/BrandLogo";
import { getSettings } from "@/lib/settings";
import { fontCssUrl, fontFor } from "@/lib/fonts";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!/^[a-z0-9]{4,32}$/.test(slug)) return null;
  // Public fields only, through a database function. No secret key involved.
  const { data, error } = await serverClient().rpc("get_public_invite", { p_slug: slug });
  // PGRST202 here means supabase/setup.sql has not been run: every guest link would 404.
  if (error) console.error("guest page: get_public_invite failed", error.code, error.message);
  return data as null | {
    slug: string; n1: string; n2: string; occ: string; lang: string;
    date_text: string; time_text: string; venue: string; msg: string; design: string; font?: string; layout?: unknown;
  };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const inv = await load(params.slug);
  if (!inv) return { title: "Invitation" };
  return {
    title: `${inv.n1}${inv.n2 ? ` & ${inv.n2}` : ""} · Invitation`,
    robots: { index: false, follow: false },
  };
}

/**
 * What a guest sees: the door, then the card, on a warm desk; when and where (with the venue in Maps);
 * and the reply card. On a phone they come one under the other, the whole card in view first; on a
 * wide screen the card stays in view on the left while the guest reads and replies on the right.
 */
export default async function GuestPage({ params }: { params: { slug: string } }) {
  const inv = await load(params.slug);
  if (!inv) notFound();

  const lang = asLang(inv.lang);
  const g = G[lang];
  const s = await getSettings();
  const font = fontFor(lang, inv.font);
  const names = inv.n2 ? `${inv.n1} & ${inv.n2}` : inv.n1;
  const when = [inv.date_text, inv.time_text].map((v) => v?.trim()).filter(Boolean).join(", ");
  const venue = inv.venue?.trim() ?? "";
  // A search, not a pin: the venue is the host's own words, and Maps finds the place from them.
  const maps = venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}` : "";

  return (
    <div className="guestpage" lang={lang}>
      {font && <link rel="stylesheet" href={fontCssUrl(font)} />}
      <main id="main" className="guest">
        <div className="gstage">
          <DoorReveal hint={g.tap}>
            <InviteCard inv={inv} lang={lang} />
          </DoorReveal>
          <MusicPlayer src="/audio/wedding-music.mp3" label={g.music} />
        </div>
        <div className="gside">
          {(when || venue) && (
            <section className="gdetails" aria-labelledby="gd-h">
              <h2 id="gd-h">{g.where}</h2>
              {when && (
                <p className="gdrow"><CalendarClock aria-hidden="true" /><span>{when}</span></p>
              )}
              {venue && (
                <p className="gdrow">
                  <MapPin aria-hidden="true" />
                  <span>
                    {venue}
                    <a className="gdmap" href={maps} target="_blank" rel="noopener noreferrer">
                      {g.maps}<ExternalLink aria-hidden="true" />
                    </a>
                  </span>
                </p>
              )}
            </section>
          )}
          <GuestForm slug={inv.slug} names={names} strings={g} />
          <footer className="gfooter">
            <p className="gmade">
              <a href="/">{!s.logoVersion && <Monogram />}<span>{g.foot.replace("Nimantran", s.siteName)}</span></a>
            </p>
            <DoorCredit />
          </footer>
        </div>
      </main>
    </div>
  );
}
