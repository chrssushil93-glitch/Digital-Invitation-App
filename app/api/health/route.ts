import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { noStoreFetch } from "@/lib/supabase/fetch";
import { paymentsKeyState, savedGateway } from "@/lib/paymentsDb";
import { envGateway, openSaved, type Gateway } from "@/lib/gateway";
import { secretboxState } from "@/lib/secretbox";

export const dynamic = "force-dynamic";

/** Reports whether the database and payment setup are complete. No data or secret values are returned. */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ supabase_env: "missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY" });

  const fmt = (e: { code?: string; message?: string } | null) => (e ? `${e.code}: ${e.message} -> run supabase/setup.sql` : "ok");
  const sb = createClient(url, key, { auth: { persistSession: false }, global: { fetch: noStoreFetch } });
  // Plain GETs: supabase-js turns the empty 404 of a HEAD request for a missing table into "no error".
  // Guests are not allowed to read these tables, so "permission denied" means the table exists and is locked: good.
  const table = async (t: string) => {
    const e = (await sb.from(t).select("id").limit(1)).error;
    return e && e.code === "42501" ? "ok" : fmt(e);
  };

  const pk = await paymentsKeyState();
  // The same choice payments make (lib/gateway.ts), told in words: saved keys first, then the environment's.
  const saved = await savedGateway();
  let gw: Gateway | null = null;
  let keys = "missing: add them in Admin -> Payment gateway";
  if ("failed" in saved) keys = pk === "unlinked" ? "unknown until the payments key is linked" : "could not be read from the database";
  else if (saved.row) {
    gw = openSaved(saved.row);
    keys = gw ? `ok (saved in the admin, ${gw.mode} mode)` : "saved but cannot be opened: SETTINGS_ENCRYPTION_KEY is missing or was changed";
  } else if ((gw = envGateway())) keys = `ok (Vercel environment, ${gw.mode} mode)`;
  const enc = secretboxState();
  return NextResponse.json({
    invites: await table("invites"),
    rsvps: await table("rsvps"),
    views: await table("views"),
    guest_functions: fmt((await sb.rpc("get_public_invite", { p_slug: "health-check" })).error),
    site_settings: fmt((await sb.from("site_settings").select("id").limit(1)).error),
    payments_key: {
      ok: "ok",
      missing: "missing PAYMENTS_DB_SECRET (any random text of 32+ characters) in Vercel",
      unlinked: "not linked yet: Admin -> Payment gateway -> Connect payments",
      setup: "database not updated -> run supabase/setup.sql",
    }[pk],
    razorpay_keys: keys,
    razorpay_webhook: gw ? (gw.webhookSecret ? "ok" : "not set (optional, recommended)") : "-",
    settings_encryption_key: enc === "ok" ? "ok" : enc === "short" ? "too short: SETTINGS_ENCRYPTION_KEY needs 32+ characters" : "missing SETTINGS_ENCRYPTION_KEY (needed to save Razorpay keys in the admin)",
  });
}
