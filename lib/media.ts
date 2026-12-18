import type { serverClient } from "@/lib/supabase/server";
import { WALL_BUCKET } from "@/lib/clubwall";
import { BUCKET, cleanLayout, photoPaths } from "@/lib/layout";
import { isSetupError } from "@/lib/studio";

type Db = ReturnType<typeof serverClient>;

/**
 * Housekeeping for the photos hosts upload (bucket "invite-media", one folder per host).
 * A photo belongs to whichever of the host's invitations uses it; once none does, its file goes.
 * All of this is best effort: a failure leaves a file behind, never breaks a save.
 */

/**
 * Bucket paths of the photos used by any of a host's invitations, or by a copy kept in their history (a
 * restore must find its photos), or null when that cannot be read. Called with the host's own session.
 */
async function usedPaths(sb: Db, owner: string): Promise<Set<string> | null> {
  const [{ data, error }, kept] = await Promise.all([
    sb.from("invites").select("layout").eq("owner", owner).limit(2000),
    sb.rpc("version_layouts"),
  ]);
  if (error) {
    console.error("media: reading layouts failed", error.code, error.message);
    return null;
  }
  // Before the Phase 3 database update there is no history to keep photos for.
  if (kept.error && !isSetupError(kept.error)) {
    console.error("media: reading the history failed", kept.error.code, kept.error.message);
    return null;
  }
  const layouts = [...(data ?? []).map((r: { layout: unknown }) => r.layout), ...(Array.isArray(kept.data) ? kept.data : [])];
  return new Set(layouts.flatMap((l) => photoPaths(cleanLayout(l))));
}

/** Deletes those of `paths` (in the host's own folder) that none of the host's invitations uses any more. */
export async function dropUnused(sb: Db, owner: string, paths: string[]): Promise<void> {
  const mine = paths.filter((p) => p.startsWith(`${owner}/`));
  if (!mine.length) return;
  const used = await usedPaths(sb, owner);
  if (!used) return;
  const gone = mine.filter((p) => !used.has(p));
  if (!gone.length) return;
  const { error } = await sb.storage.from(BUCKET).remove(gone);
  if (error) console.error("media: removing photos failed", error.message);
}

/** Deletes every file in a host's folder (their account is being deleted). */
export async function dropFolder(sb: Db, owner: string): Promise<void> {
  const { data, error } = await sb.storage.from(BUCKET).list(owner, { limit: 1000 });
  if (error || !data?.length) return;
  const { error: rmErr } = await sb.storage.from(BUCKET).remove(data.map((f) => `${owner}/${f.name}`));
  if (rmErr) console.error("media: removing a folder failed", rmErr.message);
}

/**
 * How many files the host keeps, after clearing out uploads that no invitation uses and that are
 * older than `hours` (photos added in an editor and never saved). Null when the bucket cannot be read.
 */
export async function filesKept(sb: Db, owner: string, sweep: boolean, hours = 24): Promise<number | null> {
  const { data: files, error } = await sb.storage.from(BUCKET).list(owner, { limit: 1000 });
  if (error) {
    console.error("media: listing photos failed", error.message);
    return null;
  }
  if (!sweep) return files.length;
  const used = await usedPaths(sb, owner);
  if (!used) return files.length;
  const cutoff = Date.now() - hours * 3600 * 1000;
  const stale = files
    .filter((f) => !used.has(`${owner}/${f.name}`) && Date.parse(f.created_at ?? "") < cutoff)
    .map((f) => `${owner}/${f.name}`);
  if (!stale.length) return files.length;
  const { error: rmErr } = await sb.storage.from(BUCKET).remove(stale);
  if (rmErr) {
    console.error("media: clearing unused photos failed", rmErr.message);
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
