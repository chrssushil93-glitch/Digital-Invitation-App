import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { BUCKET, MAX_FILES, MAX_UPLOAD_BYTES, mediaPrefix } from "@/lib/layout";
import { filesKept } from "@/lib/media";

export const dynamic = "force-dynamic";

const say = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

/** The file's real type from its first bytes (the name and the browser's label are not trusted). */
function sniff(b: Uint8Array): { type: string; ext: string } | null {
  const at = (i: number, s: string) => s.split("").every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.length > 8 && b[0] === 0x89 && at(1, "PNG\r\n\x1a\n")) return { type: "image/png", ext: "png" };
  if (b.length > 12 && at(0, "RIFF") && at(8, "WEBP")) return { type: "image/webp", ext: "webp" };
  if (b.length > 6 && (at(0, "GIF87a") || at(0, "GIF89a"))) return { type: "image/gif", ext: "gif" };
  return null;
}

/**
 * A host adds a photo to their card. The editor has already shrunk it; here it is checked (signed
 * in, not on hold, a real JPEG/PNG/WebP/GIF under 4 MB, at most MAX_FILES kept) and stored in the
 * host's own folder of the public "invite-media" bucket, under a random name. Storage's row level
 * security limits each host to their own folder as well.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return say("Not allowed.", 403);
    } catch {
      return say("Not allowed.", 403);
    }
  }
  const acct = await currentAccount();
  if (!acct) return say("Please log in to add photos.", 401);
  if (acct.blocked) return say("Your account is on hold, so you cannot add photos right now.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return say("That photo is too large. Please choose one under 4 MB.", 413);
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return say("No photo arrived. Please try again.", 400);
  if (file.size > MAX_UPLOAD_BYTES) return say("That photo is too large. Please choose one under 4 MB.", 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return say("Please choose a JPG, PNG or WebP photo.", 415);

  const sb = serverClient();
  let kept = await filesKept(sb, acct.userId, false);
  if (kept === null) return say("Photo uploads are not set up yet. Please try again later.", 503);
  if (kept >= MAX_FILES) kept = (await filesKept(sb, acct.userId, true)) ?? kept;
  if (kept >= MAX_FILES) {
    return say("You have added a lot of photos. Remove some from your invitations and save, or try again tomorrow.", 429);
  }

  const name = `${randomUUID()}.${kind.ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(`${acct.userId}/${name}`, bytes, {
    contentType: kind.type, cacheControl: "31536000", upsert: false,
  });
  if (error) {
    console.error("media: upload failed", error.message);
    return say("The photo could not be uploaded. Please try again.", 502);
  }
  return NextResponse.json({ url: `${mediaPrefix(acct.userId)}${name}` }, { headers: { "cache-control": "no-store" } });
}
