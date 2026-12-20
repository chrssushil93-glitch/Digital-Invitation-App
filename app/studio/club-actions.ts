"use server";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { currentAccount } from "@/lib/auth";
import { newSlug } from "@/lib/slug";
import { isSetupError } from "@/lib/studio";
import { getSettings, visibleDesigns } from "@/lib/settings";
import { cleanDetails, detailProblems, formatDate, formatTime, isDate, isTime, packDetails } from "@/lib/details";
import { AUDIO_BUCKET, CLUB, GENERAL_MAX, cleanExp, defaultExp, detailsOf, expAudioPaths, expPaths, isClub, line, type General } from "@/lib/club";
import { POST_KINDS, WALL_PATH_RE, cleanBody, wallPhotoUrl, type PostBody, type PostKind } from "@/lib/clubwall";
import { dropUnused, dropWallPhotos } from "@/lib/media";

/**
 * The Midnight Club's dashboard on the server: starting one from the gallery, saving the host's changes as
 * they work (the invitation's columns and details, and its experience settings), and moderating the wall.
 * Row level security keeps each host to their own invitations; every action checks again that the
 * invitation is the host's and is a Midnight Club, and everything is cleaned before it is stored.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** jsonb keeps text as UTF-8; the column takes up to 64 KB (Hindi text is three bytes a letter). */
const EXP_BYTES = 60000;

// ---------------------------------------------------------------- starting one

export type StartState = { error?: string; field?: "title" | "date" | "time" };

/** The gallery's start form: the party's name, date and time make a new draft, then the dashboard opens. */
export async function startClub(_prev: StartState, fd: FormData): Promise<StartState> {
  const acct = await currentAccount();
  if (!acct) redirect("/login?next=/create/club");
  if (acct.blocked) return { error: "Your account is on hold, so you cannot create invitations right now." };
  const s = await getSettings();
  if (!s.acceptingNew && !acct.admin) return { error: "New invitations are paused right now. Please try again later." };
  if (!visibleDesigns(s).some((d) => d.n === CLUB)) return { error: "The Midnight Club is not available right now." };

  const title = line(fd.get("title"), GENERAL_MAX.title, "");
  if (!title) return { error: "Give the party a name. You can change it later.", field: "title" };
  const date = String(fd.get("date") ?? "").trim();
  if (date && !isDate(date)) return { error: "Pick the date from the calendar.", field: "date" };
  const time = String(fd.get("time") ?? "").trim();
  if (time && !isTime(time)) return { error: "Pick a time, like 9:00 PM.", field: "time" };

  const sb = serverClient();
  const row = {
    owner: acct.userId, n1: title, n2: "", occ: "newyear", lang: "en", design: CLUB, venue: "", msg: "",
    date_text: formatDate(date, "en"), time_text: formatTime(time, "en"),
    details: packDetails(cleanDetails({ date, time })), experience: defaultExp(),
  };
  for (let i = 0; i < 4; i++) {
    const { data, error } = await sb.from("invites").insert({ ...row, slug: newSlug() }).select("id").single();
    if (data) redirect(`/studio/${data.id}`);
    if (error && error.code !== "23505") {
      console.error("startClub insert failed", error.code, error.message);
      return { error: isSetupError(error) ? "The Midnight Club needs a database update first. Please try again later." : "Could not create it. Please try again." };
    }
  }
  return { error: "Could not create it. Please try again." };
}

// ---------------------------------------------------------------- saving

export type ClubSaveResult =
  | { ok: true; at: string }
  | { ok: false; error: string; fields?: Partial<Record<keyof General, string>> };

/**
 * Saves the dashboard (it calls this a moment after the host stops typing): the General section into the
 * invitation's columns and details, the rest into its experience. A live invitation changes for guests at
 * once. Pictures the host took out are cleared away unless another of their invitations uses them.
 */
