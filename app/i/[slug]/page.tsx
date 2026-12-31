import { createHash } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarClock, ExternalLink, MapPin, Phone, Shirt } from "lucide-react";
import { serverClient } from "@/lib/supabase/server";
import { G, asLang } from "@/lib/i18n";
import GuestForm from "@/components/GuestForm";
import InviteReveal, { opensWithCurtain } from "@/components/InviteReveal";
import InviteCard from "@/components/InviteCard";
import DoorCredit from "@/components/DoorCredit";
import MusicPlayer from "@/components/MusicPlayer";
import { BrandIcon } from "@/components/BrandMarks";
import { getSettings } from "@/lib/settings";
import { fontCssUrl, fontFor } from "@/lib/fonts";
import Icon from "@/components/Icon";
import { ICONS, type IconName } from "@/lib/icons";
import { cleanDetails, cleanEvents, eventWhen, formatDate, formatTime, kindOf, mapsSearch } from "@/lib/details";
import { cleanExp, cleanName, guestFrom, isClub } from "@/lib/club";
import { clubFontVars } from "@/app/club-fonts";
import { siteOrigin } from "@/lib/studio";
import { sharePreview, shareVersion } from "@/lib/share";
// The Midnight Club's code and styles load only for its own invitations (see ClubEntry).
import ClubEntry from "@/components/club/ClubEntry";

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
    /** Not there until the Phase 3 database update is in (supabase/migrations/2026-12-08-phase3.sql). */
    details?: unknown; events?: unknown;
    /** The Midnight Club's settings (supabase/migrations/2026-12-17-club.sql). */
    experience?: unknown;
  };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const inv = await load(params.slug);
  if (!inv) return { title: "Invitation" };
  const title = `${inv.n1}${inv.n2 ? ` & ${inv.n2}` : ""} · Invitation`;
  if (!isClub(inv.design)) {
    // A card's link shows the card itself in chat apps (lib/og/cardshare.tsx), with the names, when and
    // where as its title and text. The picture's address changes with what it draws (lib/share.ts).
    const origin = siteOrigin();
    const picture = `${origin}/i/${inv.slug}/poster?v=${shareVersion(inv)}`;
    const p = sharePreview(inv);
    return {
      title,
      description: p.description,
      robots: { index: false, follow: false },
      openGraph: {
        type: "website", url: `${origin}/i/${inv.slug}`, title: p.title, description: p.description,
        images: [{ url: picture, width: 1200, height: 630, type: "image/jpeg", alt: `${p.title}: the invitation card` }],
      },
      twitter: { card: "summary_large_image", title: p.title, description: p.description, images: [picture] },
    };
  }
  // A Midnight Club link shows its poster in chat apps. The address changes with what the poster draws,
  // so an app that keeps the old picture gets the new one after an edit.
  const exp = cleanExp(inv.experience);
  const g = guestFrom(inv);
  const v = createHash("sha256").update(JSON.stringify([g.title, g.when, g.venue, exp.brand.name, exp.brand.sub, exp.look.colors])).digest("hex").slice(0, 10);
  const origin = siteOrigin();
  const poster = `${origin}/i/${inv.slug}/poster?v=${v}`;
  const description = [g.when, g.venue].filter(Boolean).join(", ") || exp.brand.tagline;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website", url: `${origin}/i/${inv.slug}`, title: g.title || exp.brand.name, description,
      images: [{ url: poster, width: 1200, height: 630, alt: `${g.title || exp.brand.name}: an invitation` }],
    },
    twitter: { card: "summary_large_image", title: g.title || exp.brand.name, description, images: [poster] },
  };
}

const iconOf = (kind: string): IconName => {
  const n = kindOf(kind)?.icon ?? "sparkle";
  return (n in ICONS ? n : "sparkle") as IconName;
};

/**
 * What a guest sees: the door, then the card, on a warm desk; who is hosting, when and where (with the
 * venue in Maps), the programme of functions, the reply card and who to call. On a phone they come one
 * under the other, the whole card in view first; on a wide screen the card stays in view on the left
 * while the guest reads and replies on the right. The details are checked again before they are shown
 * (lib/details.ts), so only real maps links and phone numbers become links.
 */
