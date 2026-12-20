import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SupportLine from "@/components/SupportLine";
import DesignArt from "@/components/DesignArt";
import ClubStart from "@/components/club/studio/ClubStart";
import { currentAccount, hasSessionCookie } from "@/lib/auth";
import { getSettings, isFree, priceOf, visibleDesigns } from "@/lib/settings";
import { designBy } from "@/lib/designs";
import { CLUB } from "@/lib/club";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Start The Midnight Club" };

/** The coming New Year's Eve, as YYYY-MM-DD (Indian time). */
function nextEve(): string {
  const now = new Date(Date.now() + 5.5 * 3600 * 1000);
  const y = now.getUTCMonth() === 0 && now.getUTCDate() === 1 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  return `${y}-12-31`;
}

/**
 * Where The Midnight Club starts (the gallery's "Use this design" lands here): the party's name, date and
 * time make a draft, and the dashboard opens on it. Signed out, it asks for a sign-in and comes back.
 */
export default async function StartClub() {
  const settings = await getSettings();
  const acct = hasSessionCookie() ? await currentAccount() : null;
  const offered = visibleDesigns(settings).some((d) => d.n === CLUB);
  const closed = !settings.acceptingNew && !acct?.admin;
  const price = isFree(settings, CLUB)
    ? "Free to set up, preview and publish."
    : `Free to set up and preview. ₹${priceOf(settings, CLUB).toLocaleString("en-IN")} when you publish it for your guests.`;

  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main" className="cstart">
        <div className="cstart-art" aria-hidden="true">
          <DesignArt d={designBy(CLUB)} full lazy={false} />
        </div>
        <div className="cstart-body">
          <h1 className="pagetitle">The Midnight Club</h1>
          <p className="cstart-lead">
            A New Year&apos;s Eve invitation your guests play through: a carnival gate, a sealed letter, four stalls and
            a wall everyone pins their luck to. Start with the party&apos;s name. Everything else waits in the dashboard,
            with a live preview beside it.
          </p>
          {!offered ? (
            <div className="panel notice" role="status">
              <h2 className="h3">Not available right now</h2>
              <p>The Midnight Club is not being offered at the moment. Other templates are ready to use.</p>
              <div className="row"><Link className="btn ghost small" href="/templates">See the templates</Link></div>
            </div>
          ) : closed ? (
            <div className="panel notice" role="status">
              <h2 className="h3">New invitations are paused</h2>
              <p>We are not taking new invitations at the moment. Please check back soon.</p>
              <SupportLine />
            </div>
          ) : acct ? (
            <ClubStart date={nextEve()} time="21:00" price={price} />
          ) : (
            <div className="cstart-signin">
              <Link className="btn big" href="/login?next=/create/club">Sign in to start</Link>
              <p className="note">{price} Signing in keeps your party in your account, so you can come back to it.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
