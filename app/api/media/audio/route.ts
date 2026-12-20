import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { AUDIO_BUCKET, MAX_AUDIO_BYTES, MAX_AUDIO_FILES, bucketPrefix } from "@/lib/club";
import { filesKept } from "@/lib/media";

export const dynamic = "force-dynamic";

const say = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });
const TOO_BIG = "That file is over 4 MB. Please choose a shorter or smaller one (an MP3 at 128 kbps fits about four minutes).";

/** MP4 brands that hold sound a browser plays (iTunes and other M4A files, and plain MP4 audio). */
const MP4_BRANDS = new Set(["M4A ", "M4B ", "mp41", "mp42", "isom", "iso2", "iso4", "iso5", "iso6", "dash", "MSNV"]);

/**
 * The file's real type from its first bytes (the name and the browser's label are not trusted): MP3 (an ID3
 * tag, or an MPEG audio frame header), M4A (an MP4 "ftyp" box with an audio brand), Ogg or WAV.
 */
function sniffAudio(b: Uint8Array): { type: string; ext: string } | null {
  const at = (i: number, s: string) => b.length >= i + s.length && s.split("").every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (at(0, "ID3") && b.length > 10 && b[3] >= 2 && b[3] <= 4) return { type: "audio/mpeg", ext: "mp3" };
  if (b.length > 4 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
    const version = (b[1] >> 3) & 3;
    const layer = (b[1] >> 1) & 3;
    const bitrate = b[2] >> 4;
    const rate = (b[2] >> 2) & 3;
    // Not the reserved values; layer 0 would be AAC in an ADTS stream, not MP3.
    if (version !== 1 && layer !== 0 && bitrate !== 0xf && rate !== 3) return { type: "audio/mpeg", ext: "mp3" };
  }
  if (at(4, "ftyp") && b.length >= 12 && MP4_BRANDS.has(String.fromCharCode(b[8], b[9], b[10], b[11]))) return { type: "audio/mp4", ext: "m4a" };
  if (at(0, "OggS")) return { type: "audio/ogg", ext: "ogg" };
  if (at(0, "RIFF") && at(8, "WAVE")) return { type: "audio/wav", ext: "wav" };
  return null;
}

/**
 * A host adds music or a moment sound to their Midnight Club. Checked here (signed in, not on hold, a real
 * MP3/M4A/Ogg/WAV of at most 4 MB, at most MAX_AUDIO_FILES kept) and stored in the host's own folder of the
 * public "invite-audio" bucket, under a random name. Storage's row level security limits each host to
 * their own folder as well.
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
  if (!acct) return say("Please log in to add sounds.", 401);
  if (acct.blocked) return say("Your account is on hold, so you cannot add sounds right now.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES + 64 * 1024) return say(TOO_BIG, 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return say("No file arrived. Please try again.", 400);
  if (file.size > MAX_AUDIO_BYTES) return say(TOO_BIG, 413);
  if (file.size < 64) return say("That file is empty or too short to play.", 415);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffAudio(bytes);
  if (!kind) return say("Please choose an MP3, M4A, OGG or WAV sound file.", 415);

  const sb = serverClient();
  let kept = await filesKept(sb, acct.userId, false, 24, AUDIO_BUCKET);
  if (kept === null) return say("Sound uploads are not set up yet. Please try again later.", 503);
  if (kept >= MAX_AUDIO_FILES) kept = (await filesKept(sb, acct.userId, true, 24, AUDIO_BUCKET)) ?? kept;
  if (kept >= MAX_AUDIO_FILES) {
    return say("You have added a lot of sounds. Remove some from your invitations, or try again tomorrow.", 429);
  }

  const name = `${randomUUID()}.${kind.ext}`;
  const { error } = await sb.storage.from(AUDIO_BUCKET).upload(`${acct.userId}/${name}`, bytes, {
    contentType: kind.type, cacheControl: "31536000", upsert: false,
  });
  if (error) {
    console.error("media: sound upload failed", error.message);
    return say("The sound could not be uploaded. Please try again.", 502);
  }
  return NextResponse.json({ url: `${bucketPrefix(AUDIO_BUCKET, acct.userId)}${name}` }, { headers: { "cache-control": "no-store" } });
}
