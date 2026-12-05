import type { IconName } from "@/lib/icons";

/** The site's information pages, in menu order (header menu, the phone "More" sheet). */
export const PAGES: { href: string; label: string; icon: IconName }[] = [
  { href: "/how-it-works", label: "How it works", icon: "steps" },
  { href: "/reviews", label: "Reviews", icon: "star" },
  { href: "/about", label: "About us", icon: "info" },
  { href: "/contact", label: "Contact", icon: "chat" },
];
