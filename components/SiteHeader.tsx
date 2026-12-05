import Link from "next/link";
import MainNav from "@/components/MainNav";
import ThemeToggle from "@/components/ThemeToggle";
import { currentAccount, hasSessionCookie, initials } from "@/lib/auth";
import { categories } from "@/lib/designs";
import BrandLogo from "@/components/BrandLogo";
import { getSettings } from "@/lib/settings";

/** Top bar on every host-facing page: logo, announcement banner, the main menu and the right links for who is signed in. */
export default async function SiteHeader({ minimal = false }: { minimal?: boolean }) {
  const s = await getSettings();
  const acct = !minimal && hasSessionCookie() ? await currentAccount() : null;
  return (
    <>
      {s.bannerOn && s.bannerText && <p className="sitebanner" role="note">{s.bannerText}</p>}
      <header className="sitehead">
        <Link className="logo" href={acct ? "/studio" : "/"} aria-label={`${s.siteName} home`}>
          <BrandLogo s={s} />
        </Link>
        {minimal ? (
          <div className="navacts"><ThemeToggle /></div>
        ) : (
          <MainNav
            categories={categories.map((c) => ({ id: c.id, name: c.name, a: c.a, b: c.b }))}
            account={acct ? { email: acct.email, name: acct.name, initials: initials(acct), admin: acct.admin } : null}
          />
        )}
      </header>
    </>
  );
}
