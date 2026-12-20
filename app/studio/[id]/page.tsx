import { designBy, sampleDates, sampleFor } from "@/lib/designs";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Pencil, Share2 } from "lucide-react";
import StudioShell from "@/components/StudioShell";
import InviteEditor from "@/components/InviteEditor";
import Steps from "@/components/Steps";
import { isStep, type StepId } from "@/lib/steps";
import SetupNotice from "@/components/SetupNotice";
import SupportLine from "@/components/SupportLine";
import ShareCard from "@/components/ShareCard";
import AutoRefresh from "@/components/AutoRefresh";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { serverClient } from "@/lib/supabase/server";
import { currentAccount } from "@/lib/auth";
import { getSettings, isFree, priceOf, visibleDesigns, type SiteSettings } from "@/lib/settings";
import { inviteTitle, isSetupError, siteOrigin, type Invite } from "@/lib/studio";
import { layoutJson } from "@/lib/layout";
import { cleanDetails, cleanEvents, type EventItem } from "@/lib/details";
import { CLUB, cleanExp, generalFrom, isClub } from "@/lib/club";
import { clubFontVars } from "@/app/club-fonts";
import ClubStudio from "@/components/club/studio/ClubStudioLazy";
import { showPhone } from "@/lib/clubreply";
import VersionHistory from "@/components/VersionHistory";
import { deleteInvite, restoreVersion, versionHistory } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitation" };

type Rsvp = {
  id: string; name: string; resp: "yes" | "maybe" | "no"; guests: number; note: string; updated_at: string;
  /** The Midnight Club's replies only (supabase/migrations/2026-12-17-club.sql). */
  phone?: string; email?: string; pass?: string | null;
};
type Search = { saved?: string; error?: string; d?: string; dbcode?: string; pay?: string; published?: string; view?: string; step?: string; restored?: string; s?: string };

function statusLine(s: Search, published: boolean) {
  if (s.error === "name") return <span className="note err" role="alert">Please enter at least one name.</span>;
  if (s.error === "design") return <span className="note err" role="alert">That template is not available for this invitation. Pick another one.</span>;
  if (s.error === "setup") return <span className="note err" role="alert">Not saved: the database is not set up yet (see the steps above).</span>;
  if (s.error === "hold") return <span className="note err" role="alert">Not saved: your account is on hold.</span>;
  if (s.error === "closed") return <span className="note err" role="alert">New invitations are paused right now. Please try again later.</span>;
  if (s.error === "price") return <span className="note err" role="alert">This template needs payment now. Use the Pay button in the last step.</span>;
  if (s.error === "details") return <span className="note err" role="alert">Not saved: check the map link and the phone number in the details.</span>;
  if (s.error === "version") return <span className="note err" role="alert">That copy could not be restored. Pick another one from the history.</span>;
  if (s.error) return <span className="note err" role="alert">Could not save. Please try again.{s.dbcode ? ` (code ${s.dbcode.slice(0, 12)})` : ""}</span>;
  if (s.restored) return <span className="note okmsg" role="status">✓ Restored{published ? ". Guests see it straight away." : "."} What it had before is in the history.</span>;
  if (s.saved) return <span className="note okmsg" role="status">✓ Saved{published ? ". Guests see the update straight away." : " as a draft."}</span>;
  return null;
}

