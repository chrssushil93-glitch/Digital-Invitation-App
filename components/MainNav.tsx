"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { signOut } from "@/app/studio/actions";
import ThemeToggle from "@/components/ThemeToggle";

type NavCategory = { id: string; name: string; color: string };
type NavAccount = { email: string; admin: boolean } | null;

const PAGES = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/reviews", label: "Reviews" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
];

/**
 * The site's main menu. Wide screens: a Categories drop-down and page links inline.
 * Phones and tablets: one Menu button that opens everything, including the account links.
 * Open menus close on navigation, on Escape and on a click outside them.
 */
export default function MainNav({ categories, account }: { categories: NavCategory[]; account: NavAccount }) {
  const path = usePathname() ?? "/";
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    navRef.current?.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));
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

  const here = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);
  const inCategories = path.startsWith("/categories");

  return (
    <nav className="mainnav" aria-label="Main" ref={navRef}>
      <ul className="navlinks">
        <li>
          <details className="navdrop">
            <summary className={inCategories ? "on" : undefined}>Categories</summary>
            <div className="droppop">
              <ul>
                {categories.map((c) => (
                  <li key={c.id}>
                    <Link href={`/categories/${c.id}`} aria-current={here(`/categories/${c.id}`)}>
                      <span className="dot" style={{ background: c.color }} aria-hidden="true" />{c.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link className="dropall" href="/categories" aria-current={path === "/categories" ? "page" : undefined}>All categories</Link>
            </div>
          </details>
        </li>
        {PAGES.map((p) => (
          <li key={p.href}><Link className="navlink" href={p.href} aria-current={here(p.href)}>{p.label}</Link></li>
        ))}
      </ul>

      <div className="navacts">
        {account ? (
          <>
            {account.admin && <Link className="navlink wideonly" href="/admin">Admin</Link>}
            <Link className="btn ghost small" href="/studio">My invitations</Link>
            <details className="acct wideonly">
              <summary aria-label={`Account: ${account.email}`}>{(account.email || "?").slice(0, 1).toUpperCase()}</summary>
              <div className="acctpop">
                <p className="note">Signed in as</p>
                <p className="acctmail">{account.email}</p>
                {account.admin && <Link className="btn ghost small block" href="/admin">Admin dashboard</Link>}
                <form action={signOut}><button className="btn ghost small block" type="submit">Log out</button></form>
              </div>
            </details>
          </>
        ) : (
          <>
            <Link className="navlink wideonly" href="/login">Log in</Link>
            <Link className="btn small" href="/create"><span>Create<span className="hide-sm"> invitation</span></span></Link>
          </>
        )}

        <details className="navmenu narrowonly">
          <summary aria-label="Menu">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
            </svg>
          </summary>
          <div className="menupop">
            <p className="menuhead">Categories</p>
            <ul className="menucats">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link href={`/categories/${c.id}`} aria-current={here(`/categories/${c.id}`)}>
                    <span className="dot" style={{ background: c.color }} aria-hidden="true" />{c.name}
                  </Link>
                </li>
              ))}
              <li><Link href="/categories" aria-current={path === "/categories" ? "page" : undefined}>All categories</Link></li>
            </ul>
            <ul className="menulinks">
              {PAGES.map((p) => (
                <li key={p.href}><Link href={p.href} aria-current={here(p.href)}>{p.label}</Link></li>
              ))}
            </ul>
            <div className="menuacct">
              {account ? (
                <>
                  <p className="note">Signed in as <b>{account.email}</b></p>
                  {account.admin && <Link className="btn ghost small block" href="/admin">Admin dashboard</Link>}
                  <form action={signOut}><button className="btn ghost small block" type="submit">Log out</button></form>
                </>
              ) : (
                <Link className="btn ghost small block" href="/login">Log in</Link>
              )}
            </div>
          </div>
        </details>
        <ThemeToggle />
      </div>
    </nav>
  );
}
