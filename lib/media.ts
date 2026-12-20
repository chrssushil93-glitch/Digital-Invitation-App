import type { serverClient } from "@/lib/supabase/server";
import { WALL_BUCKET } from "@/lib/clubwall";
import { AUDIO_BUCKET, expAudioPaths, expPaths } from "@/lib/club";
import { BUCKET, cleanLayout, photoPaths } from "@/lib/layout";
import { isSetupError } from "@/lib/studio";

type Db = ReturnType<typeof serverClient>;
/** The hosts' own buckets, one folder per host: photos and pictures, and a Midnight Club's music and sounds. */
export type HostBucket = typeof BUCKET | typeof AUDIO_BUCKET;

/**
 * Housekeeping for the files hosts upload (buckets "invite-media" and "invite-audio", one folder per host).
 * A file belongs to whichever of the host's invitations uses it; once none does, it goes.
 * All of this is best effort: a failure leaves a file behind, never breaks a save.
 */

/**
 * Bucket paths of the files of `bucket` used by any of a host's invitations, or null when that cannot be
 * read. Photos: a card's, a copy kept in its history (a restore must find its photos), or a Midnight Club's
 * pictures. Sounds: a Midnight Club's music and moment sounds (they keep no history). Called with the
 * host's own session.
 */
async function usedPaths(sb: Db, owner: string, bucket: HostBucket): Promise<Set<string> | null> {
  const rows = (cols: string) => sb.from("invites").select(cols).eq("owner", owner).limit(2000);
  if (bucket === AUDIO_BUCKET) {
    const { data, error } = await rows("experience");
    if (error) {
      console.error("media: reading the sound settings failed", error.code, error.message);
      return null;
    }
    return new Set(((data ?? []) as unknown as { experience: unknown }[]).flatMap((r) => expAudioPaths(r.experience)));
  }
  const [first, kept] = await Promise.all([rows("layout,experience"), sb.rpc("version_layouts")]);
  let { data, error } = first;
  // Before The Midnight Club's database update there is no experience column (and nothing in one).
  if (error && isSetupError(error)) ({ data, error } = await rows("layout"));
  if (error) {
    console.error("media: reading layouts failed", error.code, error.message);
    return null;
  }
  // Before the Phase 3 database update there is no history to keep photos for.
  if (kept.error && !isSetupError(kept.error)) {
    console.error("media: reading the history failed", kept.error.code, kept.error.message);
    return null;
  }
  const own = (data ?? []) as unknown as { layout: unknown; experience?: unknown }[];
  const layouts = [...own.map((r) => r.layout), ...(Array.isArray(kept.data) ? kept.data : [])];
  // A card's photos, and a Midnight Club's pictures (its backdrop, logo, photos and stall backgrounds).
  return new Set([...layouts.flatMap((l) => photoPaths(cleanLayout(l))), ...own.flatMap((r) => expPaths(r.experience))]);
}

/** Deletes those of `paths` (in the host's own folder of `bucket`) that none of the host's invitations uses any more. */
export async function dropUnused(sb: Db, owner: string, paths: string[], bucket: HostBucket = BUCKET): Promise<void> {
  const mine = paths.filter((p) => p.startsWith(`${owner}/`));
  if (!mine.length) return;
  const used = await usedPaths(sb, owner, bucket);
  if (!used) return;
  const gone = mine.filter((p) => !used.has(p));
  if (!gone.length) return;
  const { error } = await sb.storage.from(bucket).remove(gone);
  if (error) console.error(`media: removing files from ${bucket} failed`, error.message);
}

/** Deletes every file in a host's folders (their account is being deleted). */
export async function dropFolder(sb: Db, owner: string): Promise<void> {
  for (const bucket of [BUCKET, AUDIO_BUCKET] as const) {
    const { data, error } = await sb.storage.from(bucket).list(owner, { limit: 1000 });
    if (error || !data?.length) continue;
    const { error: rmErr } = await sb.storage.from(bucket).remove(data.map((f) => `${owner}/${f.name}`));
    if (rmErr) console.error(`media: removing a folder from ${bucket} failed`, rmErr.message);
  }
}

/** Deletes these files of a host's folder of `bucket` outright (an admin deleted the invitation using them). */
export async function dropFiles(sb: Db, paths: string[], bucket: HostBucket): Promise<void> {
  if (!paths.length) return;
  const { error } = await sb.storage.from(bucket).remove(paths);
  if (error) console.error(`media: removing files from ${bucket} failed`, error.message);
}

/**
 * How many files the host keeps in `bucket`, after clearing out uploads that no invitation uses and that
 * are older than `hours` (files added in an editor and never saved). Null when the bucket cannot be read.
 */
export async function filesKept(sb: Db, owner: string, sweep: boolean, hours = 24, bucket: HostBucket = BUCKET): Promise<number | null> {
  const { data: files, error } = await sb.storage.from(bucket).list(owner, { limit: 1000 });
  if (error) {
    console.error(`media: listing ${bucket} failed`, error.message);
    return null;
  }
  if (!sweep) return files.length;
  const used = await usedPaths(sb, owner, bucket);
  if (!used) return files.length;
  const cutoff = Date.now() - hours * 3600 * 1000;
  const stale = files
    .filter((f) => !used.has(`${owner}/${f.name}`) && Date.parse(f.created_at ?? "") < cutoff)
    .map((f) => `${owner}/${f.name}`);
  if (!stale.length) return files.length;
  const { error: rmErr } = await sb.storage.from(bucket).remove(stale);
  if (rmErr) {
    console.error(`media: clearing unused files from ${bucket} failed`, rmErr.message);
    return files.length;
  }
  return files.length - stale.length;
}

/**
 * The photos guests pinned to an invitation's Midnight Wall (bucket "wall-photos", a folder per
 * invitation). Read before the invitation is deleted: the host's or an admin's session sees them while it
 * exists. Empty when there are none or the folder cannot be read.
 */
export async function wallPhotos(sb: Db, inviteId: string): Promise<string[]> {
  const paths: string[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await sb.storage.from(WALL_BUCKET).list(inviteId, { limit: 1000, offset: page * 1000 });
    if (error) {
      console.error("media: listing wall photos failed", error.message);
      break;
    }
    const files = data ?? [];
    paths.push(...files.filter((f) => f.id).map((f) => `${inviteId}/${f.name}`));
    if (files.length < 1000) break;
  }
  return paths;
}

/**
 * Deletes the wall photos of an invitation that has just been deleted: once it is gone the database lets
 * any session clear them away. Anything missed here goes with the next photo pinned on any wall.
 */
export async function dropWallPhotos(sb: Db, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 500) {
    const { error } = await sb.storage.from(WALL_BUCKET).remove(paths.slice(i, i + 500));
    if (error) {
      console.error("media: removing wall photos failed", error.message);
      return;
    }
  }
}
