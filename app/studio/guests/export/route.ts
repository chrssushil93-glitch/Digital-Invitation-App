import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { csvCell } from "@/lib/slug";
import { inviteTitle } from "@/lib/studio";

export const dynamic = "force-dynamic";

/** Every reply to every one of the host's invitations, as one CSV (row level security keeps it to theirs). */
export async function GET() {
  const sb = serverClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });
  const { data: invs } = await sb.from("invites").select("id,n1,n2,design");
  const titles = new Map(((invs ?? []) as { id: string; n1: string; n2: string; design: string }[]).map((i) => [i.id, inviteTitle(i)]));
  const ids = [...titles.keys()];
  const { data } = ids.length
    ? await sb.from("rsvps").select("invite_id,name,resp,guests,note,updated_at").in("invite_id", ids).order("updated_at", { ascending: false }).limit(20000)
    : { data: [] };
  const rows = (data ?? []) as { invite_id: string; name: string; resp: string; guests: number; note: string; updated_at: string }[];
  const csv =
    "invitation,name,reply,people,note,replied_at\n" +
    rows.map((r) => [titles.get(r.invite_id) ?? "", r.name, r.resp, r.resp === "no" ? 0 : r.guests, r.note, r.updated_at].map(csvCell).join(",")).join("\n") +
    "\n";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="all-replies.csv"',
      "Cache-Control": "no-store",
    },
  });
}
