import { headers } from "next/headers";
import { isClub } from "./club";

export type Invite = {
  id: string; slug: string; n1: string; n2: string; occ: string; lang: string;
  date_text: string; time_text: string; venue: string; msg: string; design: string; font?: string; layout?: unknown;
  /** Structured details (lib/details.ts); absent before the Phase 3 database update. */
  details?: unknown;
  status: "draft" | "published" | "suspended"; paid_amount: number | null; published_at: string | null; created_at: string;
  publish_source?: string | null; offline_reason?: string | null;
};

/** Errors that mean supabase/setup.sql has not been run (fully) on this database. */
export function isSetupError(e: { code?: string } | null | undefined): boolean {
  return Boolean(e?.code && ["PGRST205", "PGRST204", "PGRST202", "42P01", "42703", "42883"].includes(e.code));
}

/** Public address of the site, for guest links. */
export function siteOrigin(): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, "");
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * How the studio names an invitation: by its names ("Asha & Rohan"). A Midnight Club invitation keeps the
 * host's own project name in n2 (guests never get it): by that, or by the party's title without one.
 */
export function inviteTitle(i: { n1: string; n2: string; design?: string | null }): string {
  if (isClub(i.design)) return i.n2 || i.n1;
  return i.n2 ? `${i.n1} & ${i.n2}` : i.n1;
}
