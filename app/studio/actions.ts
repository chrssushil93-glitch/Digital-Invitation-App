"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { serverClient } from "@/lib/supabase/server";
import { newSlug } from "@/lib/slug";
import { isSetupError } from "@/lib/studio";
import { currentAccount } from "@/lib/auth";
import { cats, designs } from "@/lib/designs";
import { getSettings, isFree, priceOf, visibleDesigns, type SiteSettings } from "@/lib/settings";
import { fontFor } from "@/lib/fonts";
import { asLang, type Lang } from "@/lib/langs";
import { cleanLayout, packLayout, photoPaths, type Layout } from "@/lib/layout";
import { dropUnused, dropWallPhotos, wallPhotos } from "@/lib/media";
import { cleanDetails, cleanEvents, detailProblems, packDetails, type Details } from "@/lib/details";
import { isStep } from "@/lib/steps";
import { AUDIO_BUCKET, expAudioPaths, expPaths, isClub } from "@/lib/club";

function str(fd: FormData, key: string, max: number): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

type DbError = { code?: string; message?: string; details?: string | null; hint?: string | null };

/** Before the Phase 3 database update the invitations table has no details column. */
const noDetailsColumn = (e: DbError | null) => !!e && (e.code === "PGRST204" || e.code === "42703") && /details/.test(e.message ?? "");

/** Logs a database error and returns the query string for the editor's error message. */
function dbFail(where: string, error: DbError): string {
  console.error(where, error.code, error.message, error.details, error.hint);
  // "dbcode", not "code": ?code= is how Supabase hands back a sign-in, and the middleware treats it so.
  return `error=${isSetupError(error) ? "setup" : "save"}&dbcode=${encodeURIComponent(error.code ?? "")}`;
}

/** Publishes a draft without payment when the admin has made its template free. */
async function goLiveFree(id: string, back: string): Promise<never> {
  const { error } = await serverClient().rpc("publish_free", { p_id: id });
  if (error) {
    console.error("publish_free failed", error.code, error.message);
    redirect(`${back}?error=${error.code === "P0001" ? "price" : "save"}`);
  }
  redirect(`${back}?published=1`);
}

/** The invitation's functions: replaced as a whole, in order, through a database function that checks ownership. */
async function saveEvents(sb: ReturnType<typeof serverClient>, id: string, fd: FormData, lang: Lang): Promise<DbError | null> {
  // An editor from before functions existed sends no list: leave them as they are.
  if (fd.get("events") === null) return null;
  const events = cleanEvents(String(fd.get("events") ?? "").slice(0, 40000), lang).map(({ id: eid, ...e }) => ({ ...e, id: eid || undefined }));
  const { error } = await sb.rpc("save_invite_events", { p_invite: id, p_events: events });
  // Before the Phase 3 database update there is nowhere to keep them; nothing is lost while there are none.
  if (error && isSetupError(error) && events.length === 0) return null;
  return error;
}

/**
 * Keeps a copy of the invitation as it now is in its history (invite_versions, 30 at most). With minGap
 * (seconds) no copy is made when the newest is younger, so autosaving keeps one per stretch of editing.
 * Best effort: a save never fails because its copy could not be kept.
 */
async function snapshot(sb: ReturnType<typeof serverClient>, id: string, label: string, minGap = 0): Promise<void> {
  const { error } = await sb.rpc("invite_snapshot", { p_id: id, p_label: label, p_min_gap: minGap });
  if (error && !isSetupError(error)) console.error("invite_snapshot failed", error.code, error.message);
}

type Fields = {
  n1: string; n2: string; occ: string; lang: Lang; date_text: string; time_text: string; venue: string; msg: string;
  design: string; font: string; layout: ReturnType<typeof packLayout>; details: Partial<Details>;
};

/**
 * Everything the editor sends, checked and trimmed for the database; or why it cannot be saved: no name,
 * or a map link or phone number that cannot be right.
 */
