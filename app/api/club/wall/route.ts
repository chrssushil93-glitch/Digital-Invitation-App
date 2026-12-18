import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { cleanName } from "@/lib/club";
import { POST_KINDS, WALL_BUCKET, WALL_PATH_RE, bodyWords, cleanBody, wallPhotoUrl, type PostKind } from "@/lib/clubwall";
import { wordProblem } from "@/lib/clubwords";
import { SECRET_RE, SLUG_RE, fromOwnPage } from "@/lib/clubreply";

export const dynamic = "force-dynamic";

const say = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** HTTP status for each reason the database gives for refusing a pin. */
const STATUS: Record<string, number> = { closed: 404, guests: 403, busy: 429, words: 400, link: 400, photos: 400, invalid: 400 };

/**
 * The Midnight Wall (components/club/Wall.tsx). Everything a guest does goes through database functions
 * (supabase/migrations/2026-12-17-club.sql) called with the public key; they check the words, the host's
 * settings and the limits. The guest's own key comes in the x-club-key header or the body, never in the
 * address (addresses end up in logs).
 *
 * GET ?slug&before: the wall as this guest sees it, {ok, posts, more}, or {ok:false, error:"closed" | "guests"}.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = u.searchParams.get("slug") ?? "";
  const before = u.searchParams.get("before");
  const secret = req.headers.get("x-club-key") ?? "";
  if (!SLUG_RE.test(slug)) return say({ ok: false, error: "closed" }, 404);
  const at = before && !Number.isNaN(Date.parse(before)) ? new Date(before).toISOString() : null;

  const { data, error } = await serverClient().rpc("wall_list", { p_slug: slug, p_secret: SECRET_RE.test(secret) ? secret : null, p_before: at });
  if (error) {
    console.error("club wall: wall_list failed", error.code, error.message);
    return say({ ok: false, error: "server" }, 500);
  }
  const r = (data ?? {}) as { ok?: unknown; posts?: unknown; more?: unknown; error?: unknown };
  if (r.ok !== true) return r.error === "guests" ? say({ ok: false, error: "guests" }, 403) : say({ ok: false, error: "closed" }, 404);
  const posts = (Array.isArray(r.posts) ? r.posts : []).map((p: Record<string, unknown>) => ({
    ...p,
    photo: typeof p.photo === "string" && WALL_PATH_RE.test(p.photo) ? wallPhotoUrl(p.photo) : null,
  }));
  return say({ ok: true, posts, more: r.more === true });
}

/**
 * POST {slug, secret, name, kind, body, photo?}: a guest pins a result or a wish. {ok:true, id, status}
 * (status "pending" while it waits for the host), or {ok:false, error} with the reason.
 */
export async function POST(req: Request) {
  if (!fromOwnPage(req)) return say({ ok: false, error: "invalid" }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const slug = typeof b?.slug === "string" ? b.slug : "";
  const secret = typeof b?.secret === "string" ? b.secret : "";
  if (!b || !SLUG_RE.test(slug) || !SECRET_RE.test(secret)) return say({ ok: false, error: "invalid" }, 400);
  const name = cleanName(b.name);
  if (!name) return say({ ok: false, error: "name" }, 400);
  const kind = b.kind as PostKind;
  const body = POST_KINDS.includes(kind) ? cleanBody(kind, b.body) : null;
  const photo = b.photo == null ? null : typeof b.photo === "string" && WALL_PATH_RE.test(b.photo) ? b.photo : undefined;
  if (!body || photo === undefined) return say({ ok: false, error: "invalid" }, 400);
  // A quick answer for the guest; the database checks every word again.
  const problem = wordProblem([name, ...bodyWords(body)].join("\n"));
  if (problem) return say({ ok: false, error: problem }, 400);

  const { data, error } = await serverClient().rpc("wall_post", {
    p_slug: slug, p_secret: secret, p_name: name, p_kind: kind, p_body: body, p_photo: photo,
  });
  if (error) {
    console.error("club wall: wall_post failed", error.code, error.message);
    return say({ ok: false, error: "server" }, 500);
  }
  const r = (data ?? {}) as { ok?: unknown; id?: unknown; status?: unknown; error?: unknown };
  if (r.ok === true && typeof r.id === "string") return say({ ok: true, id: r.id, status: r.status === "pending" ? "pending" : "live" });
  const why = typeof r.error === "string" && r.error in STATUS ? r.error : "invalid";
  return say({ ok: false, error: why }, STATUS[why]);
}

/** DELETE {slug, secret, id}: a guest takes down their own pin, and its photo goes with it. {ok}. */
export async function DELETE(req: Request) {
  if (!fromOwnPage(req)) return say({ ok: false }, 403);
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const slug = typeof b?.slug === "string" ? b.slug : "";
  const secret = typeof b?.secret === "string" ? b.secret : "";
  const id = typeof b?.id === "string" ? b.id : "";
  if (!SLUG_RE.test(slug) || !SECRET_RE.test(secret) || !UUID_RE.test(id)) return say({ ok: false }, 400);

  const sb = serverClient();
  const { data, error } = await sb.rpc("wall_remove", { p_slug: slug, p_secret: secret, p_id: id });
  if (error) {
    console.error("club wall: wall_remove failed", error.code, error.message);
    return say({ ok: false }, 500);
  }
  const r = (data ?? {}) as { ok?: unknown; photo?: unknown };
  if (r.ok !== true) return say({ ok: false }, 404);
  // The photo may now be cleared away by anyone (storage's rules say so); a failure leaves it for the next upload's tidy-up.
  if (typeof r.photo === "string" && WALL_PATH_RE.test(r.photo)) {
    const { error: rmErr } = await sb.storage.from(WALL_BUCKET).remove([r.photo]);
    if (rmErr) console.error("club wall: removing a photo failed", rmErr.message);
  }
  return say({ ok: true });
}
