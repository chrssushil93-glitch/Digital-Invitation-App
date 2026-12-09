import type { serverClient } from "@/lib/supabase/server";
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
