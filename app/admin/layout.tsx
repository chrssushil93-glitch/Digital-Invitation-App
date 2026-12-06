import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import AdminNav from "@/components/admin/AdminNav";
import BrandLogo from "@/components/BrandLogo";
import { AccountMenu } from "@/components/MainNav";
import ThemeToggle from "@/components/ThemeToggle";
import { adminCall, requireAdmin } from "@/lib/admin";
import { initials } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const acct = await requireAdmin();
  const s = await getSettings();
  const counts = await adminCall<{ messages: number; reviews: number }>("admin_inbox_counts").catch(() => ({ messages: 0, reviews: 0 }));
  return (
    <div className="wrap wide">
      <header className="sitehead adminhead">
        <Link className="logo" href="/admin" aria-label={`${s.siteName} admin`}>
          <BrandLogo s={s} />
          <span className="adminpill">Admin</span>
        </Link>
        <div className="navacts">
          <Link className="navlink viewsite" href="/" target="_blank" rel="noopener">View site<ArrowUpRight aria-hidden="true" /></Link>
          <ThemeToggle />
          <AccountMenu account={{ email: acct.email, name: acct.name, initials: initials(acct), admin: true }} inAdmin />
        </div>
      </header>
      <div className="adminbody">
        <AdminNav counts={counts} />
        <main id="main" className="admincontent">{children}</main>
      </div>
    </div>
  );
}
