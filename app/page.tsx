import Link from "next/link";
import { designs } from "@/lib/designs";
import SiteHeader from "@/components/SiteHeader";
import DoorReveal from "@/components/DoorReveal";
import InviteCard from "@/components/InviteCard";
import DesignGallery from "@/components/DesignGallery";
import CategoryTiles from "@/components/CategoryTiles";
import SiteFooter from "@/components/SiteFooter";
import Stars from "@/components/Stars";
import { serverClient } from "@/lib/supabase/server";
import { categoryBy, sampleDates } from "@/lib/designs";
import { getSettings, priceMap, visibleDesigns } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  const s = await getSettings();
  const prices = priceMap(s);
  const offered = visibleDesigns(s);
  const paid = offered.map((d) => prices[d.n]).filter((p) => p > 0);
  const freeAll = s.paymentsMode === "free" || paid.length === 0;
  const from = paid.length ? Math.min(...paid) : 0;
  const reviews = await latestReviews();
  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="hero">
          <div className="herotext">
            <p className="eyebrow">Animated invitations in हिन्दी, English and मराठी</p>
            <h1>{s.heroTitle}</h1>
            <p className="lead">{s.heroText}</p>
            <div className="row herobtns">
              <Link className="btn big" href="/create">Create an invitation</Link>
              <Link className="btn ghost big wideonly-sm" href="/categories">Browse categories</Link>
            </div>
            <p className="note trust">
              {freeAll ? "Free to design, preview and publish." : `Free to design and preview. Pay from ₹${from.toLocaleString("en-IN")} only when you publish.`}
            </p>
            {/* Phones: the categories as a row of icons, right under the button and its note (the section below is for wider screens). */}
            <nav className="herocats" aria-label="Categories">
              <CategoryTiles offered={offered} headingLevel="none" phone="row" />
            </nav>
          </div>
          <div className="heroart">
            <DoorReveal hint="Tap to open" replayLabel="Replay the doors" autoOpenMs={2600}>
              <InviteCard lang="en" inv={{ n1: "Meera", n2: "Kabir", occ: "wedding", date_text: "14 February 2027", time_text: "7:30 PM",
                venue: "City Palace, Udaipur", msg: "With the blessings of our families, we invite you to celebrate with us.", design: (offered[0] ?? designs[0]).n }} />
            </DoorReveal>
          </div>
        </section>

        <section className="block catsblock" aria-labelledby="cats-h">
          <div className="sectionhead">
            <h2 id="cats-h">What are we celebrating?</h2>
            <Link className="linkbtn" href="/categories">All categories</Link>
          </div>
          <CategoryTiles offered={offered} headingLevel={3} />
        </section>

        <section className="block" aria-labelledby="how-h">
          <div className="sectionhead">
            <h2 id="how-h">Ready in five minutes</h2>
            <Link className="linkbtn" href="/how-it-works">See every step</Link>
          </div>
          <ol className="how">
            <li><span className="hownum">1</span><h3>Design it</h3><p>Choose a template, type your names, date and venue, and watch the preview update as you type.</p></li>
            <li><span className="hownum">2</span><h3>{freeAll ? "Publish" : <>Pay once &amp; publish</>}</h3><p>{freeAll ? "Publish in one tap. No subscription, no app for guests." : "Pay securely with UPI, card or net banking through Razorpay. No subscription."}</p></li>
            <li><span className="hownum">3</span><h3>Share &amp; track</h3><p>Send the link on WhatsApp. See who opened it and who is coming, live.</p></li>
          </ol>
        </section>

        <section className="block" id="designs" aria-labelledby="designs-h">
          <div className="sectionhead">
            <h2 id="designs-h">Start with a design</h2>
            <Link className="linkbtn" href="/templates">All {offered.length} templates</Link>
          </div>
          <DesignGallery visible={offered.map((d) => d.n)} prices={prices} freeAll={s.paymentsMode === "free"} dates={sampleDates()} limit={8} />
          <div className="gmore"><Link className="btn ghost" href="/templates">See all {offered.length} templates</Link></div>
        </section>

        <section className="block" aria-labelledby="after-h">
          <p className="eyebrow">After you press send</p>
          <h2 id="after-h">Everything that happens next, handled.</h2>
          <div className="feat">
            <div><h3>One link for every guest</h3><p>Share on WhatsApp, Instagram or SMS. Edit the venue or time later and the same link shows the update.</p></div>
            <div><h3>See who opened it</h3><p>Views per day and unique guests, so you know who has seen it before you call.</p></div>
            <div><h3>RSVPs that answer themselves</h3><p>Guests choose coming, maybe or can&apos;t make it, add a head-count and leave a blessing.</p></div>
            <div><h3>A guest list for the caterer</h3><p>Every reply in one list with head-counts. Download it as CSV for Excel or Sheets.</p></div>
          </div>
        </section>

        {reviews && reviews.count > 0 && (
          <section className="block" aria-labelledby="rev-h">
            <div className="sectionhead">
              <h2 id="rev-h">What hosts say</h2>
              <Link className="linkbtn" href="/reviews">{reviews.count > reviews.rows.length ? `All ${reviews.count} reviews` : "Write a review"}</Link>
            </div>
            <div className="rlist">
              {reviews.rows.map((r) => (
                <article key={r.id} className="rcard">
                  <Stars value={r.rating} label={`${r.rating} out of 5 stars`} />
                  <blockquote>{r.body}</blockquote>
                  <footer><b>{r.name}</b>{categoryBy(r.occasion) && <span>{categoryBy(r.occasion)!.name}</span>}</footer>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="ctaband">
          <h2>Your celebration deserves a beautiful invitation.</h2>
          <Link className="btn big light" href="/create">Start designing, it&apos;s free</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

type HomeReview = { id: string; name: string; occasion: string; rating: number; body: string };

/** The three newest approved reviews, or nothing if there are none (or the database is not updated yet). */
async function latestReviews(): Promise<{ count: number; rows: HomeReview[] } | null> {
  try {
    const { data, error } = await serverClient().rpc("get_reviews", { p_limit: 3, p_offset: 0 });
    return error ? null : (data as { count: number; rows: HomeReview[] });
  } catch {
    return null;
  }
}
