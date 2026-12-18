import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { checkReply, PASS_RE, type ReplyResult } from "@/lib/clubreply";

export const dynamic = "force-dynamic";

const say = (body: ReplyResult, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * A guest's reply to The Midnight Club (components/club/Reply.tsx). The body is checked here and again
 * by the database function, which also keeps the flood limits and makes the entry pass. No secret key
 * involved. Answers with the function's own result: {ok:true, pass} for yes, {ok:true} for no, or
 * {ok:false, error}.
 */
export async function POST(req: Request) {
  // Replies come from the invitation's own page, not from other sites.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return say({ ok: false, error: "invalid" }, 403);
    } catch {
      return say({ ok: false, error: "invalid" }, 403);
    }
  }

  const body = checkReply(await req.json().catch(() => null));
  if (!body) return say({ ok: false, error: "invalid" }, 400);

  const { data, error } = await serverClient().rpc("submit_club_rsvp", {
    p_slug: body.slug, p_secret: body.secret, p_name: body.name, p_resp: body.resp,
    p_phone: body.phone, p_email: body.email, p_guests: body.guests,
  });
  if (error) {
    console.error("club reply: submit_club_rsvp failed", error.code, error.message);
    return say({ ok: false, error: "server" }, 500);
  }
  const r = (data ?? {}) as { ok?: unknown; pass?: unknown; error?: unknown };
  if (r.ok === true) {
    if (body.resp === "no") return say({ ok: true });
    if (typeof r.pass === "string" && PASS_RE.test(r.pass)) return say({ ok: true, pass: r.pass });
    return say({ ok: false, error: "server" }, 500);
  }
  const why = r.error === "busy" ? "busy" : r.error === "closed" ? "closed" : "invalid";
  return say({ ok: false, error: why }, why === "busy" ? 429 : why === "closed" ? 404 : 400);
}
