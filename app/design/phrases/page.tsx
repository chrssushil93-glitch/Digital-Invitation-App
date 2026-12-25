import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { LANGS, isLang } from "@/lib/langs";
import { phraseTable } from "@/lib/phrases";
import "../design.css";

export const metadata: Metadata = {
  title: "Phrases in every language",
  description: "Every phrase a Nimantran invitation shows, side by side in each of the thirteen invitation languages.",
  robots: { index: false },
};

/** A phrase with its gaps ({n}, {occ+}) set apart: they are filled in with the host's or guest's words, never translated. */
function Words({ text }: { text: string }) {
  return <>{text.split(/(\{[a-z+]+\})/i).map((p, i) => (/^\{[a-z+]+\}$/i.test(p) ? <span key={i} className="ph">{p}</span> : p))}</>;
}

/**
 * Every phrase of every invitation language side by side (lib/phrases.ts), for a native speaker to check.
 * ?only=<code> shows English beside that one language.
 */
export default function PhrasesPage({ searchParams }: { searchParams: { only?: string } }) {
  const only = isLang(searchParams.only) && searchParams.only !== "en" ? searchParams.only : null;
  const cols = only ? LANGS.filter((l) => l.id === "en" || l.id === only) : LANGS;
  const table = phraseTable();
  const count = table.reduce((n, s) => n + s.rows.length, 0);
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main" className="ds">
        <header className="dshero">
          <p className="eyebrow"><Link href="/design">Design system</Link></p>
          <h1 className="display">Phrases in every language</h1>
          <p className="lead">
            All {count} phrases a card or a guest page can show, with what each says in the thirteen invitation languages. Words in
            braces, such as <span className="ph">{"{n}"}</span>, are filled in with a name or a date and stay as they are.
            A correction is a one-line edit in the file each section names.
          </p>
          <nav className="seg phraselangs" aria-label="Languages shown">
            <Link href="/design/phrases" aria-current={!only ? "page" : undefined}>All languages</Link>
            {LANGS.filter((l) => l.id !== "en").map((l) => (
              <Link key={l.id} href={`/design/phrases?only=${l.id}`} lang={l.id} aria-current={only === l.id ? "page" : undefined}>{l.own}</Link>
            ))}
          </nav>
          <nav className="phrasejump" aria-label="Sections">
            {table.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}
          </nav>
        </header>
        {table.map((s) => (
          <section key={s.id} id={s.id} className="phrasesec" aria-labelledby={`${s.id}-h`}>
            <h2 id={`${s.id}-h`}>{s.title}</h2>
            <p className="note">{s.where}</p>
            <div className="phrasescroll" tabIndex={0} role="region" aria-labelledby={`${s.id}-h`}>
              <table className="phrasetable">
                <thead>
                  <tr>
                    <th scope="col">Phrase</th>
                    {cols.map((l) => (
                      <th key={l.id} scope="col"><span lang={l.id}>{l.own}</span>{l.id !== "en" && <small>{l.name}</small>}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r) => (
                    <tr key={r.key}>
                      <th scope="row">{r.label}</th>
                      {cols.map((l) => <td key={l.id} lang={l.id}><Words text={r.values[l.id]} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
