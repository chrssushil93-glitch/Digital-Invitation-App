import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import InviteTile from "@/components/InviteTile";
import SetupNotice from "@/components/SetupNotice";
import StudioShell from "@/components/StudioShell";
import Toast from "@/components/Toast";
import { serverClient } from "@/lib/supabase/server";
import { isSetupError } from "@/lib/studio";
import { loadStudio } from "@/lib/studio-data";
import { formatPrice, getSettings, isFree } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My invitations" };

const FILTERS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "draft", label: "Drafts" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

export default async function MyInvitations({ searchParams }: { searchParams: { deleted?: string; show?: string } }) {
  const [settings, { invites, stats, error }] = await Promise.all([getSettings(), loadStudio(serverClient())]);
  const show: FilterId = FILTERS.some((f) => f.id === searchParams.show) ? (searchParams.show as FilterId) : "all";
  const count = (f: FilterId) =>
    f === "all" ? invites.length : invites.filter((i) => (f === "live" ? i.status === "published" : i.status === "draft")).length;
  const shown = show === "all" ? invites : invites.filter((i) => (show === "live" ? i.status === "published" : i.status === "draft"));

  return (
    <StudioShell wide>
      <div className="pagehead">
        <div>
          <h1 className="pagetitle">My invitations</h1>
          <p className="note">Drafts are private. Publish one to get a link for your guests.</p>
        </div>
        <Link className="btn" href="/create"><Plus aria-hidden="true" />New invitation</Link>
      </div>
      {searchParams.deleted && <Toast>Invitation deleted</Toast>}
      {error && isSetupError(error) && <SetupNotice code={error.code} />}
      {error && !isSetupError(error) && (
        <p className="panel err" role="alert">Your invitations could not be loaded right now. Refresh the page to try again.</p>
      )}

      {!error && invites.length === 0 && (
        <EmptyState
          art="envelope"
          title="No invitations yet"
          body="Pick a design, add your names and date, and preview it for free. You pay only when you are ready to share."
          actions={[{ href: "/create", label: "Create your first invitation" }, { href: "/templates", label: "Browse templates", ghost: true }]}
        />
      )}

      {invites.length > 0 && (
        <>
          <nav className="chips" aria-label="Show">
            {FILTERS.map((f) => (
              <Link key={f.id} className="chip" href={f.id === "all" ? "/studio/invitations" : `/studio/invitations?show=${f.id}`}
                aria-current={show === f.id ? "true" : undefined}>
                {f.label} <span className="chipcount tnum">{count(f.id)}</span>
              </Link>
            ))}
          </nav>
          {shown.length === 0 ? (
            <EmptyState
              art={show === "live" ? "door" : "pen"}
              title={show === "live" ? "Nothing live yet" : "No drafts"}
              body={show === "live" ? "Publish a draft to get a link you can send to your guests." : "Everything you have made is live. Start another one any time."}
              actions={[{ href: show === "live" ? "/studio/invitations?show=draft" : "/create", label: show === "live" ? "See drafts" : "New invitation" }]}
              compact
            />
          ) : (
            <ul className="itiles">
              {shown.map((i) => (
                <li key={i.id}>
                  <InviteTile
                    invite={i}
                    stats={stats.get(i.id)}
                    next={isFree(settings, i.design) ? "Publish for free" : `Publish for ${formatPrice(settings, i.design)}`}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </StudioShell>
  );
}
