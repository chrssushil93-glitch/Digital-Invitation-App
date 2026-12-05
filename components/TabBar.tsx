"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/studio/actions";
import Icon from "@/components/Icon";
import InstallApp from "@/components/InstallApp";
import type { IconName } from "@/lib/icons";
import { PAGES } from "@/lib/nav";

type Account = { email: string; admin: boolean } | null;

const TABS: { href: string; label: string; icon: IconName; on: (path: string) => boolean }[] = [
  { href: "/", label: "Home", icon: "home", on: (p) => p === "/" },
  { href: "/categories", label: "Categories", icon: "grid", on: (p) => p.startsWith("/categories") },
  { href: "/create", label: "Create", icon: "plus", on: (p) => p.startsWith("/create") },
  { href: "/studio", label: "My invites", icon: "envelope", on: (p) => p.startsWith("/studio") },
];

/**
 * Phones only (CSS hides it from 640px up): the app-style bar at the bottom of the screen, and the
 * "More" sheet with the other pages, installing the app and the account. Pages with their own
 * bottom bar (the editor) do not show it.
 */
export default function TabBar({ account }: { account: Account }) {
  const path = usePathname() ?? "/";
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => sheet.current?.close();

  // A new page closes the sheet.
  useEffect(() => {
    sheet.current?.close();
  }, [path]);

  // The page behind the sheet stays still while it is open.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  const show = () => {
    const d = sheet.current;
    if (!d || d.open) return;
    d.showModal();
    setOpen(true);
  };

  const here = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);

  return (
    <>
      <div className="tabspace" aria-hidden="true" />
      <nav className="tabbar" aria-label="App">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={t.href === "/create" ? "tab tabcreate" : "tab"} aria-current={t.on(path) ? "page" : undefined}>
            <span className="tabico"><Icon name={t.icon} /></span>
            <span className="tablabel">{t.label}</span>
          </Link>
        ))}
        <button type="button" className="tab" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
          <span className="tabico"><Icon name="more" /></span>
          <span className="tablabel">More</span>
        </button>
      </nav>

      <dialog
        ref={sheet}
        className="sheet"
        aria-labelledby="sheet-h"
        onClose={() => setOpen(false)}
        // A tap on the dimmed page around the sheet closes it.
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="sheetbody">
          <div className="sheethead">
            <h2 className="h3" id="sheet-h">More</h2>
            <button type="button" className="sheetx" aria-label="Close" onClick={close}><Icon name="close" /></button>
          </div>
          <ul className="sheetlinks">
            {PAGES.map((p) => (
              <li key={p.href}>
                <Link className="sheetrow" href={p.href} aria-current={here(p.href)} onClick={close}>
                  <Icon name={p.icon} />
                  <span>{p.label}</span>
                  <Icon name="chevron" className="chev" />
                </Link>
              </li>
            ))}
          </ul>
          <InstallApp variant="row" />
          <div className="sheetacct">
            {account ? (
              <>
                <p className="note">Signed in as <b>{account.email}</b></p>
                {account.admin && (
                  <Link className="sheetrow" href="/admin" onClick={close}>
                    <Icon name="shield" />
                    <span>Admin dashboard</span>
                    <Icon name="chevron" className="chev" />
                  </Link>
                )}
                <form action={signOut}>
                  <button className="sheetrow" type="submit"><Icon name="logout" /><span>Log out</span></button>
                </form>
              </>
            ) : (
              <Link className="btn block" href="/login" onClick={close}><Icon name="user" />Log in</Link>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
