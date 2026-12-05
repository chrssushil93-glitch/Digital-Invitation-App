import type { IconName } from "@/lib/icons";

/** The site's information pages, in menu order (footer, the phone "More" sheet, the tablet menu). */
export const PAGES: { href: string; label: string; icon: IconName }[] = [
  { href: "/how-it-works", label: "How it works", icon: "steps" },
  { href: "/reviews", label: "Reviews", icon: "star" },
  { href: "/about", label: "About us", icon: "info" },
  { href: "/contact", label: "Contact", icon: "chat" },
];

/** An invitation's own page: /studio/<uuid> or /studio/new. */
const INVITE_PAGE = /^\/studio\/(new|[0-9a-f-]{36})(\/|$)/i;

export type NavItem = {
  href: string;
  label: string;
  /** The tab bar's shorter label, where the full one would not fit. */
  short?: string;
  /** Is this item the section the page belongs to? */
  on: (path: string) => boolean;
};

/** A signed-in host's main sections: header links on wide screens, the tab bar on phones. */
export const HOST_NAV: NavItem[] = [
  { href: "/studio", label: "Home", on: (p) => p === "/studio" },
  { href: "/templates", label: "Templates", on: (p) => p.startsWith("/templates") || p.startsWith("/categories") },
  { href: "/studio/invitations", label: "My invitations", short: "Invites", on: (p) => p.startsWith("/studio/invitations") || INVITE_PAGE.test(p) },
  { href: "/studio/guests", label: "Guests", on: (p) => p.startsWith("/studio/guests") },
];

/** Visitors' header links (the Occasions menu sits between the first and the rest). */
export const VISITOR_NAV: NavItem[] = [
  { href: "/templates", label: "Templates", on: (p) => p.startsWith("/templates") },
  { href: "/how-it-works", label: "How it works", on: (p) => p.startsWith("/how-it-works") },
  { href: "/reviews", label: "Reviews", on: (p) => p.startsWith("/reviews") },
];

export const here = (on: boolean) => (on ? ("page" as const) : undefined);
