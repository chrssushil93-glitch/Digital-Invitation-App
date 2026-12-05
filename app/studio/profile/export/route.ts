import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** "Download my data": the host's account details, invitations and the replies to them, as JSON. */
export async function GET() {
  const acct = await currentAccount();
  if (!acct) return new NextResponse("Sign in required", { status: 401 });
  const sb = serverClient();
  const { data: invites } = await sb
    .from("invites")
    .select("id,slug,n1,n2,occ,lang,date_text,time_text,venue,msg,design,font,layout,status,paid_amount,published_at,created_at");
  const ids = ((invites ?? []) as { id: string }[]).map((i) => i.id);
  const [{ data: replies }, { data: views }] = ids.length
    ? await Promise.all([
        sb.from("rsvps").select("invite_id,name,resp,guests,note,created_at,updated_at").in("invite_id", ids).limit(50000),
        sb.from("views").select("invite_id,created_at").in("invite_id", ids).limit(100000),
      ])
    : [{ data: [] }, { data: [] }];
  const body = {
    exported_at: new Date().toISOString(),
    account: { email: acct.email, name: acct.name, signed_up_with: acct.provider, created_at: acct.createdAt },
    invitations: invites ?? [],
    replies: replies ?? [],
    opens: (views ?? []).length,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="nimantran-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
