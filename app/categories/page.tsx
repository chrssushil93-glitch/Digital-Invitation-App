import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import CategoryTiles from "@/components/CategoryTiles";
import { getSettings, visibleDesigns } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Categories",
  description: "Animated invitations for weddings, birthdays, anniversaries, parties and festivals, in English, Hindi and Marathi.",
};

export default async function Categories() {
  const s = await getSettings();
  const offered = visibleDesigns(s);
  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="pagehero">
          <h1>Invitations for every occasion</h1>
          <p className="lead">
            Pick what you are celebrating. Every design works in English, Hindi and Marathi, and every invitation opens with the same carved wooden door.
          </p>
        </section>
        <CategoryTiles offered={offered} phone="list" />
        <section className="ctaband" style={{ marginTop: "3rem" }}>
          <h2>Not sure where to start? Try any design for free.</h2>
          <Link className="btn big light" href="/create">Open the editor</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
