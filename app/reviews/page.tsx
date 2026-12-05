import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import Stars from "@/components/Stars";
import { serverClient } from "@/lib/supabase/server";
import { currentAccount, hasSessionCookie } from "@/lib/auth";
import { categories, categoryBy } from "@/lib/designs";
import { getSettings } from "@/lib/settings";
import { submitReview } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reviews", description: "What hosts say after inviting their guests with an animated invitation." };

type Review = { id: string; name: string; occasion: string; rating: number; body: string; verified: boolean; approved_at: string | null };
type Mine = { name: string; occasion: string; rating: number; body: string; status: "pending" | "approved" | "hidden" };

const ERR: Record<string, string> = {
  invalid: "Please choose a star rating, add the name to show, and write at least a sentence.",
  blocked: "Your account is on hold, so reviews cannot be posted from it. Please contact us.",
  setup: "Reviews cannot be posted yet. Please try again later.",
  failed: "Your review could not be saved. Please try again in a moment.",
};

const STATUS: Record<Mine["status"], string> = {
  pending: "Waiting for approval. It will appear here once it is checked.",
  approved: "Published on this page.",
  hidden: "Not shown on this page. You can edit it and send it again.",
};

const month = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "long", year: "numeric" }) : "";

export default async function Reviews({ searchParams }: { searchParams: { sent?: string; err?: string } }) {
  const s = await getSettings();
  const acct = hasSessionCookie() ? await currentAccount() : null;
  const sb = serverClient();
  const [list, mine] = await Promise.all([
    sb.rpc("get_reviews", { p_limit: 60, p_offset: 0 }),
    acct ? sb.rpc("my_review") : Promise.resolve({ data: null, error: null }),
  ]);
  if (list.error) console.error("reviews: get_reviews failed", list.error.code, list.error.message);
  const data = (list.data ?? { count: 0, average: null, rows: [] }) as { count: number; average: number | null; rows: Review[] };
  const my = (mine.data ?? null) as Mine | null;
  const err = searchParams.err ? ERR[searchParams.err] ?? ERR.failed : "";

  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="pagehero">
          <h1>What hosts say</h1>
          {data.count > 0 ? (
            <div className="rsum">
              <span className="rscore">{Number(data.average ?? 0).toFixed(1)}</span>
              <span>
                <Stars value={Number(data.average ?? 0)} big label={`Average ${data.average} out of 5`} />
                <span className="note" style={{ display: "block" }}>from {data.count} review{data.count === 1 ? "" : "s"} by hosts</span>
              </span>
            </div>
          ) : (
            <p className="lead">Reviews from hosts appear here after they invite their guests with {s.siteName}.</p>
          )}
        </section>

        {data.rows.length > 0 ? (
          <div className="rlist">
            {data.rows.map((r) => (
              <article key={r.id} className="rcard">
                <Stars value={r.rating} label={`${r.rating} out of 5 stars`} />
                <blockquote>{r.body}</blockquote>
                <footer>
                  <b>{r.name}</b>
                  {categoryBy(r.occasion) && <span>{categoryBy(r.occasion)!.name}</span>}
                  {r.approved_at && <span>{month(r.approved_at)}</span>}
                  {r.verified && <span className="badge live">Published an invitation</span>}
                </footer>
              </article>
            ))}
          </div>
        ) : (
          <p className="panel empty-inline">No reviews yet. Hosted a celebration with {s.siteName}? Be the first to share how it went.</p>
        )}

        <section className="block" id="write" aria-labelledby="write-h" style={{ marginTop: "2.5rem" }}>
          <div className="split">
            <div className="panel">
              <h2 className="h3" id="write-h" style={{ marginBottom: "1rem" }}>{my ? "Your review" : "Write a review"}</h2>
              {searchParams.sent === "1" && (
                <p className="sentok" role="status" style={{ marginBottom: "1rem" }}>Thank you. Your review will appear here once it is approved.</p>
              )}
              {!acct ? (
                <div className="formstack">
                  <p>Reviews come from hosts with an account, so every one is from a real person.</p>
                  <div className="row"><Link className="btn" href="/login?next=/reviews">Log in to write a review</Link></div>
                </div>
              ) : (
                <form action={submitReview} className="formstack">
                  {err && <p className="flash err" role="alert">{err}</p>}
                  {my && <p className="mystatus note"><b>Status:</b> {STATUS[my.status]}</p>}
                  <fieldset className="starpick">
                    <legend>Your rating</legend>
                    <span className="starrow">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <span key={n} style={{ display: "contents" }}>
                          <input type="radio" id={`rate${n}`} name="rating" value={n} required defaultChecked={my?.rating === n} />
                          <label htmlFor={`rate${n}`} title={`${n} star${n === 1 ? "" : "s"}`}>
                            <span className="sr-only">{n} star{n === 1 ? "" : "s"}</span>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor" /></svg>
                          </label>
                        </span>
                      ))}
                    </span>
                  </fieldset>
                  <div className="fgrid">
                    <div className="field"><label htmlFor="rname">Name to show</label>
                      <input id="rname" name="name" type="text" required maxLength={60} defaultValue={my?.name ?? ""} placeholder="e.g. Asha & Vikram, Pune" /></div>
                    <div className="field"><label htmlFor="roccasion">What did you celebrate?</label>
                      <select id="roccasion" name="occasion" defaultValue={my?.occasion ?? ""}>
                        <option value="">Prefer not to say</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select></div>
                  </div>
                  <div className="field"><label htmlFor="rbody">Your review</label>
                    <textarea id="rbody" name="body" required minLength={10} maxLength={800} rows={5} defaultValue={my?.body ?? ""}
                      placeholder="How did your guests find it? What worked, and what could be better?" /></div>
                  <div className="row"><button className="btn" type="submit">{my ? "Update my review" : "Send my review"}</button></div>
                </form>
              )}
            </div>
            <aside className="panel sidecard">
              <h2 className="h3">How reviews work</h2>
              <p className="note">Reviews are written by signed-in hosts and checked before they appear, to keep out spam and abuse.</p>
              <p className="note">“Published an invitation” means the reviewer had a live invitation when they wrote it.</p>
            </aside>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
