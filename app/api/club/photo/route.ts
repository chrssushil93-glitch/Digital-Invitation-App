import { NextResponse } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { WALL_BUCKET, WALL_PATH_RE, WALL_PHOTO_BYTES } from "@/lib/clubwall";
import { SECRET_RE, SLUG_RE, fromOwnPage } from "@/lib/clubreply";

export const dynamic = "force-dynamic";

const say = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/** The photo's real type from its first bytes: JPEG or WebP only (the browser has already made it a JPEG). */
function sniff(b: Uint8Array): { type: string; ext: "jpg" | "webp" } | null {
  const at = (i: number, s: string) => s.split("").every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.length > 12 && at(0, "RIFF") && at(8, "WEBP")) return { type: "image/webp", ext: "webp" };
  return null;
}

/** HTTP status for each reason the database gives for refusing a photo. */
const STATUS: Record<string, number> = { closed: 404, photos: 403, guests: 403, busy: 429, invalid: 400 };

/**
 * A guest's photo for a pin on The Midnight Wall (components/club/PinSheet.tsx), sent as form data
 * {slug, secret, file}. The phone has already shrunk it to a JPEG; here it is checked (a real JPEG or
 * WebP, at most 3 MB), the database hands out a place for it (it checks the host's settings and the
 * limits), and it is stored there with the public key: storage's rules take a file only at a place
 * just handed out. Answers {ok:true, path} for the pin to name, or {ok:false, error}.
 */
export async function POST(req: Request) {
  if (!fromOwnPage(req)) return say({ ok: false, error: "invalid" }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > WALL_PHOTO_BYTES + 64 * 1024) return say({ ok: false, error: "big" }, 413);

  const form = await req.formData().catch(() => null);
  const slug = form?.get("slug");
  const secret = form?.get("secret");
  const file = form?.get("file");
  if (typeof slug !== "string" || !SLUG_RE.test(slug) || typeof secret !== "string" || !SECRET_RE.test(secret)) {
    return say({ ok: false, error: "invalid" }, 400);
  }
  if (!file || typeof file === "string") return say({ ok: false, error: "invalid" }, 400);
  if (file.size > WALL_PHOTO_BYTES) return say({ ok: false, error: "big" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return say({ ok: false, error: "type" }, 415);

  const sb = serverClient();
  const { data, error } = await sb.rpc("club_upload_ok", { p_slug: slug, p_secret: secret, p_ext: kind.ext });
  if (error) {
    console.error("club photo: club_upload_ok failed", error.code, error.message);
    return say({ ok: false, error: "server" }, 500);
  }
  const r = (data ?? {}) as { ok?: unknown; path?: unknown; stale?: unknown; error?: unknown };
  if (r.ok !== true || typeof r.path !== "string" || !WALL_PATH_RE.test(r.path)) {
    const why = typeof r.error === "string" && r.error in STATUS ? r.error : "invalid";
    return say({ ok: false, error: why }, STATUS[why]);
  }

  // Cached for an hour only: a photo taken down (by its guest or the host) should stop showing soon after.
  const { error: upErr } = await sb.storage.from(WALL_BUCKET).upload(r.path, bytes, {
    contentType: kind.type, cacheControl: "3600", upsert: false,
  });
  if (upErr) {
    console.error("club photo: upload failed", upErr.message);
    return say({ ok: false, error: "upload" }, 502);
  }

  // Tidying up on the way: photos whose pins or invitations were deleted, or that were never pinned.
  const stale = Array.isArray(r.stale) ? r.stale.filter((p): p is string => typeof p === "string" && WALL_PATH_RE.test(p)) : [];
  if (stale.length) {
    const { error: rmErr } = await sb.storage.from(WALL_BUCKET).remove(stale);
    if (rmErr) console.error("club photo: clearing old photos failed", rmErr.message);
  }
  return say({ ok: true, path: r.path });
}
