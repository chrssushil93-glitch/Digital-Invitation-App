import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { noStoreFetch } from "@/lib/supabase/fetch";
import { EMAIL_RE } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * "Forgot password?": emails a link that signs the host in and opens Profile, where they set a new password.
 * The answer is the same whether or not the address has an account, so nobody can use it to look up accounts.
 */
export async function POST(request: Request) {
  let email = "";
  try {
    const body = (await request.json()) as { email?: unknown };
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    /* validated below */
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  }
  // Implicit flow, like the sign-in link: the emailed link works on any device, not only the one that asked.
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
    global: { fetch: noStoreFetch },
  });
  const origin = new URL(request.url).origin;
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/studio/profile` });
  if (error) {
    console.error("auth/reset:", error.code, error.status, error.message);
    if (error.status === 429 || error.code === "over_email_send_rate_limit")
      return NextResponse.json({ ok: false, error: "Too many emails were sent just now. Please wait a few minutes and try again." }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}