function readFields(fd: FormData, owner: string, s: SiteSettings): { problem: "name" | "details" } | { fields: Fields; layout: Layout } {
  const n1 = str(fd, "n1", 80);
  if (!n1) return { problem: "name" };
  const rawDetails = {
    hosts: str(fd, "d_hosts", 400), date: str(fd, "d_date", 10), time: str(fd, "d_time", 5), address: str(fd, "d_address", 600),
    map: str(fd, "d_map", 400), dress: str(fd, "d_dress", 300), rsvp_by: str(fd, "d_rsvp_by", 10),
    contact_name: str(fd, "d_contact_name", 200), contact_phone: str(fd, "d_contact_phone", 40),
  };
  if (Object.keys(detailProblems(rawDetails)).length) return { problem: "details" };
  const occ = str(fd, "occ", 20);
  // One of the thirteen codes (es-MX is five letters); anything else reads as English, as it always has.
  const lang = asLang(str(fd, "lang", 8));
  const design = str(fd, "design", 60);
  // The host's arrangement of the card; photos only from their own folder of the bucket.
  const layout = cleanLayout(String(fd.get("layout") ?? "").slice(0, 60000), owner);
  return {
    layout,
    fields: {
      n1,
      n2: str(fd, "n2", 80),
      occ: cats.some((c) => c.id === occ) ? occ : "wedding",
      lang,
      date_text: str(fd, "date_text", 60),
      time_text: str(fd, "time_text", 40),
      venue: str(fd, "venue", 160),
      msg: str(fd, "msg", 500),
      design: designs.some((d) => d.n === design) ? design : visibleDesigns(s)[0]?.n ?? designs[0].n,
      font: fontFor(lang, str(fd, "font", 40))?.id ?? "",
      layout: packLayout(layout),
      details: packDetails(cleanDetails(rawDetails)),
    },
  };
}

/** Writes the fields to an invitation (without the details column before the Phase 3 database update). */
async function writeInvite(sb: ReturnType<typeof serverClient>, id: string, fields: Fields, onlyDraft = false) {
  const { details: _d, ...withoutDetails } = fields;
  const run = (f: Partial<Fields>) => {
    const q = sb.from("invites").update(f).eq("id", id);
    return (onlyDraft ? q.eq("status", "draft") : q).select("id");
  };
  let { data, error } = await run(fields);
  if (noDetailsColumn(error)) ({ data, error } = await run(withoutDetails));
  return { written: (data ?? []).length > 0, error };
}

/**
 * Saves the editor. New invitations are drafts; guests can open them only after payment.
 * With intent "pay" the host goes straight on to Razorpay checkout, or live at once when
 * the template is free.
 */
