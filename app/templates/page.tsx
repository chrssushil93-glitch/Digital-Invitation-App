import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import TemplateGallery from "@/components/TemplateGallery";
import { galleryState } from "@/lib/gallery";
import { sampleDates } from "@/lib/designs";
import { getSettings, priceMap, visibleDesigns } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Templates",
  description: "Invitation templates for weddings, birthdays, anniversaries, parties and festivals. Free to try in English, Hindi and Marathi.",
};

export default async function Templates({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const s = await getSettings();
  const prices = priceMap(s);
  const offered = visibleDesigns(s);
  const freeAll = s.paymentsMode === "free";
  const paid = offered.map((d) => prices[d.n]).filter((p) => p > 0);
  const from = paid.length ? Math.min(...paid) : 0;
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main">
        <header className="ghead">
          <h1 className="pagetitle">Templates</h1>
          <p className="lead">
            {offered.length} designs for weddings, birthdays, anniversaries, parties and festivals, each in English, हिन्दी and मराठी.
            {" "}Open one to see it filled in{freeAll || !from ? "." : `; publishing starts at ₹${from.toLocaleString("en-IN")}.`}
          </p>
        </header>
        <TemplateGallery
          items={offered.map((d) => ({ n: d.n, price: prices[d.n] ?? d.p }))}
          freeAll={freeAll}
          dates={sampleDates()}
          initial={galleryState(searchParams)}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
