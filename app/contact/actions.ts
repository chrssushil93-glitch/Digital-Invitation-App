"use server";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { EMAIL_RE } from "@/lib/auth";
import { isSetupError } from "@/lib/studio";

const str = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
const TOPICS = ["invitation", "payment", "feedback", "business", "other"];

/** Saves a message from the contact form; the admin reads it in Admin → Messages. */
export async function sendMessage(fd: FormData): Promise<void> {
  // A field people never see: bots fill it in. Pretend it worked and keep nothing.
  if (str(fd, "company", 100)) redirect("/contact?sent=1");
  const name = str(fd, "name", 80);
  const email = str(fd, "email", 254).toLowerCase();
  const message = str(fd, "message", 2000);
  const topic = TOPICS.includes(str(fd, "topic", 20)) ? str(fd, "topic", 20) : "other";
  if (!name || !EMAIL_RE.test(email) || !message) redirect("/contact?err=invalid");

  const { data, error } = await serverClient().rpc("submit_contact", {
    p_name: name, p_email: email, p_phone: str(fd, "phone", 30), p_topic: topic, p_message: message,
  });
  if (error) {
    console.error("contact: submit_contact failed", error.code, error.message);
    redirect(isSetupError(error) ? "/contact?err=setup" : "/contact?err=failed");
  }
  if (data === "busy") redirect("/contact?err=busy");
  if (data !== "ok") redirect("/contact?err=invalid");
  redirect("/contact?sent=1");
}
