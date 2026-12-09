import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import DesignArt from "@/components/DesignArt";
import SiteHeader from "@/components/SiteHeader";
import LoginForm from "@/components/LoginForm";
import { authOptions, safeNext } from "@/lib/auth";
import { draftReturn } from "@/lib/steps";
import { designBy } from "@/lib/designs";
import { getSettings } from "@/lib/settings";
import { serverClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log in" };

export default async function Login({ searchParams }: { searchParams: { next?: string; error?: string; signedout?: string } }) {
  const saving = searchParams.next === "save";
  // Saving a new invitation: back to it after signing in, at the step it was saved from.
  const next = saving ? draftReturn(cookies().get("nm_next")?.value) ?? "/studio/new" : safeNext(searchParams.next);
  // Already signed in: go straight on.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const { data: { user } } = await serverClient().auth.getUser().catch(() => ({ data: { user: null } }));
    if (user) redirect(next);
  }
  const [opts, s] = await Promise.all([authOptions(), getSettings()]);
  const fan = ["Peacock Night", "Lotus Court", "Marigold Morning"].map(designBy);
  return (
    <div className="wrap">
      <SiteHeader minimal />
      <main id="main" className="authpage">
        <LoginForm
          google={opts.google}
          saving={saving}
          next={next}
          siteName={s.siteName}
          error={searchParams.error ?? ""}
          notice={searchParams.signedout === "all" ? "You are logged out on every device. Sign in again to continue." : ""}
        />
        <aside className="authside" aria-hidden="true">
          <div className="authfan">
            {fan.map((d, n) => (
              <DesignArt key={d.n} d={d} className={`paper fan f${n}`} lazy={false} />
            ))}
          </div>
          <div className="authpitch">
            <p className="authline">One link for every guest, and replies you can count.</p>
            <ul>
              <li>Designs for weddings, birthdays, poojas and every celebration between</li>
              <li>Write it in English, हिन्दी or मराठी</li>
              <li>Free to design and preview</li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}