async function save(fd: FormData, intent: "draft" | "pay"): Promise<void> {
  const acct = await currentAccount();
  // The step the host saved from: the editor comes back to it.
  const stepIn = str(fd, "step", 12);
  const step = isStep(stepIn) ? stepIn : "";
  if (!acct) {
    // The editor keeps the draft in the browser; after logging in the host returns to it, at the same step.
    cookies().set("nm_next", `/studio/new${step ? `?step=${step}` : ""}`, { path: "/", maxAge: 60 * 60 * 24, sameSite: "lax", httpOnly: true, secure: true });
    redirect("/login?next=save");
  }

  const id = str(fd, "id", 40);
  // Saved from a live invitation's edit view: come back to it, not to sharing and replies.
  const back = `/studio/${id || "new"}?${str(fd, "view", 8) === "edit" ? "view=edit&" : ""}${step ? `step=${step}&` : ""}`;
  if (acct.blocked) redirect(`${back}error=hold`);
  const s = await getSettings();
  const read = readFields(fd, acct.userId, s);
  // No name, or a map link or a phone number that cannot be right: back to the details, with the reason.
  if ("problem" in read) redirect(`${back.replace(/step=[a-z]+&/, "")}step=details&error=${read.problem}`);
  const { fields, layout } = read;
  const { details: _d, ...withoutDetails } = fields;
  const sb = serverClient();

  if (id && id !== "new") {
    // Row level security limits this to the host's own invitation.
    const { data: cur, error: readErr } = await sb.from("invites").select("status,paid_amount,design,layout").eq("id", id).maybeSingle();
    if (readErr) redirect(`${back}${dbFail("saveInvite read failed", readErr)}`);
    if (!cur) redirect("/studio/invitations");
    // The Midnight Club is edited in its own dashboard: the card editor neither saves over one nor makes one.
    if (isClub(cur.design)) redirect(`/studio/${id}`);
    if (isClub(fields.design)) redirect(`${back}error=design`);
    if (!visibleDesigns(s, cur.design).some((d) => d.n === fields.design)) redirect(`${back}error=design`);
    const live = cur.status === "published";
    // After paying, the host can switch to any template that costs the same or less.
    if (live && cur.paid_amount != null && priceOf(s, fields.design) > cur.paid_amount) redirect(`${back}error=design`);

    const { error } = await writeInvite(sb, id, fields);
    if (error) redirect(`${back}${dbFail("saveInvite update failed", error)}`);
    const evErr = await saveEvents(sb, id, fd, fields.lang);
    if (evErr) redirect(`${back}${dbFail("saveInvite events failed", evErr)}`);
    await snapshot(sb, id, "Saved");
    // Photos the host took off the card: their files go, unless another of their invitations uses them.
    const kept = new Set(photoPaths(layout));
    await dropUnused(sb, acct.userId, photoPaths(cleanLayout(cur.layout)).filter((p) => !kept.has(p)));
    if (intent === "pay" && cur.status === "draft") {
      if (isFree(s, fields.design)) await goLiveFree(id, `/studio/${id}`);
      redirect(`/studio/${id}?step=publish&pay=1`);
    }
    redirect(`${back}saved=1`);
  }

  if (!s.acceptingNew && !acct.admin) redirect("/studio/new?error=closed");
  if (isClub(fields.design)) redirect("/create/club");
  if (!visibleDesigns(s).some((d) => d.n === fields.design)) redirect(`/studio/new?step=template&error=design`);
  for (let i = 0; i < 4; i++) {
    let { data, error } = await sb.from("invites").insert({ ...fields, owner: acct.userId, slug: newSlug() }).select("id").single();
    if (noDetailsColumn(error)) ({ data, error } = await sb.from("invites").insert({ ...withoutDetails, owner: acct.userId, slug: newSlug() }).select("id").single());
    if (data) {
      // Saved: its functions next. If they cannot be saved the invitation still is, and says why.
      const evErr = await saveEvents(sb, data.id, fd, fields.lang);
      if (evErr) redirect(`/studio/${data.id}?step=details&${dbFail("saveInvite events failed", evErr)}`);
      await snapshot(sb, data.id, "Saved");
      if (intent === "pay" && isFree(s, fields.design)) await goLiveFree(data.id, `/studio/${data.id}`);
      redirect(`/studio/${data.id}?${intent === "pay" ? "step=publish&pay=1" : `saved=1${step ? `&step=${step}` : ""}`}`);
    }
    if (error && error.code !== "23505") redirect(`/studio/new?${step ? `step=${step}&` : ""}${dbFail("saveInvite insert failed", error)}`);
  }
  redirect("/studio/new?error=save");
}

export async function saveDraft(fd: FormData): Promise<void> {
  await save(fd, "draft");
}

export async function saveAndPay(fd: FormData): Promise<void> {
  await save(fd, "pay");
}

/** "Publish for free" on the invitation page. */
export async function publishFree(fd: FormData): Promise<void> {
  const acct = await currentAccount();
  if (!acct) redirect("/login");
  const id = str(fd, "id", 40);
  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/studio/invitations");
  if (acct.blocked) redirect(`/studio/${id}?error=hold`);
  await goLiveFree(id, `/studio/${id}`);
}