export default async function InvitePage({ params, searchParams }: { params: { id: string }; searchParams: Search }) {
  const isNew = params.id === "new";
  // The Midnight Club starts from its own form (a name, a date and a time), not the card wizard.
  if (isNew && isClub(searchParams.d)) redirect("/create/club");
  let invite: Invite | null = null;
  const [settings, acct] = await Promise.all([getSettings(), currentAccount()]);

  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
    const { data, error } = await serverClient().from("invites").select("*").eq("id", params.id).maybeSingle();
    if (error) {
      console.error("studio/[id]: invite query failed", error.code, error.message);
      return (
        <StudioShell back>
          {isSetupError(error) ? <SetupNotice code={error.code} /> : <p className="panel err" role="alert">This invitation could not be loaded. Please refresh the page.</p>}
        </StudioShell>
      );
    }
    if (!data) notFound();
    invite = data as Invite;
  }
  // The Midnight Club has its own dashboard, whatever the address asks for (?view=edit included).
  if (invite && isClub(invite.design)) return <ClubPage invite={invite} acctOk={Boolean(acct && !acct.blocked)} settings={settings} search={searchParams} />;
  // The invitation's functions, in order. Before the Phase 3 database update there are none to read.
  let events: EventItem[] = [];
  if (invite) {
    const { data: evs, error: evErr } = await serverClient()
      .from("invite_events")
      .select("id,kind,name,date,start_time,end_time,venue,address,map,dress,note")
      .eq("invite_id", invite.id)
      .order("pos")
      .order("created_at");
    if (evErr && !isSetupError(evErr)) console.error("studio/[id]: events query failed", evErr.code, evErr.message);
    type Ev = { start_time: string | null; end_time: string | null; date: string | null } & Record<string, unknown>;
    if (evs) {
      events = cleanEvents(
        (evs as Ev[]).map((e) => ({ ...e, date: e.date ?? "", start: e.start_time?.slice(0, 5) ?? "", end: e.end_time?.slice(0, 5) ?? "" })),
        invite.lang === "hi" || invite.lang === "mr" ? invite.lang : "en",
      );
    }
  }

  const published = invite?.status === "published";
  const offline = invite?.status === "suspended";
  const offered = visibleDesigns(settings, invite?.design);
  const newDesign = offered.some((x) => x.n === searchParams.d) ? searchParams.d! : offered[0]?.n ?? "Royal Portico";
  const values = invite
    ? { ...invite, font: invite.font ?? "", layout: layoutJson(invite.layout), details: cleanDetails(invite.details), events }
    : {
        id: "", ...sampleFor(designBy(newDesign).c), occ: designBy(newDesign).c, lang: "en", date_text: sampleDates().en,
        design: newDesign, font: "", layout: "",
      };
  const closed = isNew && !settings.acceptingNew && !acct?.admin;
  // A live invitation opens on sharing and replies; its editor is the second view. Drafts are all editor.
  const live = published || offline;
  const editing = !invite || !live || searchParams.view === "edit";
  // Where the editor opens: the step a save came back from; a new invitation from a chosen template at its
  // details, otherwise at the start; a draft at its preview (what is left is publishing); a live one at its details.
  const step: StepId = isStep(searchParams.step) ? searchParams.step
    : !invite ? (searchParams.d ? "details" : "occasion")
    : live ? "details" : "publish";

  return (
    <StudioShell back>
      <div className="edhead">
        <div className="edtitle">
          <h1 className="pagetitle">{invite ? inviteTitle(invite) : "New invitation"}</h1>
          {invite && (
            <span className={`badge ${published ? "live" : offline ? "off" : "draft"}`}>
              {published ? "Live" : offline ? "Offline" : "Draft · only you can see it"}
            </span>
          )}
        </div>
        {!offline && !editing && <Steps current={3} />}
        {invite && editing && <VersionHistory inviteId={invite.id} live={live} load={versionHistory} restore={restoreVersion} />}
      </div>
      {invite && live && (
        <nav className="viewtabs" aria-label="This invitation">
          <Link href={`/studio/${invite.id}`} aria-current={editing ? undefined : "page"}><Share2 aria-hidden="true" />Share and replies</Link>
          <Link href={`/studio/${invite.id}?view=edit`} aria-current={editing ? "page" : undefined}><Pencil aria-hidden="true" />Edit invitation</Link>
        </nav>
      )}
      {searchParams.error === "setup" && <SetupNotice code={searchParams.dbcode?.slice(0, 12)} />}

      {closed && (
        <div className="panel notice" role="status">
          <h2 className="h3">New invitations are paused</h2>
          <p>We are not taking new invitations at the moment. Your existing invitations still work.</p>
          <SupportLine />
          <div className="row"><Link className="btn ghost small" href="/studio/invitations">Back to my invitations</Link></div>
        </div>
      )}

      {invite && offline && (
        <div className="panel notice" role="alert">
          <h2 className="h3">This invitation is offline</h2>
          <p>The site team took it offline, so guests cannot open the link right now.{invite.offline_reason ? ` Reason: ${invite.offline_reason}.` : ""}</p>
          <SupportLine prefix="To ask about it:" />
        </div>
      )}

      {!editing && invite && published && (
        <ShareCard url={`${siteOrigin()}/i/${invite.slug}`} title={inviteTitle(invite)} fresh={searchParams.published === "1"} paid={invite.publish_source === "payment"} />
      )}

      {!editing && invite && published && <Responses invite={invite} />}

      {editing && !closed && (
        <InviteEditor
          v={{ ...values, id: invite?.id ?? "" }}
          resetKey={searchParams.restored}
          settings={settings}
          state={invite ? invite.status : "new"}
          paidAmount={invite?.paid_amount ?? null}
          restoreDraft={isNew}
          status={statusLine(searchParams, published)}
          canUpload={Boolean(acct && !acct.blocked)}
          view={live ? "edit" : undefined}
          step={step}
          autoPay={searchParams.pay === "1"}
          origin={siteOrigin()}
        />
      )}

      {invite && (!live || !editing) && (
        <section className="panel danger" aria-labelledby="del-h">
          <h2 className="h3" id="del-h">Delete invitation</h2>
          <p className="note">
            {published ? "The guest link stops working and all replies are deleted. Payments are not refunded." : "This invitation will be removed."}
          </p>
          <form action={deleteInvite}>
            <input type="hidden" name="id" value={invite.id} />
            <ConfirmSubmit className="btn ghost small dangerbtn" question={`Delete “${inviteTitle(invite)}”? This cannot be undone.`}>
              Delete invitation
            </ConfirmSubmit>
          </form>
        </section>
      )}
    </StudioShell>
  );
}

