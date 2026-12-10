"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, History, Inbox, LayoutDashboard, Mail, ReceiptIndianRupee, Settings, Star, UsersRound, type LucideIcon } from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon; count?: "messages" | "reviews" };

/** The admin's places, in three groups: the business, what is waiting to be read, and the site itself. */
const GROUPS: { label?: string; items: Item[] }[] = [
  {
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/orders", label: "Orders", icon: ReceiptIndianRupee },
      { href: "/admin/customers", label: "Customers", icon: UsersRound },
      { href: "/admin/invitations", label: "Invitations", icon: Mail },
    ],
  },
  {
    label: "Inbox",
    items: [
      { href: "/admin/messages", label: "Messages", icon: Inbox, count: "messages" },
      { href: "/admin/reviews", label: "Reviews", icon: Star, count: "reviews" },
    ],
  },
  {
    label: "Site",
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/gateway", label: "Payment gateway", icon: CreditCard },
      { href: "/admin/activity", label: "Activity", icon: History },
    ],
  },
];

/**
 * A side menu on wide screens, with the groups named; on phones and tablets one scrolling row of the same
 * links under the header. `counts` puts a badge on Messages and Reviews while something is waiting.
 */
export default function AdminNav({ counts = {} }: { counts?: { messages?: number; reviews?: number } }) {
  const path = usePathname() ?? "/admin";
  return (
    <nav className="adminnav" aria-label="Admin">
      {GROUPS.map((g, i) => (
        <div className="adminnavgroup" key={g.label ?? i}>
          {g.label && <p className="adminnavlabel">{g.label}</p>}
          {g.items.map(({ href, label, icon: Icon, count }) => {
            const on = href === "/admin" ? path === "/admin" : path.startsWith(href);
            const n = count ? counts[count] ?? 0 : 0;
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}>
                <Icon aria-hidden="true" />
                <span>{label}</span>
                {n > 0 && <span className="navcount"><span aria-hidden="true">{n}</span><span className="sr-only">, {n} waiting</span></span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
