import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import StudioShell from "@/components/StudioShell";
import { serverClient } from "@/lib/supabase/server";
import { inviteTitle } from "@/lib/studio";
import { ago, loadStudio, type Reply } from "@/lib/studio-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guests" };

const RESPS = [
  { id: "all", label: "Everyone" },
  { id: "yes", label: "Coming" },
  { id: "maybe", label: "Maybe" },
  { id: "no", label: "Can’t come" },
] as const;
type RespId = (typeof RESPS)[number]["id"];

type Search = { q?: string; inv?: string; r?: string };

/** Everyone who has replied, across all of the host's invitations: filter, search and download. */
export default async function Guests({ searchParams }: { searchParams: Search }) {
  const { invites, replies, error } = await loadStudio(serverClient(), { withReplies: true });
  const q = (searchParams.q ?? "").trim().slice(0, 80);
  const inv = invites.some((i) => i.id === searchParams.inv) ? searchParams.inv! : "";
  const resp: RespId = RESPS.some((r) => r.id === searchParams.r) ? (searchParams.r as RespId) : "all";
  const titleOf = new Map(invites.map((i) => [i.id, inviteTitle(i)]));

  const scoped = inv ? replies.filter((r) => r.invite_id === inv) : replies;
  const count = (id: RespId) => (id === "all" ? scoped.length : scoped.filter((r) => r.resp === id).length);
  const needle = q.toLocaleLowerCase("en-IN");
  const shown = scoped.filter(
    (r) => (resp === "all" || r.resp === resp) && (!needle || r.name.toLocaleLowerCase("en-IN").includes(needle) || r.note.toLocaleLowerCase("en-IN").includes(needle))
  );
  const coming = scoped.filter((r) => r.resp === "yes").reduce((n, r) => n + r.guests, 0);
  const link = (o: Partial<Search>) => {
    const p = new URLSearchParams();
    const m = { q, inv, r: resp === "all" ? "" : resp, ...o };
    Object.entries(m).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/studio/guests?${s}` : "/studio/guests";
  };
  const published = invites.filter((i) => i.status === "published");

  return (
    <StudioShell wide>
      <div className="pagehead">
        <div>
          <h1 className="pagetitle">Guests</h1>
          <p className="note">Everyone who has answered your invitations. Replies arrive here the moment a guest taps a button.</p>
        </div>
        {replies.length > 0 && (
          <a className="btn ghost" href={inv ? `/studio/${inv}/csv` : "/studio/guests/export"} download>
            <Download aria-hidden="true" />Download {inv ? "this list" : "all replies"}
          </a>
        )}
      </div>

      {error && <p className="panel err" role="alert">Replies could not be loaded right now. Refresh the page to try again.</p>}

      {!error && invites.length === 0 && (
        <EmptyState art="guests" title="No guests yet"
          body="Create an invitation and share its link. Everyone who replies will be listed here, with how many people they are bringing."
          actions={[{ href: "/create", label: "Create an invitation" }]} />
      )}

      {!error && invites.length > 0 && replies.length === 0 && (
        <EmptyState art="guests" title="No replies yet"
          body={published.length ? "Share your invitation link on WhatsApp or anywhere else. Guests answer with a tap, and their replies appear here." : "Publish an invitation to get a link for your guests. Their replies appear here."}
          actions={[published.length ? { href: `/studio/${published[0].id}`, label: "Share your invitation" } : { href: "/studio/invitations?show=draft", label: "Publish a draft" }]} />
      )}

      {replies.length > 0 && (
        <>
          <dl className="statrow wide">
            <div><dt>Replies</dt><dd className="tnum">{scoped.length}</dd></div>
            <div><dt>People coming</dt><dd className="tnum">{coming}</dd></div>
            <div><dt>Maybe</dt><dd className="tnum">{count("maybe")}</dd></div>
            <div><dt>Can’t come</dt><dd className="tnum">{count("no")}</dd></div>
          </dl>

          <form className="findbar" action="/studio/guests" method="get" role="search">
            <label className="search">
              <span className="sr-only">Search by name or note</span>
              <input type="search" name="q" defaultValue={q} placeholder="Search by name or note" maxLength={80} />
            </label>
            {invites.length > 1 && (
              <label className="field inline">
                <span className="sr-only">Invitation</span>
                <select name="inv" defaultValue={inv}>
                  <option value="">All invitations</option>
                  {invites.map((i) => <option key={i.id} value={i.id}>{inviteTitle(i)}</option>)}
                </select>
              </label>
            )}
            {resp !== "all" && <input type="hidden" name="r" value={resp} />}
            <button className="btn secondary" type="submit">Show</button>
          </form>

          <nav className="chips" aria-label="Filter by reply">
            {RESPS.map((r) => (
              <Link key={r.id} className="chip" href={link({ r: r.id === "all" ? "" : r.id })} aria-current={resp === r.id ? "true" : undefined}>
                {r.label} <span className="chipcount tnum">{count(r.id)}</span>
              </Link>
            ))}
          </nav>

          {shown.length === 0 ? (
            <EmptyState art="search" compact title="No one matches"
              body={q ? `Nobody called “${q}” in this list. Check the spelling, or clear the search.` : "No replies of this kind yet."}
              actions={[{ href: link({ q: "", r: "" }), label: "Clear filters", ghost: true }]} />
          ) : (
            <div className="panel flush">
              <table className="rtable">
                <thead>
                  <tr><th scope="col">Name</th><th scope="col">Reply</th><th scope="col" className="num">People</th><th scope="col">Invitation</th><th scope="col">Note</th><th scope="col">When</th></tr>
                </thead>
                <tbody>
                  {shown.slice(0, 500).map((r: Reply) => (
                    <tr key={r.id}>
                      <td data-label="Name"><span className="whocell"><span className="avatar sm" aria-hidden="true">{r.name.slice(0, 1).toUpperCase()}</span><b>{r.name}</b></span></td>
                      <td data-label="Reply"><span className={`tag ${r.resp}`}>{r.resp === "yes" ? "Coming" : r.resp === "maybe" ? "Maybe" : "Can’t come"}</span></td>
                      <td data-label="People" className="num tnum">{r.resp === "no" ? "–" : r.guests}</td>
                      <td data-label="Invitation"><Link href={`/studio/${r.invite_id}`}>{titleOf.get(r.invite_id)}</Link></td>
                      <td data-label="Note" className="notecell">{r.note || <span className="meta">No note</span>}</td>
                      <td data-label="When"><time className="meta" dateTime={r.updated_at}>{ago(r.updated_at)}</time></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length > 500 && <p className="note tablefoot">Showing the latest 500 of {shown.length}. Download the list to see everyone.</p>}
            </div>
          )}
        </>
      )}
    </StudioShell>
  );
}
