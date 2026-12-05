import type { SupabaseClient } from "@supabase/supabase-js";
import type { Invite } from "@/lib/studio";

export type InviteRow = Pick<
  Invite,
  "id" | "slug" | "n1" | "n2" | "occ" | "lang" | "date_text" | "time_text" | "venue" | "design" | "status" | "created_at" | "published_at"
> & { updated_at?: string | null };

export type InviteStats = {
  /** Different people (browsers) who opened the invitation. */
  opened: number;
  replies: number;
  /** Head count of everyone who said they are coming. */
  coming: number;
  yes: number;
  maybe: number;
  no: number;
  lastReplyAt: string | null;
};

export type Reply = {
  id: string;
  invite_id: string;
  name: string;
  resp: "yes" | "maybe" | "no";
  guests: number;
  note: string;
  created_at: string;
  updated_at: string;
};

const EMPTY: InviteStats = { opened: 0, replies: 0, coming: 0, yes: 0, maybe: 0, no: 0, lastReplyAt: null };

/**
 * The signed-in host's invitations (row level security keeps it to theirs), newest first, with
 * opens and replies counted per invitation. `withReplies` also returns the replies themselves.
 */
export async function loadStudio(sb: SupabaseClient, opts: { withReplies?: boolean } = {}) {
  const { data, error } = await sb
    .from("invites")
    .select("id,slug,n1,n2,occ,lang,date_text,time_text,venue,design,status,created_at,published_at")
    .order("created_at", { ascending: false });
  if (error) console.error("studio: invites query failed", error.code, error.message);
  const invites = (data ?? []) as InviteRow[];
  const stats = new Map<string, InviteStats>();
  invites.forEach((i) => stats.set(i.id, { ...EMPTY }));
  let replies: Reply[] = [];
  const views: { invite_id: string; visitor: string; created_at: string }[] = [];

  const ids = invites.map((i) => i.id);
  if (ids.length) {
    const [rs, vs] = await Promise.all([
      sb.from("rsvps").select("id,invite_id,name,resp,guests,note,created_at,updated_at").in("invite_id", ids).order("updated_at", { ascending: false }).limit(10000),
      sb.from("views").select("invite_id,visitor,created_at").in("invite_id", ids).limit(20000),
    ]);
    replies = (rs.data ?? []) as Reply[];
    const seen = new Map<string, Set<string>>();
    for (const v of (vs.data ?? []) as typeof views) {
      views.push(v);
      if (!seen.has(v.invite_id)) seen.set(v.invite_id, new Set());
      seen.get(v.invite_id)!.add(v.visitor);
    }
    seen.forEach((set, id) => {
      const s = stats.get(id);
      if (s) s.opened = set.size;
    });
    for (const r of replies) {
      const s = stats.get(r.invite_id);
      if (!s) continue;
      s.replies++;
      s[r.resp]++;
      if (r.resp === "yes") s.coming += r.guests;
      if (!s.lastReplyAt || r.updated_at > s.lastReplyAt) s.lastReplyAt = r.updated_at;
    }
  }
  return { invites, stats, replies: opts.withReplies ? replies : [], views, error };
}

/** Totals across all of a host's invitations. */
export function totals(stats: Map<string, InviteStats>) {
  const t = { ...EMPTY };
  stats.forEach((s) => {
    t.opened += s.opened;
    t.replies += s.replies;
    t.coming += s.coming;
    t.yes += s.yes;
    t.maybe += s.maybe;
    t.no += s.no;
  });
  return t;
}

/** Opens per day for the last `days` days (oldest first), counting each visitor once a day. */
export function opensByDay(views: { visitor: string; created_at: string }[], days = 14): { day: string; count: number }[] {
  const out: { day: string; count: number }[] = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const idx = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
    idx.set(d, out.length);
    out.push({ day: d, count: 0 });
  }
  const seen = new Set<string>();
  for (const v of views) {
    const d = v.created_at.slice(0, 10);
    const k = `${d}|${v.visitor}`;
    if (!idx.has(d) || seen.has(k)) continue;
    seen.add(k);
    out[idx.get(d)!].count++;
  }
  return out;
}

/** "2 hours ago", "yesterday", "12 Mar". */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}