/**
 * A Midnight Club invitation: its dashboard, with the share card, replies and delete panel drawn here. Coming
 * back from publishing (?published=1, or ?error=) opens the Publish section unless the address names another.
 */
function ClubPage({ invite, acctOk, settings, search }: { invite: Invite; acctOk: boolean; settings: SiteSettings; search: Search }) {
  const published = invite.status === "published";
  const offline = invite.status === "suspended";
  const row = invite as Invite & { experience?: unknown };
  const section = search.s ?? (search.published === "1" || search.error ? "publish" : undefined);
  const url = `${siteOrigin()}/i/${invite.slug}`;
  return (
    <StudioShell back>
      <div className={clubFontVars}>
        <ClubStudio
          id={invite.id}
          status={invite.status}
          general={generalFrom(invite)}
          exp={cleanExp(row.experience)}
          section={section}
          canUpload={acctOk}
          pay={{ free: isFree(settings, CLUB), price: priceOf(settings, CLUB), siteName: settings.siteName, canPublish: acctOk }}
          problem={published ? undefined : search.error}
          notice={offline ? (
            <div className="panel notice" role="alert">
              <h2 className="h3">This invitation is offline</h2>
              <p>The site team took it offline, so guests cannot open the link right now.{invite.offline_reason ? ` Reason: ${invite.offline_reason}.` : ""}</p>
              <SupportLine prefix="To ask about it:" />
            </div>
          ) : undefined}
          share={published ? (
            <ShareCard url={url} title={invite.n1} fresh={search.published === "1"} paid={invite.publish_source === "payment"} qr={{ file: `${invite.slug}-qr-code` }} />
          ) : undefined}
          replies={published ? <Responses invite={invite} /> : undefined}
          danger={(
            <section className="panel danger" aria-labelledby="del-h">
              <h2 className="h3" id="del-h">Delete invitation</h2>
              <p className="note">
                {published ? "The guest link stops working, and all replies and wall pins are deleted. Payments are not refunded." : "This invitation will be removed."}
              </p>
              <form action={deleteInvite}>
                <input type="hidden" name="id" value={invite.id} />
                <ConfirmSubmit className="btn ghost small dangerbtn" question={`Delete “${inviteTitle(invite)}”? This cannot be undone.`}>
                  Delete invitation
                </ConfirmSubmit>
              </form>
            </section>
          )}
        />
      </div>
    </StudioShell>
  );
}

