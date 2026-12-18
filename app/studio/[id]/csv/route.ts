import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { csvCell } from "@/lib/slug";
import { isClub } from "@/lib/club";
import { showPhone } from "@/lib/clubreply";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) return new NextResponse("Not found", { status: 404 });
  const sb = serverClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });

  // Row level security returns nothing unless this host owns the invitation.
  const { data: inv } = await sb.from("invites").select("id,design").eq("id", params.id).maybeSingle();
  if (!inv) return new NextResponse("Not found", { status: 404 });

  // The Midnight Club's replies carry a mobile number, an email and an entry pass instead of a note.
  const club = isClub((inv as { design?: string }).design);
  const base = "name,resp,guests,note,updated_at";
  const replies = (cols: string) => sb.from("rsvps").select(cols).eq("invite_id", params.id).order("updated_at", { ascending: false });
  const first = await replies(club ? `${base},phone,email,pass` : base);
  // Before the club's database update those columns are missing: still export the replies.
  const wide = club && !first.error;
  const data = first.error && club ? (await replies(base)).data : first.data;

  type Row = { name: string; resp: string; guests: number; note: string; updated_at: string; phone?: string; email?: string; pass?: string | null };
  const rows = (data ?? []) as unknown as Row[];
  const csv = wide
    ? "name,reply,people,mobile,email,pass,replied_at\n" +
      rows
        .map((r) => [r.name, r.resp, r.resp === "no" ? 0 : r.guests, r.phone ? showPhone(r.phone) : "", r.email ?? "", r.resp === "yes" ? r.pass ?? "" : "", r.updated_at].map(csvCell).join(","))
        .join("\n") + "\n"
    : "name,reply,people,note,replied_at\n" +
      rows.map((r) => [r.name, r.resp, r.resp === "no" ? 0 : r.guests, r.note, r.updated_at].map(csvCell).join(",")).join("\n") +
      "\n";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="guest-list.csv"',
      "Cache-Control": "no-store",
    },
  });
}
