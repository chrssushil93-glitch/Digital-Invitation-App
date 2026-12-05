import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import DesignGallery from "@/components/DesignGallery";
import CategoryTiles from "@/components/CategoryTiles";
import { CatMark } from "@/components/Icon";
import { categories, categoryArt, categoryBy, categoryOf } from "@/lib/designs";
import { getSettings, priceMap, visibleDesigns } from "@/lib/settings";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { cat: string } }): Metadata {
  const c = categoryBy(params.cat);
  return c ? { title: c.title, description: c.blurb } : { title: "Not found" };
}

export default async function CategoryPage({ params }: { params: { cat: string } }) {
  const c = categoryBy(params.cat);
  if (!c) notFound();
  const s = await getSettings();
  const prices = priceMap(s);
  const offered = visibleDesigns(s);
  const items = offered.filter((d) => categoryOf(d.c) === c.id);
  const freeAll = s.paymentsMode === "free";
  const paid = items.map((d) => prices[d.n]).filter((p) => p > 0);
  const from = paid.length ? Math.min(...paid) : 0;
  const first = items[0];

  return (
    <div className="wrap">
      <SiteHeader />
      <main>
        <section className="catband" style={{ "--ca": c.a, "--cb": c.b } as React.CSSProperties} aria-labelledby="cat-h">
          <div>
            <p className="crumbs"><Link href="/categories">Categories</Link> / {c.name}</p>
            <div className="cattitle">
              <CatMark id={c.id} a={c.a} b={c.b} />
              <h1 id="cat-h">{c.title}</h1>
            </div>
            <p className="lead">{c.blurb}</p>
            {first && (
              <Link className="btn big catbtn" href={`/create?d=${encodeURIComponent(first.n)}`}>Create a {c.name.toLowerCase()} invitation</Link>
            )}
            <p className="catfacts">
              <span>{items.length} design{items.length === 1 ? "" : "s"}</span>
              <span>{freeAll || !paid.length ? "Free to publish" : `From ₹${from.toLocaleString("en-IN")}, paid once`}</span>
              <span>English, हिन्दी, मराठी</span>
            </p>
          </div>
          <div className="catart" dangerouslySetInnerHTML={{ __html: categoryArt(c) }} />
        </section>

        <section className="block" aria-labelledby="designs-h">
          <div className="sectionhead">
            <h2 id="designs-h">Choose a design</h2>
            <p className="note">Each design opens in the editor with sample text for this occasion. Change anything, preview it, and pay only when you publish.</p>
          </div>
          {items.length ? (
            <DesignGallery visible={items.map((d) => d.n)} prices={prices} freeAll={freeAll} group="occasion" />
          ) : (
            <p className="panel empty-inline">No {c.name.toLowerCase()} designs are on offer right now. Browse the other categories below.</p>
          )}
        </section>

        <section className="block" aria-labelledby="how-h">
          <h2 id="how-h">From design to replies</h2>
          <ol className="how">
            <li><span className="hownum">1</span><h3>Make it yours</h3><p>Type the names, date and venue, and pick English, Hindi or Marathi. The preview updates as you type.</p></li>
            <li><span className="hownum">2</span><h3>{freeAll ? "Publish" : "Pay once and publish"}</h3><p>{freeAll ? "Publish in one tap. No subscription." : "UPI, card or net banking through Razorpay. No subscription, no extra charges."}</p></li>
            <li><span className="hownum">3</span><h3>Share and track</h3><p>Send one link on WhatsApp. See who opened it and who is coming. <Link href="/how-it-works">How it works</Link></p></li>
          </ol>
        </section>

        <section className="block" aria-labelledby="more-h">
          <h2 id="more-h" style={{ marginBottom: "1.2rem" }}>Celebrating something else?</h2>
          <CategoryTiles offered={offered} only={categories.filter((x) => x.id !== c.id).map((x) => x.id)} compact headingLevel={3} phone="row" />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
