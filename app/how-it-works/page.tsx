import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import CategoryTiles from "@/components/CategoryTiles";
import DoorReveal from "@/components/DoorReveal";
import InviteCard from "@/components/InviteCard";
import { designs, sampleDates } from "@/lib/designs";
import { getSettings, priceMap, visibleDesigns } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "How it works",
  description: "Pick a design, add your details, publish once and share one link. Guests reply with a tap and you see who is coming.",
};

export default async function HowItWorks() {
  const s = await getSettings();
  const offered = visibleDesigns(s);
  const prices = priceMap(s);
  const paid = offered.map((d) => prices[d.n]).filter((p) => p > 0);
  const freeAll = s.paymentsMode === "free" || paid.length === 0;
  const from = paid.length ? Math.min(...paid) : 0;
  const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
  // The demo beside the steps: a different design from the home page's, dated six weeks out.
  const demo = offered.find((d) => d.n === "Garden Dance") ?? offered[1] ?? offered[0] ?? designs[0];

  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="pagehero">
          <h1>From a blank card to replies in five minutes</h1>
          <p className="lead">No printing, no app for your guests and no chasing people for an answer. Here is everything that happens, step by step.</p>
        </section>

        <div className="howguide">
        <ol className="guidesteps" aria-label="Steps">
          <li>
            <span className="hownum">1</span>
            <div><h2 className="h3">Pick a design</h2>
              <p>Browse by what you are celebrating: <Link href="/categories/wedding">weddings</Link>, <Link href="/categories/birthday">birthdays</Link>,{" "}
                <Link href="/categories/anniversary">anniversaries</Link>, <Link href="/categories/party">parties</Link> or{" "}
                <Link href="/categories/festival">festivals</Link>. Every design is free to try.</p></div>
          </li>
          <li>
            <span className="hownum">2</span>
            <div><h2 className="h3">Add your details</h2>
              <p>Names, date, time, venue and a few words for your guests, in English, Hindi or Marathi. The preview updates as you type, and you can play the door opening exactly as guests will see it.</p></div>
          </li>
          <li>
            <span className="hownum">3</span>
            <div><h2 className="h3">{freeAll ? "Publish" : "Pay once and publish"}</h2>
              <p>{freeAll
                ? "Publishing is free right now. One tap and your invitation is live."
                : `Pay once for that invitation, from ${rupees(from)}, with UPI, card or net banking through Razorpay. No subscription and nothing to renew.`}</p></div>
          </li>
          <li>
            <span className="hownum">4</span>
            <div><h2 className="h3">Share one link</h2>
              <p>Send it on WhatsApp, Instagram or SMS. Guests open it in their phone&apos;s browser: no app to install and no account to create. If you change the venue or time later, the same link shows the update.</p></div>
          </li>
          <li>
            <span className="hownum">5</span>
            <div><h2 className="h3">Watch the replies come in</h2>
              <p>Guests answer coming, maybe or can&apos;t make it, add how many people are coming and leave a blessing. You see every reply, plus who has opened the invitation, in <Link href="/studio">My invitations</Link>. Download the list as a CSV for the caterer.</p></div>
          </li>
        </ol>

        <aside className="howstage" aria-labelledby="howstage-h">
          <h2 className="sr-only" id="howstage-h">What your guests see</h2>
          <div className="howcard">
            <DoorReveal hint="Tap to open" replayLabel="Replay the doors" autoOpenMs={4000}>
              <InviteCard lang="en" inv={{ n1: "Ananya", n2: "Rohan", occ: "wedding", date_text: sampleDates().en, time_text: "7:00 PM",
                venue: "Lotus Lawns, Pune", msg: "Together with our families, we would love you to be there.", design: demo.n }} />
            </DoorReveal>
          </div>
          <p className="howcap">This is what your guests see first: the doors open, then the invitation.</p>
        </aside>
        </div>

        <section className="block" aria-labelledby="faq-h" style={{ marginTop: "2.5rem" }}>
          <h2 id="faq-h" style={{ marginBottom: "1.2rem" }}>Questions hosts ask</h2>
          <div className="faq">
            <details><summary>Do my guests need an app or an account?</summary>
              <p>No. The invitation opens in any phone or computer browser, and guests reply with their name and a tap.</p></details>
            <details><summary>Can I change the details after publishing?</summary>
              <p>Yes. Edit the names, date, time, venue or message whenever you like and the same link shows the new version. You can also switch to another design that costs the same or less than you paid.</p></details>
            <details><summary>Which languages can I use?</summary>
              <p>English, Hindi and Marathi. Choose the language in the editor; the invitation and the reply form appear in that language.</p></details>
            <details><summary>What does it cost?</summary>
              <p>{freeAll
                ? "Designing, previewing and publishing are free right now."
                : `Designing and previewing are free. You pay once per invitation when you publish, from ${rupees(from)} depending on the design. There is no subscription.`}</p></details>
            <details><summary>How do I see who is coming?</summary>
              <p>Open the invitation in My invitations. Replies, head-counts and views appear as they arrive, and you can download everything as a CSV file for Excel or Google Sheets.</p></details>
            <details><summary>Who can see my invitation?</summary>
              <p>Only people who have the link. Invitations are not listed anywhere on the site, and search engines are asked not to show them. Only you can see the replies.</p></details>
            <details><summary>What if my payment does not go through?</summary>
              <p>If you were charged, the invitation is published as soon as Razorpay confirms the payment, even if you closed the page. If it still shows as unpaid, <Link href="/contact">send us a message</Link> with your payment reference.</p></details>
          </div>
        </section>

        <section className="block" aria-labelledby="start-h">
          <h2 id="start-h" style={{ marginBottom: "1.2rem" }}>Start with your occasion</h2>
          <CategoryTiles offered={offered} compact headingLevel={3} />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
