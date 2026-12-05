import Link from "next/link";
import MainNav from "@/components/MainNav";
import ThemeToggle from "@/components/ThemeToggle";
import { currentAccount, hasSessionCookie } from "@/lib/auth";
import { categories } from "@/lib/designs";
import { getSettings, logoUrl } from "@/lib/settings";

/** Top bar on every host-facing page: logo, announcement banner, the main menu and the right links for who is signed in. */
export default async function SiteHeader({ minimal = false }: { minimal?: boolean }) {
  const s = await getSettings();
  const acct = !minimal && hasSessionCookie() ? await currentAccount() : null;
  return (
    <>
      {s.bannerOn && s.bannerText && <p className="sitebanner" role="note">{s.bannerText}</p>}
      <header className="sitehead">
        <Link className="logo" href="/" aria-label={`${s.siteName} home`}>
          {s.logoVersion ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="logoimg" src={logoUrl(s)} alt={s.siteName} />
          ) : (
            <>
              <span className="logomark" aria-hidden="true">{s.siteName.slice(0, 1)}</span>
              <span>{s.siteName}</span>
            </>
          )}
        </Link>
        {minimal ? (
          <ThemeToggle />
        ) : (
          <MainNav
            categories={categories.map((c) => ({ id: c.id, name: c.name, a: c.a, b: c.b }))}
            account={acct ? { email: acct.email, admin: acct.admin } : null}
          />
        )}
      </header>
    </>
  );
}
