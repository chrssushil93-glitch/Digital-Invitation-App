"use server";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { currentAccount } from "@/lib/auth";
import { categories } from "@/lib/designs";
import { isSetupError } from "@/lib/studio";

const str = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);

/** Saves the signed-in host's review. It appears on /reviews once an admin approves it. */
export async function submitReview(fd: FormData): Promise<void> {
  const acct = await currentAccount();
  if (!acct) redirect("/login?next=/reviews");
  const name = str(fd, "name", 60);
  const body = str(fd, "body", 800);
  const rating = Math.round(Number(fd.get("rating")));
  const occ = str(fd, "occasion", 20);
  const occasion = categories.some((c) => c.id === occ) ? occ : "";
  if (!name || !(rating >= 1 && rating <= 5) || body.length < 10) redirect("/reviews?err=invalid#write");

  const { data, error } = await serverClient().rpc("submit_review", { p_name: name, p_occasion: occasion, p_rating: rating, p_body: body });
  if (error) {
    console.error("reviews: submit_review failed", error.code, error.message);
    redirect(isSetupError(error) ? "/reviews?err=setup#write" : "/reviews?err=failed#write");
  }
  if (data === "signin") redirect("/login?next=/reviews");
  if (data === "blocked") redirect("/reviews?err=blocked#write");
  if (data !== "ok") redirect("/reviews?err=invalid#write");
  redirect("/reviews?sent=1#write");
}
