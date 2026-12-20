import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { noStoreFetch } from "@/lib/supabase/fetch";
import { draftReturn } from "@/lib/steps";

// Keeps the host's Supabase session fresh on studio, creation, preview and auth routes.
export async function middleware(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const p = request.nextUrl.pathname;
  // Supabase sign-in codes are UUIDs; anything else named "code" is not ours to exchange.
  const authCode = /^[0-9a-f-]{36}$/i.test(q.get("code") ?? "");
  if (!p.startsWith("/auth/") && (authCode || (q.has("token_hash") && q.has("type")))) {
    const to = request.nextUrl.clone();
    to.pathname = "/auth/callback";
    return NextResponse.redirect(to);
  }
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    global: { fetch: noStoreFetch },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list: { name: string; value: string; options: CookieOptions }[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const back = draftReturn(request.cookies.get("nm_next")?.value);
  // Signed in by email link or Google (which land on /studio): back to the kept draft.
  if (user && back && p === "/studio") {
    const to = new URL(back, request.nextUrl.origin);
    const r = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    r.cookies.delete("nm_next");
    return r;
  }
  // Back at the draft by any way (the password form goes straight there): the note has done its job.
  if (user && request.cookies.has("nm_next") && p === "/studio/new") response.cookies.delete("nm_next");
  return response;
}

export const config = { matcher: ["/", "/create", "/create/:path*", "/studio/:path*", "/preview/:path*", "/login", "/auth/:path*"] };