export async function deleteInvite(fd: FormData): Promise<void> {
  const sb = serverClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  const id = str(fd, "id", 40);
  // Orders for it stay in the admin's history: they keep the title and email copied in at checkout.
  if (id) {
    // Its photos go with it: those on the card and those only the copies in its history still use
    // (the copies are deleted with it), unless another of the host's invitations uses them.
    // A Midnight Club's own pictures (backdrop, logo, photos) and sounds go the same way. Before the club's database
    // update there is no experience column to read.
    const readRow = async () => {
      const r = await sb.from("invites").select("layout,experience").eq("id", id).maybeSingle();
      return r.error && isSetupError(r.error) ? sb.from("invites").select("layout").eq("id", id).maybeSingle() : r;
    };
    const [{ data: row }, { data: kept }] = await Promise.all([
      readRow() as Promise<{ data: { layout: unknown; experience?: unknown } | null }>,
      sb.from("invite_versions").select("data").eq("invite_id", id).limit(30),
    ]);
    // Photos guests pinned to its wall go too; they are listed while it is still there to show them.
    const wall = row ? await wallPhotos(sb, id) : [];
    const { error } = await sb.from("invites").delete().eq("id", id);
    if (!error && row) {
      const copies = (kept ?? []).map((v: { data?: { layout?: unknown } | null }) => v.data?.layout);
      const paths = [...[row.layout, ...copies].flatMap((l) => photoPaths(cleanLayout(l))), ...expPaths(row.experience)];
      await Promise.all([
        dropUnused(sb, user.id, Array.from(new Set(paths))),
        dropUnused(sb, user.id, expAudioPaths(row.experience), AUDIO_BUCKET),
        dropWallPhotos(sb, wall),
      ]);
    }
  }
  redirect("/studio/invitations?deleted=1");
}

export async function signOut(): Promise<void> {
  await serverClient().auth.signOut();
  cookies().delete("nm_next");
  redirect("/");
}

// ---------------------------------------------------------------- autosave and history

export type AutoSaveResult = { ok: true; at: string } | { ok: false; reason: "signin" | "hold" | "name" | "details" | "design" | "live" | "gone" | "save" };

/**
 * Saves a draft in the background while the host works on it (EditStateProvider calls it a few seconds
 * after the last change). Only drafts: a live invitation changes for guests only when the host saves it.
 * The same checks as saving by hand; at most one copy in the history per ten minutes of editing.
 */
export async function autosaveDraft(fd: FormData): Promise<AutoSaveResult> {
  const acct = await currentAccount();
  if (!acct) return { ok: false, reason: "signin" };
  if (acct.blocked) return { ok: false, reason: "hold" };
  const id = str(fd, "id", 40);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, reason: "gone" };
  const s = await getSettings();
  const read = readFields(fd, acct.userId, s);
  if ("problem" in read) return { ok: false, reason: read.problem };
  const sb = serverClient();
  const { data: cur, error: readErr } = await sb.from("invites").select("status,design").eq("id", id).maybeSingle();
  if (readErr) {
    console.error("autosave read failed", readErr.code, readErr.message);
    return { ok: false, reason: "save" };
  }
  if (!cur) return { ok: false, reason: "gone" };
  if (cur.status !== "draft") return { ok: false, reason: "live" };
  if (isClub(cur.design) || isClub(read.fields.design)) return { ok: false, reason: "design" };
  if (!visibleDesigns(s, cur.design).some((d) => d.n === read.fields.design)) return { ok: false, reason: "design" };
  // Only while it is still a draft: paid for in the meantime, it waits for the host to save it.
  const { written, error } = await writeInvite(sb, id, read.fields, true);
  if (error) {
    console.error("autosave update failed", error.code, error.message);
    return { ok: false, reason: "save" };
  }
  if (!written) return { ok: false, reason: "live" };
  const evErr = await saveEvents(sb, id, fd, read.fields.lang);
  if (evErr) {
    console.error("autosave events failed", evErr.code, evErr.message);
    return { ok: false, reason: "save" };
  }
  await snapshot(sb, id, "Autosaved", 600);
  return { ok: true, at: new Date().toISOString() };
}

export type HistoryItem = { id: string; label: string; at: string; n1: string; n2: string; design: string; events: number };
export type HistoryResult = { ok: true; items: HistoryItem[] } | { ok: false; reason: "signin" | "setup" | "fail" };

