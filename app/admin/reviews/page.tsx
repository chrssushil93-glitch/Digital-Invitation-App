import type { Metadata } from "next";
import Link from "next/link";
import { Flash, Pager, href } from "@/components/admin/ui";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import Stars from "@/components/Stars";
import { PAGE_SIZE, adminCall, count, pageOf, requireAdmin, when } from "@/lib/admin";
import { categoryBy } from "@/lib/designs";
import { reviewAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin reviews" };

type Row = {
  id: string; user_id: string; email: string | null; name: string; occasion: string; rating: number; body: string;
  verified: boolean; status: "pending" | "approved" | "hidden"; created_at: string; updated_at: string; approved_at: string | null;
};
const STATUS: [string, string][] = [["pending", "Waiting"], ["approved", "Published"], ["hidden", "Hidden"], ["", "All"]];
const PILL: Record<Row["status"], [string, string]> = { pending: ["o-created", "Waiting"], approved: ["o-paid", "Published"], hidden: ["muted", "Hidden"] };

export default async function AdminReviews({ searchParams }: { searchParams: { status?: string; page?: string; ok?: string; err?: string } }) {
  await requireAdmin();
  const status = searchParams.status === undefined ? "pending" : STATUS.some(([v]) => v === searchParams.status) ? searchParams.status : "";
  const page = pageOf(searchParams.page);
  let data: { total: number; pending: number; rows: Row[] } = { total: 0, pending: 0, rows: [] };
  let missing = false;
  try {
    data = await adminCall("admin_reviews", { p_status: status, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE });
  } catch {
    missing = true;
  }
  const here = href("/admin/reviews", { status: searchParams.status, page });

  return (
    <>
      <div className="adminpagehead">
        <div>
          <h1 className="pagetitle">Reviews</h1>
          <p className="note">{count(data.pending)} waiting for approval · approved reviews show on <a href="/reviews" target="_blank">/reviews</a></p>
        </div>
      </div>
      <Flash ok={searchParams.ok} err={searchParams.err} />
      <div className="chips" role="group" aria-label="Filter">
        {STATUS.map(([v, label]) => (
          <Link key={v || "all"} className="chip" href={href("/admin/reviews", { status: v === "pending" ? undefined : v || "all" })}
            aria-current={status === v ? "true" : undefined}>{label}</Link>
        ))}
      </div>

      {missing ? (
        <p className="panel empty-inline">Reviews need the latest database update (supabase/setup.sql).</p>
      ) : data.rows.length === 0 ? (
        <p className="panel empty-inline">{status === "pending" ? "Nothing waiting. New reviews from hosts appear here first." : "No reviews here."}</p>
      ) : (
        <div className="msglist">
          {data.rows.map((r) => (
            <article key={r.id} className={`panel msgcard${r.status === "pending" ? " unread" : ""}`}>
              <header className="msghead">
                <div>
                  <Stars value={r.rating} label={`${r.rating} out of 5 stars`} /> <span className={`pill ${PILL[r.status][0]}`}>{PILL[r.status][1]}</span>
                  <small className="sub">
                    <b>{r.name}</b>{categoryBy(r.occasion) ? ` · ${categoryBy(r.occasion)!.name}` : ""}
                    {" · "}<Link href={`/admin/customers/${r.user_id}`}>{r.email ?? "customer"}</Link>
                    {r.verified && " · has a published invitation"}
                  </small>
                </div>
                <small className="note">{when(r.updated_at)}</small>
              </header>
              <p className="msgbody">{r.body}</p>
              <div className="row">
                {r.status !== "approved" && (
                  <form action={reviewAction}>
                    <input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="approve" /><input type="hidden" name="back" value={here} />
                    <button className="btn small" type="submit">Approve</button>
                  </form>
                )}
                {r.status !== "hidden" && (
                  <form action={reviewAction}>
                    <input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="hide" /><input type="hidden" name="back" value={here} />
                    <button className="btn ghost small" type="submit">{r.status === "approved" ? "Hide from site" : "Don't publish"}</button>
                  </form>
                )}
                <form action={reviewAction}>
                  <input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="delete" /><input type="hidden" name="back" value={here} />
                  <ConfirmSubmit className="btn ghost small dangerbtn" question={`Delete the review by ${r.name}? The host can write a new one.`}>Delete</ConfirmSubmit>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
      <Pager base="/admin/reviews" q={{ status: searchParams.status ?? "" }} page={page} total={data.total} size={PAGE_SIZE} />
    </>
  );
}
