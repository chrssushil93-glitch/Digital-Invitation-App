"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Ellipsis, House, LayoutTemplate, LogIn, Mail, PartyPopper, Plus, UsersRound, X, type LucideIcon } from "lucide-react";
import Icon from "@/components/Icon";
import InstallApp from "@/components/InstallApp";
import { HOST_NAV, PAGES, here } from "@/lib/nav";

type Tab = { href: string; label: string; icon: LucideIcon; on: (path: string) => boolean; create?: boolean };

const CREATE: Tab = { href: "/create", label: "Create", icon: Plus, on: (p) => p.startsWith("/create"), create: true };

/** A signed-in host's tabs: the same sections as the header, with Create in the middle. */
const HOST_TABS: Tab[] = [
  { ...HOST_NAV[0], icon: House },
  { ...HOST_NAV[1], icon: LayoutTemplate },
  CREATE,
  { ...HOST_NAV[2], label: HOST_NAV[2].short ?? HOST_NAV[2].label, icon: Mail },
  { ...HOST_NAV[3], icon: UsersRound },
];

const VISITOR_TABS: Tab[] = [
  { href: "/", label: "Home", icon: House, on: (p) => p === "/" },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, on: (p) => p.startsWith("/templates") },
  CREATE,
  { href: "/categories", label: "Occasions", icon: PartyPopper, on: (p) => p.startsWith("/categories") },
];

/**
 * Phones only (CSS hides it from 640px up): the app-style bar at the bottom of the screen.
 * Hosts get their four sections and Create; their account is the avatar in the header.
 * Visitors get Home, Templates, Create, Occasions and a "More" sheet with the other pages,
 * installing the app and Log in. Pages with their own bottom bar (the editor) leave it out.
 */
/** The editor (public or a host's own invitation) has its save bar at the bottom instead. */
const OWN_BAR = /^\/(create|studio\/new|studio\/[0-9a-f-]{36})(\/|$)/i;

export default function TabBar({ signedIn }: { signedIn: boolean }) {
  const path = usePathname() ?? "/";
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => sheet.current?.close();

  useEffect(() => {
    sheet.current?.close();
  }, [path]);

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

  const tabs = signedIn ? HOST_TABS : VISITOR_TABS;
  if (OWN_BAR.test(path)) return null;

  return (
    <>
      <div className="tabspace" aria-hidden="true" />
      <nav className="tabbar" aria-label="App">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={t.create ? "tab tabcreate" : "tab"} aria-current={here(t.on(path))}>
            <span className="tabico"><t.icon aria-hidden="true" /></span>
            <span className="tablabel">{t.label}</span>
          </Link>
        ))}
        {!signedIn && (
          <button type="button" className="tab" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
            <span className="tabico"><Ellipsis aria-hidden="true" /></span>
            <span className="tablabel">More</span>
          </button>
        )}
      </nav>

      {!signedIn && (
        <dialog
          ref={sheet}
          className="sheet"
          aria-labelledby="sheet-h"
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="sheetbody">
            <div className="sheethead">
              <h2 className="h3" id="sheet-h">More</h2>
              <button type="button" className="sheetx" aria-label="Close" onClick={close}><X aria-hidden="true" /></button>
            </div>
            <ul className="sheetlinks">
              {PAGES.map((p) => (
                <li key={p.href}>
                  <Link className="sheetrow" href={p.href} aria-current={here(path === p.href)} onClick={close}>
                    <Icon name={p.icon} />
                    <span>{p.label}</span>
                    <ChevronRight className="chev" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <InstallApp variant="row" />
            <div className="sheetacct">
              <p className="note">Already have an account?</p>
              <Link className="btn block" href="/login" onClick={close}><LogIn aria-hidden="true" />Log in</Link>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
