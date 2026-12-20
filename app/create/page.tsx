import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import InviteEditor from "@/components/InviteEditor";
import { isStep } from "@/lib/steps";
import SupportLine from "@/components/SupportLine";
import { currentAccount, hasSessionCookie } from "@/lib/auth";
import { getSettings, visibleDesigns } from "@/lib/settings";
import { designBy, sampleDates, sampleFor } from "@/lib/designs";
import { asLang } from "@/lib/i18n";
import { isClub } from "@/lib/club";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create an invitation" };

/** Public editor: anyone can pick a template and fill it in; saving asks for a login. */
export default async function Create({ searchParams }: { searchParams: { d?: string; restore?: string; lang?: string; step?: string } }) {
  // The Midnight Club is not a card: it starts with its own short form and has its own dashboard.
  if (isClub(searchParams.d)) redirect("/create/club");
  const settings = await getSettings();
  const acct = hasSessionCookie() ? await currentAccount() : null;
  const offered = visibleDesigns(settings);
  const design = offered.some((x) => x.n === searchParams.d) ? searchParams.d! : offered[0]?.n ?? "Royal Portico";
  const closed = !settings.acceptingNew && !acct?.admin;
  const occ = designBy(design).c;
  // Opened from a template preview shown in Hindi or Marathi: start in that language.
  const lang = asLang(searchParams.lang);
  const sample = sampleFor(occ, lang);
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main" className="studio">
        <div className="edhead">
          <div className="edtitle">
            <h1 className="pagetitle">Create your invitation</h1>
            <p className="note">
              {settings.paymentsMode === "free"
                ? "Design, preview and publish for free."
                : "Free to design and preview. You pay only when you publish and share it."}
            </p>
          </div>
        </div>
        {closed ? (
          <div className="panel notice" role="status">
            <h2 className="h3">New invitations are paused</h2>
            <p>We are not taking new invitations at the moment. Please check back soon.</p>
            <SupportLine />
            <div className="row"><Link className="btn ghost small" href="/">Back to the home page</Link></div>
          </div>
        ) : (
          <InviteEditor
            settings={settings}
            v={{ id: "", ...sample, occ, lang, date_text: sampleDates()[lang], design, font: "", layout: "" }}
            restoreDraft={searchParams.restore === "1"}
            state="new"
            // From a template picked in the gallery the occasion and template are settled: start at the details.
            step={isStep(searchParams.step) ? searchParams.step : searchParams.d ? "details" : "occasion"}
            canUpload={Boolean(acct && !acct.blocked)}
            loginHref={acct ? undefined : "/login?next=/studio/new"}
            hint={acct ? undefined : "Sign in to save. Nothing you typed is lost."}
          />
        )}
      </main>
    </div>
  );
}
