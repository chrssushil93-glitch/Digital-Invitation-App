import type { Metadata } from "next";
import Link from "next/link";
import InviteCard from "@/components/InviteCard";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { catLabel, designs, longSampleFor, sampleDates, sampleFor, type Lang } from "@/lib/designs";
import { asLang } from "@/lib/i18n";
import { LANGS } from "@/lib/langs";
import "../design.css";

export const metadata: Metadata = {
  title: "Template sheet",
  description: "Every Nimantran template with sample details, in each of the thirteen invitation languages.",
  robots: { index: false },
};

/** Every template side by side with sample details, for checking the collection as a whole and in each language. */
export default function TemplateSheet({ searchParams }: { searchParams: { lang?: string; text?: string; set?: string } }) {
  const lang = asLang(searchParams.lang);
  const long = searchParams.text === "long";
  // the original designs (drawn scenes and motifs) can be checked the same way
  const classic = searchParams.set === "classic";
  const href = (l: Lang, lg: boolean, c = classic) => {
    const q = new URLSearchParams({ ...(l !== "en" ? { lang: l } : {}), ...(lg ? { text: "long" } : {}), ...(c ? { set: "classic" } : {}) }).toString();
    return `/design/templates${q ? `?${q}` : ""}`;
  };
  const date = sampleDates()[lang];
  const list = designs.filter((d) => (classic ? !d.doc && !d.x : d.doc));
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main" className="ds">
        <header className="dshero">
          <p className="eyebrow"><Link href="/design">Design system</Link></p>
          <h1 className="display">Template sheet</h1>
          <p className="lead">{classic
            ? <>All {list.length} original designs with the sample details a host sees first.</>
            : <>All {list.length} templates with the sample details a host sees first. Each one is a document of text, ornaments and type, so it reads the same in every language.</>}</p>
          <div className="tsheetnav">
            <nav className="seg" aria-label="Language">
              {LANGS.map((l) => (
                <Link key={l.id} href={href(l.id, long)} lang={l.id} aria-current={l.id === lang ? "page" : undefined}>{l.own}</Link>
              ))}
            </nav>
            <nav className="seg" aria-label="Designs">
              <Link href={href(lang, long, false)} aria-current={!classic ? "page" : undefined}>Templates</Link>
              <Link href={href(lang, long, true)} aria-current={classic ? "page" : undefined}>Original designs</Link>
            </nav>
            <nav className="seg" aria-label="Sample details">
              <Link href={href(lang, false)} aria-current={!long ? "page" : undefined}>Usual details</Link>
              <Link href={href(lang, true)} aria-current={long ? "page" : undefined}>Long details</Link>
            </nav>
          </div>
        </header>
        <ul className="tsheet">
          {list.map((d) => {
            const base = sampleFor(d.c, lang);
            // one name stays one name (a birthday), so the long details stay true to each occasion
            const ld = longSampleFor(lang);
            const s = long ? { ...base, ...ld, n2: base.n2 ? ld.n2 : "" } : base;
            return (
              <li key={d.n}>
                <InviteCard lang={lang} inv={{ ...s, occ: d.c, date_text: date, design: d.n }} />
                <p><b>{d.n}</b> <span>{catLabel(d.c)} · ₹{d.p}</span></p>
              </li>
            );
          })}
        </ul>
      </main>
      <SiteFooter />
    </div>
  );
}
