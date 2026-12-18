import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { cleanName } from "@/lib/club";
import { cleanResults } from "@/lib/clubgames";
import { SECRET_RE, SLUG_RE } from "@/lib/clubreply";

export const dynamic = "force-dynamic";

const say = (ok: boolean, status = 200) => NextResponse.json({ ok }, { status, headers: { "cache-control": "no-store" } });

/**
 * A guest's results after a stall of The Midnight Club (components/club/play.ts). The results are cut
 * down to what the stalls produce (lib/clubgames.ts) and kept by a database function, which also keeps
 * the flood limits. No secret key involved. The guest's phone keeps its own copy, so a refusal costs
 * nothing: {ok:false}.
 */
export async function POST(req: Request) {
  // Results come from the invitation's own page, not from other sites.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return say(false, 403);
    } catch {
      return say(false, 403);
    }
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const secret = typeof body?.secret === "string" ? body.secret : "";
  if (!body || !SLUG_RE.test(slug) || !SECRET_RE.test(secret) || !body.results || typeof body.results !== "object") return say(false, 400);

  const { data, error } = await serverClient().rpc("club_save", {
    p_slug: slug, p_secret: secret, p_name: cleanName(body.name), p_results: cleanResults(body.results),
  });
  if (error) {
    console.error("club results: club_save failed", error.code, error.message);
    return say(false, 500);
  }
  return data === true ? say(true) : say(false, 400);
}