async function Responses({ invite }: { invite: Invite }) {
  const sb = serverClient();
  // The Midnight Club's replies carry a mobile number, an email and an entry pass.
  const club = isClub(invite.design);
  const base = "id,name,resp,guests,note,updated_at";
  const replies = (cols: string) =>
    sb.from("rsvps").select(cols).eq("invite_id", invite.id).order("updated_at", { ascending: false }).limit(2000);
  const [first, { data: vs }] = await Promise.all([
    replies(club ? `${base},phone,email,pass` : base),
    sb.from("views").select("visitor,created_at").eq("invite_id", invite.id).order("created_at", { ascending: false }).limit(5000),
  ]);
  // Before the club's database update those columns are missing: still list the replies.
  const rs = first.error && club ? (await replies(base)).data : first.data;
  const rsvps = (rs ?? []) as unknown as Rsvp[];
  const views = (vs ?? []) as { visitor: string; created_at: string }[];

  const uniq = new Set(views.map((v) => v.visitor)).size;
  const days: { k: string; l: string; n: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    days.push({ k: dt.toISOString().slice(0, 10), l: dt.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }), n: 0 });
  }
  views.forEach((v) => { const x = days.find((y) => y.k === v.created_at.slice(0, 10)); if (x) x.n++; });
  const mx = Math.max(1, ...days.map((x) => x.n));

  let yes = 0, maybe = 0, no = 0, head = 0;
  rsvps.forEach((r) => { if (r.resp === "yes") { yes++; head += r.guests; } else if (r.resp === "maybe") maybe++; else no++; });
  const label = { yes: "Coming", maybe: "Maybe", no: "Can't come" } as const;

  return (
    <section className="panel" aria-labelledby="resp-h">
      <div className="sechead">
        <h2 className="h3" id="resp-h">Guests and replies</h2>
        <AutoRefresh seconds={30} />
      </div>
      <div className="stats">
        <div className="stat"><b>{head}</b><span>people coming</span></div>
        <div className="stat"><b>{yes}</b><span>said yes</span></div>
        <div className="stat"><b>{maybe}</b><span>maybe</span></div>
        <div className="stat"><b>{no}</b><span>can't come</span></div>
        <div className="stat"><b>{uniq}</b><span>guests opened</span></div>
        <div className="stat"><b>{views.length}</b><span>total views</span></div>
      </div>
      <p className="grouplabel">Views, last 7 days</p>
      <div className="spark" role="img" aria-label={`Views per day: ${days.map((x) => `${x.l} ${x.n}`).join(", ")}`}>
        {days.map((x) => (
          <span key={x.k} className="sparkcol">
            <i style={{ height: `${Math.max(4, Math.round((x.n / mx) * 100))}%` }} />
            <small>{x.n}</small>
          </span>
        ))}
      </div>
      <div className="days" aria-hidden="true">{days.map((x) => <span key={x.k}>{x.l}</span>)}</div>
      <p className="note" style={{ marginBottom: "1rem" }}>
        {views[0] ? `Last opened ${new Date(views[0].created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST.` : "Not opened by a guest yet."} Your own views are not counted.
      </p>
      {rsvps.length === 0 ? (
        <p className="empty-inline">No replies yet. Share the link above to start collecting them.</p>
      ) : (
        <table className="rtable">
          <thead>
            <tr>
              <th>Guest</th><th>Reply</th><th>People</th>
              {club ? <><th>Mobile</th><th>Email</th><th>Pass</th></> : <th>Note</th>}
            </tr>
          </thead>
          <tbody>
            {rsvps.map((r) => (
              <tr key={r.id}>
                <td data-label="Guest"><b>{r.name}</b></td>
                <td data-label="Reply"><span className={`tag ${r.resp}`}>{label[r.resp]}</span></td>
                <td data-label="People">{r.resp === "no" ? "–" : r.guests}</td>
                {club ? (
                  <>
                    <td data-label="Mobile">
                      {r.phone ? <a href={`tel:+${r.phone.length === 10 ? `91${r.phone}` : r.phone}`}>{showPhone(r.phone)}</a> : <span className="note">–</span>}
                    </td>
                    <td data-label="Email">{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : <span className="note">–</span>}</td>
                    <td data-label="Pass">
                      {r.pass && r.resp === "yes" ? (
                        <a href={`/i/${invite.slug}/pass/${r.pass}`} target="_blank" rel="noopener noreferrer">{r.pass}</a>
                      ) : <span className="note">–</span>}
                    </td>
                  </>
                ) : (
                  <td data-label="Note">{r.note || <span className="note">–</span>}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="row" style={{ marginTop: "1rem" }}>
        <a className="btn ghost small" href={`/studio/${invite.id}/csv`}>Download guest list (CSV)</a>
      </div>
    </section>
  );
}