export async function saveClub(id: string, general: General, exp: unknown): Promise<ClubSaveResult> {
  const acct = await currentAccount();
  if (!acct) return { ok: false, error: "You were signed out. Sign in again to keep your changes." };
  if (acct.blocked) return { ok: false, error: "Your account is on hold, so changes cannot be saved right now." };
  if (typeof id !== "string" || !UUID.test(id) || !general || typeof general !== "object") return { ok: false, error: "Could not save. Please refresh the page." };

  const g = general as Partial<Record<keyof General, unknown>>;
  const title = line(g.title, GENERAL_MAX.title, "");
  if (!title) return { ok: false, error: "The party needs a title.", fields: { title: "Give the party a title." } };
  const raw = detailsOf({
    project: "", title, venue: "",
    hosts: str(g.hosts), date: str(g.date), time: str(g.time), address: str(g.address), map: str(g.map), dress: str(g.dress),
    contactName: str(g.contactName), contactPhone: str(g.contactPhone), rsvpBy: str(g.rsvpBy),
  });
  const problems = detailProblems(raw);
  if (problems.map || problems.contact_phone) {
    return {
      ok: false,
      error: problems.map ? "Check the map link." : "Check the phone number.",
      fields: { ...(problems.map ? { map: problems.map } : {}), ...(problems.contact_phone ? { contactPhone: problems.contact_phone } : {}) },
    };
  }
  const details = cleanDetails(raw);

  const sb = serverClient();
  const { data: cur, error: readErr } = await sb.from("invites").select("owner,design,experience").eq("id", id).maybeSingle();
  if (readErr) {
    console.error("saveClub read failed", readErr.code, readErr.message);
    return { ok: false, error: "Could not save. Please try again." };
  }
  if (!cur || cur.owner !== acct.userId) return { ok: false, error: "This invitation is not in your account." };
  if (!isClub(cur.design)) return { ok: false, error: "This invitation is not a Midnight Club." };

  const clean = cleanExp(exp, acct.userId);
  if (new TextEncoder().encode(JSON.stringify(clean)).length > EXP_BYTES) {
    return { ok: false, error: "That is a lot of text. Shorten some fortunes or lists to save." };
  }
  const { data, error } = await sb
    .from("invites")
    .update({
      n1: title,
      n2: line(g.project, GENERAL_MAX.project, ""),
      venue: line(g.venue, GENERAL_MAX.venue, ""),
      date_text: formatDate(details.date, "en"),
      time_text: formatTime(details.time, "en"),
      details: packDetails(details),
      experience: clean,
    })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("saveClub update failed", error.code, error.message);
    return { ok: false, error: error.code === "23514" ? "That is a lot of text. Shorten some fortunes or lists to save." : "Could not save. Please try again." };
  }
  if (!data?.length) return { ok: false, error: "This invitation is not in your account." };
  // Pictures and sounds the host replaced or removed go, unless another of their invitations uses them.
  const kept = new Set(expPaths(clean));
  const keptSounds = new Set(expAudioPaths(clean));
  await Promise.all([
    dropUnused(sb, acct.userId, expPaths(cur.experience).filter((p) => !kept.has(p))),
    dropUnused(sb, acct.userId, expAudioPaths(cur.experience).filter((p) => !keptSounds.has(p)), AUDIO_BUCKET),
  ]);
  return { ok: true, at: new Date().toISOString() };
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

// ---------------------------------------------------------------- the wall

export type ModPost = {
  id: string;
  name: string;
  kind: PostKind;
  body: PostBody[PostKind];
  /** The photo's address, when there is one. */
  photo: string | null;
  status: "live" | "pending" | "hidden";
  at: string;
};
export type WallResult = { ok: true; posts: ModPost[] } | { ok: false; error: string };

/** Everything pinned to the invitation's wall, newest first, for the moderation list (the host's or an admin's). */
export async function wallPosts(id: string): Promise<WallResult> {
  const acct = await currentAccount();
  if (!acct) return { ok: false, error: "You were signed out. Sign in again to see the wall." };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, error: "Could not load the wall." };
  const { data, error } = await serverClient()
    .from("wall_posts")
    .select("id,name,kind,body,photo,status,created_at")
    .eq("invite_id", id)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("wallPosts failed", error.code, error.message);
    return { ok: false, error: isSetupError(error) ? "The wall needs a database update first." : "Could not load the wall. Please try again." };
  }
  type Row = { id: string; name: string; kind: string; body: unknown; photo: string | null; status: string; created_at: string };
  const posts: ModPost[] = [];
  for (const r of (data ?? []) as Row[]) {
    const kind = r.kind as PostKind;
    const body = POST_KINDS.includes(kind) ? cleanBody(kind, r.body) : null;
    if (!body) continue;
    posts.push({
      id: r.id, name: r.name, kind, body,
      photo: r.photo && WALL_PATH_RE.test(r.photo) ? wallPhotoUrl(r.photo) : null,
      status: r.status === "pending" ? "pending" : r.status === "hidden" ? "hidden" : "live",
      at: r.created_at,
    });
  }
  return { ok: true, posts };
}

/** Puts a pin on the wall, takes it down, or deletes it (with its photo). */
export async function moderate(id: string, postId: string, action: "live" | "hidden" | "delete"): Promise<{ ok: boolean; error?: string }> {
  const acct = await currentAccount();
  if (!acct) return { ok: false, error: "You were signed out. Sign in again." };
  if (acct.blocked) return { ok: false, error: "Your account is on hold right now." };
  if (typeof id !== "string" || !UUID.test(id) || typeof postId !== "string" || !UUID.test(postId) || !["live", "hidden", "delete"].includes(action)) {
    return { ok: false, error: "Could not change that pin." };
  }
  const sb = serverClient();
  if (action === "delete") {
    const { data, error } = await sb.from("wall_posts").delete().eq("id", postId).eq("invite_id", id).select("photo");
    if (error || !data?.length) {
      if (error) console.error("moderate delete failed", error.code, error.message);
      return { ok: false, error: "Could not delete that pin. Refresh and try again." };
    }
    const photos = (data as { photo: string | null }[]).map((r) => r.photo).filter((p): p is string => !!p && WALL_PATH_RE.test(p));
    if (photos.length) await dropWallPhotos(sb, photos);
    return { ok: true };
  }
  const { data, error } = await sb.from("wall_posts").update({ status: action }).eq("id", postId).eq("invite_id", id).select("id");
  if (error || !data?.length) {
    if (error) console.error("moderate update failed", error.code, error.message);
    return { ok: false, error: "Could not change that pin. Refresh and try again." };
  }
  return { ok: true };
}
