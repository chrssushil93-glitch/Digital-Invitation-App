"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, LogOut, Mail, Menu, Plus, Settings, Shield, X } from "lucide-react";
import { signOut } from "@/app/studio/actions";
import Icon, { CatMark } from "@/components/Icon";
import ThemeToggle from "@/components/ThemeToggle";
import type { CategoryId } from "@/lib/designs";
import { HOST_NAV, PAGES, VISITOR_NAV, here } from "@/lib/nav";

type NavCategory = { id: CategoryId; name: string; a: string; b: string };
export type NavAccount = { email: string; name: string; initials: string; admin: boolean } | null;

/**
 * The header's menu.
 * Signed in: Home, Templates, My invitations, Guests, then Create invitation and the account menu.
 * Visitors: Templates, Occasions, How it works, Reviews, then Log in and Create invitation.
 * Below 1040px the links move into a sheet opened by the menu button; on phones the tab bar
 * (components/TabBar.tsx) replaces that button. Open menus close on navigation, Escape and a click outside.
 */
export default function MainNav({ categories, account }: { categories: NavCategory[]; account: NavAccount }) {
  const path = usePathname() ?? "/";
  const navRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    navRef.current?.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));
    sheetRef.current?.close();
  }, [path]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const closeOthers = (e: PointerEvent) => {
      nav.querySelectorAll("details[open]").forEach((d) => {
        if (!d.contains(e.target as Node)) d.removeAttribute("open");
      });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const open = nav.querySelector<HTMLDetailsElement>("details[open]");
      if (!open) return;
      open.removeAttribute("open");
      open.querySelector<HTMLElement>("summary")?.focus();
    };
    document.addEventListener("pointerdown", closeOthers);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", closeOthers);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  // The page behind the sheet stays still while it is open.
  useEffect(() => {
    if (!sheetOpen) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [sheetOpen]);

  const openSheet = () => {
    const d = sheetRef.current;
    if (!d || d.open) return;
    d.showModal();
    setSheetOpen(true);
  };
  const closeSheet = () => sheetRef.current?.close();
  const inOccasions = path.startsWith("/categories");
  const links = account ? HOST_NAV : VISITOR_NAV;

  return (
    <nav className="mainnav" aria-label="Main" ref={navRef}>
      <ul className="navlinks">
        {links.map((l, i) => [
          <li key={l.href}>
            <Link className="navlink" href={l.href} aria-current={here(l.on(path))}>{l.label}</Link>
          </li>,
          !account && i === 0 ? (
            <li key="occasions">
              <details className="navdrop">
                <summary className={inOccasions ? "on" : undefined}>
                  Occasions <ChevronDown aria-hidden="true" />
                </summary>
                <div className="droppop">
                  <ul>
                    {categories.map((c) => (
                      <li key={c.id}>
                        <Link href={`/categories/${c.id}`} aria-current={here(path === `/categories/${c.id}`)}>
                          <CatMark id={c.id} a={c.a} b={c.b} className="sm" />{c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link className="dropall" href="/categories" aria-current={here(path === "/categories")}>All occasions</Link>
                </div>
              </details>
            </li>
          ) : null,
        ])}
      </ul>

      <div className="navacts">
        {!account && <Link className="navlink wideonly" href="/login">Log in</Link>}
        <Link className="btn small" href="/create">
          <Plus aria-hidden="true" />
          <span>Create<span className="hide-sm"> invitation</span></span>
        </Link>
        <button type="button" className="headbtn navmenu narrowonly" aria-label="Menu" aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={openSheet}>
          <Menu aria-hidden="true" />
        </button>
        <ThemeToggle />
        {account && <AccountMenu account={account} />}
      </div>

      <dialog
        ref={sheetRef}
        className="sheet"
        aria-labelledby="navsheet-h"
        onClose={() => setSheetOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSheet();
        }}
      >
        <div className="sheetbody navsheet">
          <div className="sheethead">
            <h2 className="h3" id="navsheet-h">Menu</h2>
            <button type="button" className="sheetx" aria-label="Close" onClick={closeSheet}><X aria-hidden="true" /></button>
          </div>
          <section>
            <h3>{account ? "Your studio" : "Explore"}</h3>
            <ul>
              {links.map((l) => (
                <li key={l.href}><Link href={l.href} aria-current={here(l.on(path))} onClick={closeSheet}>{l.label}</Link></li>
              ))}
              {account && <li><Link href="/studio/profile" aria-current={here(path.startsWith("/studio/profile"))} onClick={closeSheet}>Profile and settings</Link></li>}
            </ul>
          </section>
          <section>
            <h3>Occasions</h3>
            <ul>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/categories/${c.id}`} aria-current={here(path === `/categories/${c.id}`)} onClick={closeSheet}>
                    <CatMark id={c.id} a={c.a} b={c.b} className="sm" />{c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3>{account ? "Help" : "About"}</h3>
            <ul>
              {(account ? PAGES : PAGES.filter((p) => !VISITOR_NAV.some((v) => v.href === p.href))).map((p) => (
                <li key={p.href}><Link href={p.href} aria-current={here(path === p.href)} onClick={closeSheet}><Icon name={p.icon} />{p.label}</Link></li>
              ))}
            </ul>
          </section>
          {!account && <Link className="btn ghost block" href="/login" onClick={closeSheet}>Log in</Link>}
        </div>
      </dialog>
    </nav>
  );
}

/**
 * The avatar button and its menu: who is signed in, the places they can go, Log out. In the studio that is
 * Profile and settings (and the admin for admins); in the admin it is the host's own invitations and the site.
 * It closes on a click outside, on Escape (back to the avatar) and when the page changes.
 */
export function AccountMenu({ account, inAdmin = false }: { account: NonNullable<NavAccount>; inAdmin?: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();

  useEffect(() => {
    ref.current?.removeAttribute("open");
  }, [path]);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      const d = ref.current;
      if (d?.open && !d.contains(e.target as Node)) d.removeAttribute("open");
    };
    const onKey = (e: KeyboardEvent) => {
      const d = ref.current;
      if (e.key !== "Escape" || !d?.open) return;
      d.removeAttribute("open");
      d.querySelector<HTMLElement>("summary")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details className="acct" ref={ref}>
      <summary aria-label={`Account menu for ${account.name || account.email}`}>
        <span className="avatar" aria-hidden="true">{account.initials}</span>
      </summary>
      <div className="acctpop menu">
        <div className="accthead">
          <span className="avatar lg" aria-hidden="true">{account.initials}</span>
          <span>
            <b>{account.name || "Your account"}</b>
            <small>{account.email}</small>
          </span>
        </div>
        {inAdmin ? (
          <>
            <Link href="/studio/invitations"><Mail aria-hidden="true" />My invitations</Link>
            <Link href="/" target="_blank" rel="noopener"><ArrowUpRight aria-hidden="true" />View the site</Link>
          </>
        ) : (
          <>
            <Link href="/studio/profile"><Settings aria-hidden="true" />Profile and settings</Link>
            {account.admin && <Link href="/admin"><Shield aria-hidden="true" />Admin dashboard</Link>}
          </>
        )}
        <hr />
        <form action={signOut}>
          <button type="submit"><LogOut aria-hidden="true" />Log out</button>
        </form>
      </div>
    </details>
  );
}