export default async function GuestPage({ params, searchParams }: { params: { slug: string }; searchParams?: { name?: string | string[] } }) {
  const inv = await load(params.slug);
  if (!inv) notFound();

  // The Midnight Club is an experience, not a card: the gate, the envelope, the stalls (components/club).
  if (isClub(inv.design)) {
    const name = Array.isArray(searchParams?.name) ? searchParams?.name[0] : searchParams?.name;
    return (
      <main id="main" className={`clubpage ${clubFontVars}`}>
        <ClubEntry slug={inv.slug} exp={cleanExp(inv.experience)} guest={guestFrom(inv)} initialName={cleanName(name)} />
      </main>
    );
  }

  const lang = asLang(inv.lang);
  const g = G[lang];
  const s = await getSettings();
  const font = fontFor(lang, inv.font);
  const fontHref = font ? fontCssUrl(font) : null;
  const { details, events: rawEvents, ...card } = inv;
  const d = cleanDetails(details);
  const events = cleanEvents(rawEvents, lang);
  const names = inv.n2 ? `${inv.n1} & ${inv.n2}` : inv.n1;
  // The card's own words first; the date and time the host picked when the card does not say them.
  const date = inv.date_text?.trim() || formatDate(d.date, lang);
  const time = inv.time_text?.trim() || formatTime(d.time, lang);
  const when = [date, time].filter(Boolean).join(", ");
  const venue = inv.venue?.trim() ?? "";
  // The host's own pin when they pasted one; otherwise a search for what they wrote.
  const maps = d.map || (venue || d.address ? mapsSearch([venue, d.address.replace(/\n/g, ", ")].filter(Boolean).join(", ")) : "");
  const phone = d.contact_phone;

  return (
    <div className="guestpage" lang={lang}>
      {fontHref && <link rel="stylesheet" href={fontHref} />}
      <main id="main" className="guest">
        <div className="gstage">
          <InviteReveal design={inv.design} hint={g.tap}>
            <InviteCard inv={card} lang={lang} />
          </InviteReveal>
          <MusicPlayer src="/audio/wedding-music.mp3" label={g.music} />
        </div>
        <div className="gside">
          {d.hosts && <p className="ghosts">{g.hosted.replace("{h}", d.hosts)}</p>}
          {(when || venue || d.address || d.dress) && (
            <section className="gdetails" aria-labelledby="gd-h">
              <h2 id="gd-h">{g.where}</h2>
              {when && (
                <p className="gdrow"><CalendarClock aria-hidden="true" /><span>{when}</span></p>
              )}
              {(venue || d.address) && (
                <div className="gdrow">
                  <MapPin aria-hidden="true" />
                  <div>
                    {venue && <p>{venue}</p>}
                    {d.address && <p className="gdaddr">{d.address}</p>}
                    <a className="gdmap" href={maps} target="_blank" rel="noopener noreferrer">
                      {g.maps}<ExternalLink aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
              {d.dress && (
                <p className="gdrow"><Shirt aria-hidden="true" /><span>{g.dress.replace("{d}", d.dress)}</span></p>
              )}
            </section>
          )}
          {events.length > 0 && (
            <section className="gprog" aria-labelledby="gp-h">
              <h2 id="gp-h">{g.programme}</h2>
              <ol>
                {events.map((e, i) => {
                  const at = eventWhen(e, lang);
                  const map = e.map || (e.venue || e.address ? mapsSearch([e.venue, e.address.replace(/\n/g, ", ")].filter(Boolean).join(", ")) : "");
                  return (
                    <li key={e.id || i} className="gpev">
                      <span className="gpico" aria-hidden="true"><Icon name={iconOf(e.kind)} /></span>
                      <div className="gpbody">
                        <h3>{e.name}</h3>
                        {at && <p className="gpwhen">{at}</p>}
                        {(e.venue || e.address) && (
                          <p className="gpwhere">
                            {[e.venue, e.address].filter(Boolean).join(", ")}
                            {" "}
                            <a className="gdmap" href={map} target="_blank" rel="noopener noreferrer">{g.maps}<ExternalLink aria-hidden="true" /></a>
                          </p>
                        )}
                        {e.dress && <p className="gpmore">{g.dress.replace("{d}", e.dress)}</p>}
                        {e.note && <p className="gpmore">{e.note}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          <GuestForm slug={inv.slug} names={names} strings={g} by={formatDate(d.rsvp_by, lang)} />
          {phone && (
            <p className="gask">
              <Phone aria-hidden="true" />
              <span>
                {d.contact_name ? g.ask.replace("{n}", d.contact_name) : g.askHosts}
                <a className="gdmap" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>
              </span>
            </p>
          )}
          <footer className="gfooter">
            <p className="gmade">
              <a href="/">{!s.logoVersion && <BrandIcon />}<span>{g.foot.replace("Nimantran", s.siteName)}</span></a>
            </p>
            {!opensWithCurtain(inv.design) && <DoorCredit />}
          </footer>
        </div>
      </main>
    </div>
  );
}
