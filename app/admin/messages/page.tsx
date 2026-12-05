import type { Metadata } from "next";
import Link from "next/link";
import { Flash, Pager, href } from "@/components/admin/ui";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import { PAGE_SIZE, adminCall, count, pageOf, requireAdmin, when } from "@/lib/admin";
import { messageAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin messages" };

type Msg = { id: string; name: string; email: string; phone: string; topic: string; message: string; status: "new" | "read"; created_at: string; user_id: string | null };
const STATUS: [string, string][] = [["new", "Unread"], ["", "All"], ["read", "Read"]];
const TOPIC: Record<string, string> = {
  invitation: "Help with an invitation", payment: "Payment or refund", feedback: "Feedback", business: "Business or bulk", other: "Other",
};

export default async function AdminMessages({ searchParams }: { searchParams: { status?: string; page?: string; ok?: string; err?: string } }) {
  await requireAdmin();
  const status = STATUS.some(([v]) => v === searchParams.status) ? searchParams.status! : searchParams.status === undefined ? "new" : "";
  const page = pageOf(searchParams.page);
  let data: { total: number; unread: number; rows: Msg[] } = { total: 0, unread: 0, rows: [] };
  let missing = false;
  try {
    data = await adminCall("admin_messages", { p_status: status, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE });
  } catch {
    missing = true;
  }
  const here = href("/admin/messages", { status: searchParams.status, page });

  return (
    <>
      <div className="adminpagehead">
        <div>
          <h1 className="pagetitle">Messages</h1>
          <p className="note">{count(data.unread)} unread · sent from the Contact page</p>
        </div>
      </div>
      <Flash ok={searchParams.ok} err={searchParams.err} />
      <div className="chips" role="group" aria-label="Filter">
        {STATUS.map(([v, label]) => (
          <Link key={v || "all"} className="chip" href={href("/admin/messages", { status: v === "new" ? undefined : v || "all" })}
            aria-current={status === v ? "true" : undefined}>{label}</Link>
        ))}
      </div>

      {missing ? (
        <p className="panel empty-inline">Messages need the latest database update (supabase/setup.sql).</p>
      ) : data.rows.length === 0 ? (
        <p className="panel empty-inline">{status === "new" ? "No unread messages." : "No messages yet. Messages from the Contact page appear here."}</p>
      ) : (
        <div className="msglist">
          {data.rows.map((m) => (
            <article key={m.id} className={`panel msgcard${m.status === "new" ? " unread" : ""}`}>
              <header className="msghead">
                <div>
                  <b>{m.name}</b> {m.status === "new" && <span className="pill o-created">New</span>}
                  <small className="sub">
                    <a href={`mailto:${m.email}`}>{m.email}</a>
                    {m.phone && <> · {m.phone}</>}
                    {m.user_id && <> · <Link href={`/admin/customers/${m.user_id}`}>customer</Link></>}
                  </small>
                </div>
                <small className="note">{when(m.created_at)}<br />{TOPIC[m.topic] ?? m.topic}</small>
              </header>
              <p className="msgbody">{m.message}</p>
              <div className="row">
                <a className="btn small" href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message")}`}>Reply by email</a>
                <form action={messageAction}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="action" value={m.status === "new" ? "read" : "unread"} />
                  <input type="hidden" name="back" value={here} />
                  <button className="btn ghost small" type="submit">{m.status === "new" ? "Mark as read" : "Mark as unread"}</button>
                </form>
                <form action={messageAction}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="action" value="delete" />
                  <input type="hidden" name="back" value={here} />
                  <ConfirmSubmit className="btn ghost small dangerbtn" question={`Delete the message from ${m.name}?`}>Delete</ConfirmSubmit>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
      <Pager base="/admin/messages" q={{ status: searchParams.status ?? "" }} page={page} total={data.total} size={PAGE_SIZE} />
    </>
  );
}
