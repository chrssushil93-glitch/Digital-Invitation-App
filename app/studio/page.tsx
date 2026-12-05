import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LayoutTemplate, Plus } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import InviteTile, { StatusBadge } from "@/components/InviteTile";
import SetupNotice from "@/components/SetupNotice";
import StudioShell from "@/components/StudioShell";
import { currentAccount, displayName } from "@/lib/auth";
import { artSvg, catLabel, categoryOf, designBy, type Design } from "@/lib/designs";
import { formatPrice, getSettings, isFree, priceOf, visibleDesigns } from "@/lib/settings";
import { serverClient } from "@/lib/supabase/server";
import { inviteTitle, isSetupError } from "@/lib/studio";
import { ago, loadStudio, opensByDay, totals } from "@/lib/studio-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Home" };

/** The host's home: what to pick up again, how invitations are doing, the latest replies and a few designs to start from. */
export default async function StudioHome() {
  const [acct, settings, data] = await Promise.all([currentAccount(), getSettings(), loadStudio(serverClient(), { withReplies: true })]);
  const { invites, stats, replies, views, error } = data;
  const name = acct ? displayName(acct) : "";
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  const hour = ist.getUTCHours();
  const greeting = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  const live = invites.filter((i) => i.status === "published");
  const drafts = invites.filter((i) => i.status === "draft");
  const sum = totals(stats);
  const rate = sum.opened ? Math.round((sum.replies / sum.opened) * 100) : 0;
  const days = opensByDay(views, 14);
  const peak = Math.max(1, ...days.map((d) => d.count));
  const draft = drafts[0];
  const titleOf = new Map(invites.map((i) => [i.id, inviteTitle(i)]));

  // Designs to start from: the host's usual kind of occasion first, the ones they have not used yet.
  const used = new Set(invites.map((i) => i.design));
  const usual = invites[0] ? categoryOf(invites[0].occ) : "wedding";
  const offered = visibleDesigns(settings).filter((d) => !used.has(d.n));
  const picks: Design[] = [
    ...offered.filter((d) => categoryOf(d.c) === usual),
    ...offered.filter((d) => categoryOf(d.c) !== usual),
  ].slice(0, 4);
  const cheapest = Math.min(...visibleDesigns(settings).map((d) => priceOf(settings, d.n)));

  const summary = invites.length
    ? [
        live.length ? `${live.length} live` : "",
        drafts.length ? `${drafts.length} ${drafts.length === 1 ? "draft" : "drafts"}` : "",
        live.length ? `${sum.coming} ${sum.coming === 1 ? "guest" : "guests"} coming` : "",
      ].filter(Boolean).join(", ")
    : "Your invitations, replies and guests will gather here.";

  return (
    <StudioShell wide>
      <header className="hello">
        <div>
          <p className="eyebrow">{today}</p>
          <h1 className="pagetitle">{greeting}{name ? `, ${name}` : ""}</h1>
          <p className="lead">{summary}</p>
        </div>
        <div className="row">
          <Link className="btn" href="/create"><Plus aria-hidden="true" />Create invitation</Link>
          <Link className="btn ghost" href="/templates"><LayoutTemplate aria-hidden="true" />Templates</Link>
        </div>
      </header>

      {error && isSetupError(error) && <SetupNotice code={error.code} />}
      {error && !isSetupError(error) && (
        <p className="panel err" role="alert">Your invitations could not be loaded right now. Refresh the page to try again.</p>
      )}

      {!error && invites.length === 0 && (
        <section className="panel firstrun" aria-labelledby="first-h">
          <div className="firstcopy">
            <h2 id="first-h">Make your first invitation</h2>
            <p className="note">It takes about five minutes, and you can preview everything before you pay anything.</p>
            <ol className="firststeps">
              <li><b>Choose a design</b><span>For a wedding, a birthday, a pooja or a night with friends.</span></li>
              <li><b>Add your details</b><span>Names, date, venue and a few words, in English, हिन्दी or मराठी.</span></li>
              <li><b>Share one link</b><span>On WhatsApp or anywhere. Guests reply with a tap, no app needed.</span></li>
            </ol>
            <div className="row">
              <Link className="btn" href="/create">Start now</Link>
              <Link className="btn ghost" href="/templates">Look at templates first</Link>
            </div>
          </div>
          <div className="firstart" aria-hidden="true">
            {picks.slice(0, 3).map((d, n) => (
              <span key={d.n} className={`art paper fan f${n}`} dangerouslySetInnerHTML={{ __html: artSvg(d) }} />
            ))}
          </div>
        </section>
      )}

      {invites.length > 0 && (
        <div className="dashgrid">
          {draft ? (
            <section className="panel resume" aria-labelledby="resume-h">
              <span className="resumeart"><span className="art paper" dangerouslySetInnerHTML={{ __html: artSvg(designBy(draft.design)) }} /></span>
              <div className="resumebody">
                <h2 className="cardtitle" id="resume-h">Continue editing</h2>
                <p className="resumetitle">{inviteTitle(draft)}</p>
                <p className="note">
                  {catLabel(draft.occ) || "Invitation"} · started {ago(draft.created_at)}
                </p>
                <p className="note">
                  {isFree(settings, draft.design) ? "Free to publish." : `Publish for ${formatPrice(settings, draft.design)} when you are happy with it.`}
                </p>
                <div className="row">
                  <Link className="btn" href={`/studio/${draft.id}`}>Continue</Link>
                  {drafts.length > 1 && <Link className="btn quiet" href="/studio/invitations?show=draft">{drafts.length - 1} more {drafts.length - 1 === 1 ? "draft" : "drafts"}</Link>}
                </div>
              </div>
            </section>
          ) : (
            <section className="panel resume" aria-labelledby="resume-h">
              <div className="resumebody">
                <h2 className="cardtitle" id="resume-h">Nothing half-finished</h2>
                <p className="note">Every invitation you started is live. Planning another function, or a different event?</p>
                <div className="row"><Link className="btn" href="/create"><Plus aria-hidden="true" />New invitation</Link></div>
              </div>
            </section>
          )}

          <section className="panel perf" aria-labelledby="perf-h">
            <div className="panelhead">
              <h2 className="cardtitle" id="perf-h">How your invitations are doing</h2>
              <Link className="more" href="/studio/guests">Guests <ArrowRight aria-hidden="true" /></Link>
            </div>
            {live.length === 0 ? (
              <p className="note">Numbers appear here once an invitation is live and guests start opening it.</p>
            ) : (
              <>
                <dl className="statrow">
                  <div><dt>Opened</dt><dd className="tnum">{sum.opened}</dd></div>
                  <div><dt>Replies</dt><dd className="tnum">{sum.replies}</dd></div>
                  <div><dt>Coming</dt><dd className="tnum">{sum.coming}</dd></div>
                  <div><dt>Reply rate</dt><dd className="tnum">{rate}<small>%</small></dd></div>
                </dl>
                <figure className="bars" aria-label={`Opens in the last 14 days: ${days.reduce((a, d) => a + d.count, 0)}`}>
                  <div className="barsplot">
                    {days.map((d) => (
                      <span key={d.day} style={{ ["--h" as string]: `${(d.count / peak) * 100}%` }} title={`${d.count} on ${d.day}`}>
                        <i />
                      </span>
                    ))}
                  </div>
                  <figcaption className="meta">Opens, last 14 days</figcaption>
                </figure>
              </>
            )}
          </section>
        </div>
      )}

      {invites.length > 0 && (
        <section className="dashsec" aria-labelledby="mine-h">
          <div className="sectionhead">
            <h2 id="mine-h">Your invitations</h2>
            <Link className="more" href="/studio/invitations">See all {invites.length} <ArrowRight aria-hidden="true" /></Link>
          </div>
          <ul className="itiles">
            {invites.slice(0, 4).map((i) => (
              <li key={i.id}><InviteTile invite={i} stats={stats.get(i.id)} /></li>
            ))}
          </ul>
        </section>
      )}

      {live.length > 0 && (
        <section className="dashsec" aria-labelledby="replies-h">
          <div className="sectionhead">
            <h2 id="replies-h">Latest replies</h2>
            {replies.length > 0 && <Link className="more" href="/studio/guests">All replies <ArrowRight aria-hidden="true" /></Link>}
          </div>
          {replies.length === 0 ? (
            <EmptyState art="guests" compact title="No replies yet" body="Share your invitation link on WhatsApp. Replies show up here the moment a guest answers." />
          ) : (
            <ul className="panel flush replylist">
              {replies.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <span className="avatar sm" aria-hidden="true">{r.name.slice(0, 1).toUpperCase()}</span>
                  <span className="replywho">
                    <b>{r.name}</b>
                    <small>{titleOf.get(r.invite_id)}{r.note ? ` · “${r.note.slice(0, 60)}${r.note.length > 60 ? "…" : ""}”` : ""}</small>
                  </span>
                  <span className={`tag ${r.resp}`}>{r.resp === "yes" ? `Coming${r.guests > 1 ? ` · ${r.guests}` : ""}` : r.resp === "maybe" ? "Maybe" : "Can’t come"}</span>
                  <time className="meta" dateTime={r.updated_at}>{ago(r.updated_at)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {live.length > 0 && (
        <section className="dashsec" aria-labelledby="livenow-h">
          <div className="sectionhead"><h2 id="livenow-h">Live now</h2></div>
          <ul className="panel flush livelist">
            {live.slice(0, 5).map((i) => {
              const s = stats.get(i.id)!;
              return (
                <li key={i.id}>
                  <Link href={`/studio/${i.id}`}>
                    <span className="art livethumb" dangerouslySetInnerHTML={{ __html: artSvg(designBy(i.design)) }} />
                    <span className="livewho">
                      <b>{inviteTitle(i)}</b>
                      <small>{[catLabel(i.occ), i.date_text, i.venue].filter(Boolean).join(" · ")}</small>
                    </span>
                    <StatusBadge status={i.status} />
                    <span className="livenums meta"><b className="tnum">{s.coming}</b> coming</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {picks.length > 0 && (
        <section className="dashsec" aria-labelledby="picks-h">
          <div className="sectionhead">
            <div>
              <h2 id="picks-h">Start from a design</h2>
              <p className="note">{invites.length ? "Picked for the kind of events you plan." : "A few favourites to begin with."}</p>
            </div>
            <Link className="more" href="/templates">All templates <ArrowRight aria-hidden="true" /></Link>
          </div>
          <ul className="picks">
            {picks.map((d) => (
              <li key={d.n}>
                <Link className="pick" href={`/create?d=${encodeURIComponent(d.n)}`}>
                  <span className="art paper" dangerouslySetInnerHTML={{ __html: artSvg(d) }} />
                  <span className="pickname">{d.n}</span>
                  <span className="meta">{catLabel(d.c)} · {formatPrice(settings, d.n)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel pricenote" aria-labelledby="price-h">
        <div>
          <h2 className="cardtitle" id="price-h">{settings.paymentsMode === "free" ? "Publishing is free right now" : "You pay only when you publish"}</h2>
          <p className="note">
            {settings.paymentsMode === "free"
              ? "Design, preview and publish without paying. Every guest link, reply and update is included."
              : Number.isFinite(cheapest) && cheapest > 0
                ? `Design and preview for free. Publishing costs from ₹${cheapest.toLocaleString("en-IN")}, once per invitation, and includes every guest link, reply and later edit.`
                : "Design and preview for free. The price to publish is shown on each design, once per invitation."}
          </p>
        </div>
        <Link className="btn ghost" href="/how-it-works">How it works</Link>
      </section>
    </StudioShell>
  );
}