/** The copies kept of an invitation, newest first (the editor's History panel). */
export async function versionHistory(id: string): Promise<HistoryResult> {
  const acct = await currentAccount();
  if (!acct) return { ok: false, reason: "signin" };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, reason: "fail" };
  const { data, error } = await serverClient().rpc("invite_history", { p_invite: id });
  if (error) {
    if (isSetupError(error)) return { ok: false, reason: "setup" };
    console.error("invite_history failed", error.code, error.message);
    return { ok: false, reason: "fail" };
  }
  const items = (Array.isArray(data) ? data : []).map((v: Record<string, unknown>) => ({
    id: String(v.id ?? ""), label: String(v.label ?? ""), at: String(v.at ?? ""), n1: String(v.n1 ?? ""), n2: String(v.n2 ?? ""),
    design: String(v.design ?? ""), events: Number(v.events ?? 0) || 0,
  }));
  return { ok: true, items };
}

/**
 * Puts an invitation back the way a copy in its history has it: text, template, design layer, details and
 * functions. What it was just before is kept in the history first, so a restore can be undone the same way.
 * A live invitation changes for guests at once, and only to a template its payment covers.
 */
export async function restoreVersion(fd: FormData): Promise<void> {
  const acct = await currentAccount();
  if (!acct) redirect("/login");
  const id = str(fd, "id", 40);
  const vid = str(fd, "version", 40);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(vid)) redirect("/studio/invitations");
  const view = str(fd, "view", 8) === "edit" ? "view=edit&" : "";
  const back = `/studio/${id}?${view}`;
  if (acct.blocked) redirect(`${back}error=hold`);
  const sb = serverClient();
  const [{ data: cur, error: curErr }, { data: ver, error: verErr }] = await Promise.all([
    sb.from("invites").select("status,paid_amount,design").eq("id", id).maybeSingle(),
    sb.from("invite_versions").select("data").eq("id", vid).eq("invite_id", id).maybeSingle(),
  ]);
  if (curErr || verErr) redirect(`${back}${dbFail("restoreVersion read failed", (curErr ?? verErr)!)}`);
  if (!cur) redirect("/studio/invitations");
  if (!ver) redirect(`${back}error=version`);
  // A Midnight Club keeps no copies in this history; nothing is restored over its dashboard's settings.
  if (isClub(cur.design)) redirect(`/studio/${id}`);
  const s = await getSettings();
  const d = (ver.data && typeof ver.data === "object" ? ver.data : {}) as Record<string, unknown>;
  // The copy goes through the same checks as the editor's form.
  const fd2 = new FormData();
  for (const k of ["n1", "n2", "occ", "lang", "date_text", "time_text", "venue", "msg", "design", "font"]) fd2.set(k, String(d[k] ?? ""));
  fd2.set("layout", JSON.stringify(d.layout ?? {}));
  const det = cleanDetails(d.details);
  for (const [k, v] of Object.entries(det)) fd2.set(`d_${k}`, v);
  fd2.set("events", JSON.stringify(Array.isArray(d.events) ? d.events : []));
  const read = readFields(fd2, acct.userId, s);
  if ("problem" in read) redirect(`${back}error=version`);
  const { fields } = read;
  if (isClub(fields.design) || !visibleDesigns(s, cur.design).some((x) => x.n === fields.design)) redirect(`${back}error=design`);
  if (cur.status === "published" && cur.paid_amount != null && priceOf(s, fields.design) > cur.paid_amount) redirect(`${back}error=design`);

  await snapshot(sb, id, "Before restoring");
  const { error } = await writeInvite(sb, id, fields);
  if (error) redirect(`${back}${dbFail("restoreVersion update failed", error)}`);
  const evErr = await saveEvents(sb, id, fd2, fields.lang);
  if (evErr) redirect(`${back}${dbFail("restoreVersion events failed", evErr)}`);
  await snapshot(sb, id, "Restored");
  // A new value each time: the editor starts afresh from what was restored (see the page's key).
  redirect(`${back}restored=${Date.now().toString(36)}&step=publish`);
}
