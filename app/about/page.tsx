import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: "About us", description: `Who makes ${s.siteName}, and what you can count on when you invite your guests with it.` };
}

/** Built-in text until the admin writes their own in Admin → Settings. */
function defaultAbout(site: string): string {
  return [
    `${site} makes animated invitations for the moments families gather for: weddings and engagements, birthdays, anniversaries, housewarmings and festivals.`,
    "An invitation should feel like being welcomed at the door, not like another forwarded image. So every invitation opens with a carved wooden door, reads in English, Hindi or Marathi, and lets each guest reply with a single tap.",
    "Behind the door, the practical side is taken care of: one link that never goes out of date, a live count of who is coming, and a guest list you can hand to the caterer.",
  ].join("\n\n");
}

export default async function About() {
  const s = await getSettings();
  const text = s.aboutText || defaultAbout(s.siteName);
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  const [lead, ...rest] = paras;

  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="abouthero" aria-labelledby="about-h">
          <div className="aboutcopy">
            <h1 id="about-h">About {s.siteName}</h1>
            {lead && <p className="aboutlead">{lead}</p>}
            {rest.length > 0 && <div className="prose">{rest.map((p, i) => <p key={i}>{p}</p>)}</div>}
          </div>
          <figure className="aboutart">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/about-door.webp" width={380} height={475} alt="A carved wooden door swinging open onto a room lit by a diya" />
            <figcaption>Every invitation opens with this door.</figcaption>
          </figure>
        </section>

        <section className="block" aria-labelledby="promise-h">
          <h2 id="promise-h">What you can count on</h2>
          <div className="promises">
            <div><h3>Guests need nothing</h3><p>No app, no sign-up and no password. The invitation opens in any browser and a reply takes one tap.</p></div>
            <div><h3>{s.paymentsMode === "free" ? "No charges" : "You pay once"}</h3><p>{s.paymentsMode === "free" ? "Publishing is free right now. No subscription." : "One payment per invitation when you publish. No subscription, nothing to renew."}</p></div>
            <div><h3>Your guest list stays yours</h3><p>Only people with the link can open the invitation, and only you can see who replied.</p></div>
          </div>
        </section>

        <section className="ctaband">
          <h2>Have a question, or want to work with us?</h2>
          <div className="row">
            <Link className="btn big light" href="/contact">Contact us</Link>
            <Link className="btn big ghost" href="/how-it-works">How it works</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
