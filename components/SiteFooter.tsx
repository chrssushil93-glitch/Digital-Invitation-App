import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import DoorCredit from "@/components/DoorCredit";
import Icon from "@/components/Icon";
import InstallApp from "@/components/InstallApp";
import TabBar from "@/components/TabBar";
import { currentAccount, hasSessionCookie } from "@/lib/auth";
import { categories } from "@/lib/designs";
import { CATEGORY_ICON } from "@/lib/icons";
import { getSettings } from "@/lib/settings";

/** Footer of the public pages: categories, the site's pages and how to reach support. On phones, also the tab bar. */
export default async function SiteFooter() {
  const s = await getSettings();
  const acct = hasSessionCookie() ? await currentAccount() : null;
  const phone = s.supportPhone.replace(/[^\d+]/g, "");
  return (
    <>
      <footer className="bigfoot">
        <div className="footgrid">
          <div className="footbrand">
            <Link className="logo" href="/" aria-label={`${s.siteName} home`}><BrandLogo s={s} size="foot" /></Link>
            <p className="note">Animated invitations in English, Hindi and Marathi. One link for every guest, with replies you can count.</p>
          </div>
          <nav aria-labelledby="fc-h">
            <h2 className="foothead" id="fc-h">Occasions</h2>
            <ul className="footcats">
              {categories.map((c) => (
                <li key={c.id}><Link href={`/categories/${c.id}`}><Icon name={CATEGORY_ICON[c.id]} />{c.name}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-labelledby="fp-h">
            <h2 className="foothead" id="fp-h">{s.siteName}</h2>
            <ul>
              <li><Link href="/templates">Templates</Link></li>
              <li><Link href="/how-it-works">How it works</Link></li>
              <li><Link href="/reviews">Reviews</Link></li>
              <li><Link href="/about">About us</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </nav>
          <div>
            <h2 className="foothead">Get help</h2>
            <ul>
              {s.supportEmail && <li><a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></li>}
              {phone && <li><a href={`https://wa.me/${phone.replace(/^\+/, "")}`} target="_blank" rel="noreferrer">WhatsApp {s.supportPhone}</a></li>}
              <li><Link href="/contact">Send us a message</Link></li>
              <li><Link href={acct ? "/studio/invitations" : "/login"}>{acct ? "My invitations" : "Log in"}</Link></li>
              <InstallApp variant="item" />
            </ul>
          </div>
        </div>
        <div className="footbase">
          <p>© {new Date().getFullYear()} {s.siteName}</p>
          <DoorCredit />
        </div>
      </footer>
      <TabBar signedIn={Boolean(acct)} />
    </>
  );
}
