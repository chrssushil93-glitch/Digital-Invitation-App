"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentAccount } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";

export type FormState = { ok: boolean; message: string } | null;

/** Saves the name shown on the host's home page and in the account menu. */
export async function updateProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const acct = await currentAccount();
  if (!acct) redirect("/login?next=/studio/profile");
  const name = String(fd.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const { error } = await serverClient().auth.updateUser({ data: { name } });
  if (error) {
    console.error("profile: update failed", error.code, error.message);
    return { ok: false, message: "Your name could not be saved. Please try again." };
  }
  revalidatePath("/studio", "layout");
  return { ok: true, message: name ? "Name saved" : "Name removed" };
}

/** Sets a new password (also how a host finishes "Forgot password?" after the emailed link signs them in). */
export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const acct = await currentAccount();
  if (!acct) redirect("/login?next=/studio/profile");
  const pw = String(fd.get("password") ?? "");
  const again = String(fd.get("confirm") ?? "");
  if (pw.length < 8) return { ok: false, message: "Use at least 8 characters." };
  if (pw.length > 72) return { ok: false, message: "Use 72 characters or fewer." };
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return { ok: false, message: "Use letters and at least one number." };
  if (pw !== again) return { ok: false, message: "The two passwords do not match." };
  const { error } = await serverClient().auth.updateUser({ password: pw });
  if (error) {
    console.error("profile: password change failed", error.code, error.message);
    if (error.code === "same_password") return { ok: false, message: "That is already your password. Choose a different one." };
    if (error.code === "weak_password") return { ok: false, message: "Choose a stronger password: longer, with letters and numbers." };
    if (error.code === "reauthentication_needed")
      return { ok: false, message: "For your safety, log out and sign in again (or use the emailed reset link) before changing your password." };
    return { ok: false, message: "Your password could not be changed. Please try again." };
  }
  return { ok: true, message: "Password changed. Use it the next time you sign in." };
}

/** Ends every session of this account (phones, laptops, the installed app), this one included. */
export async function signOutEverywhere(): Promise<void> {
  await serverClient().auth.signOut({ scope: "global" });
  cookies().delete("nm_next");
  redirect("/login?signedout=all");
}
