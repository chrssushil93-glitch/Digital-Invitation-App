"use server";
import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { adminCall, requireAdmin, type CustomerDetail, type InviteDetail } from "@/lib/admin";
import { AUDIO_BUCKET, CLUB, expAudioPaths, expPaths } from "@/lib/club";
import { BUCKET, cleanLayout, photoPaths } from "@/lib/layout";
import { dropFiles, dropFolder, dropWallPhotos, wallPhotos } from "@/lib/media";
import { cats, designs } from "@/lib/designs";
import { fontFor } from "@/lib/fonts";
import { asLang } from "@/lib/langs";
import { checkKeys, orderPayments } from "@/lib/razorpay";
import { paymentsDbConfigured, paymentsKeyHash } from "@/lib/paymentsDb";
import { adminGateway, envGateway, KEY_ID, keysInUse, sealKeySecret, sealWebhookSecret } from "@/lib/gateway";
import { secretboxState } from "@/lib/secretbox";
import { getSettings, MAX_PRICE, normalizeSettings, SETTINGS_TAG } from "@/lib/settings";

const str = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);

/** Where to come back to: only admin pages. */
function backOf(fd: FormData): string {
  const b = str(fd, "back", 300);
  return /^\/admin(\/[\w-]+)*(\?[\w=&%.-]*)?$/.test(b) ? b : "/admin";
}

function withMsg(back: string, key: "ok" | "err", value: string): string {
  const u = new URL(back, "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("err");
  u.searchParams.set(key, value);
  return u.pathname + u.search;
}

/**
 * Runs one admin database function, then returns to the page with a message. `after` runs only when
 * it worked (removing photo files, say); its failure is logged, not shown.
 */
async function run(back: string, fn: string, args: Record<string, unknown>, ok: string, then?: string, after?: () => Promise<void>): Promise<never> {
  await requireAdmin();
  const { error } = await serverClient().rpc(fn, args);
  if (error) {
    console.error(`admin ${fn} failed`, error.code, error.message);
    redirect(withMsg(back, "err", error.message || "That did not work. Please try again."));
  }
  if (after) await after().catch((e) => console.error(`admin ${fn}: tidying up failed`, e));
  redirect(withMsg(then ?? back, "ok", ok));
}

/**
 * The files of the photos on an invitation's card and on the copies in its history (empty if it cannot
 * be read). Before the Phase 3 database update there is no history: the card alone.
 */
async function cardPhotos(id: string): Promise<string[]> {
  const all = await adminCall<unknown[] | null>("admin_invite_layouts", { p_id: id }).catch(() => null);
  if (Array.isArray(all)) return Array.from(new Set(all.flatMap((l) => photoPaths(cleanLayout(l)))));
  const d = await adminCall<InviteDetail | null>("admin_invite", { p_id: id }).catch(() => null);
  return d ? photoPaths(cleanLayout(d.invite.layout)) : [];
}

async function removeFiles(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await serverClient().storage.from(BUCKET).remove(paths);
  if (error) console.error("admin: removing photo files failed", error.message);
}

const UUID = /^[0-9a-f-]{36}$/i;
const GATEWAY = "/admin/gateway";

// ---------------------------------------------------------------- invitations

export async function inviteAction(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  const action = str(fd, "action", 20);
  if (!UUID.test(id) || !["publish", "suspend", "restore", "draft"].includes(action)) redirect("/admin/invitations");
  await run(backOf(fd), "admin_invite_action", { p_id: id, p_action: action, p_reason: str(fd, "reason", 300) },
    action === "publish" ? "published" : action);
}

export async function updateInvite(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) redirect("/admin/invitations");
  const occ = str(fd, "occ", 20);
  const lang = asLang(str(fd, "lang", 8));
  const design = str(fd, "design", 60);
  const n1 = str(fd, "n1", 80);
  if (!n1) redirect(withMsg(backOf(fd), "err", "The first name cannot be empty."));
  const fields = {
    n1, n2: str(fd, "n2", 80), date_text: str(fd, "date_text", 60), time_text: str(fd, "time_text", 40),
    venue: str(fd, "venue", 160), msg: str(fd, "msg", 500),
    occ: cats.some((c) => c.id === occ) ? occ : "wedding",
    lang,
    font: fontFor(lang, str(fd, "font", 40))?.id ?? "",
    ...(designs.some((d) => d.n === design) ? { design } : {}),
  };
  // Taking the host's photos off the card (a photo that breaks the rules): their files go too.
  const clear = str(fd, "clear_photos", 1) === "1";
  const paths = clear ? await cardPhotos(id) : [];
  await run(backOf(fd), "admin_update_invite", { p_id: id, p_fields: clear ? { ...fields, clear_photos: true } : fields }, "edited",
    undefined, () => removeFiles(paths));
}

export async function deleteInviteAdmin(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) redirect("/admin/invitations");
  const paths = await cardPhotos(id);
  const wall = await wallPhotos(serverClient(), id);
  // A Midnight Club's own pictures and sounds (its settings are in the invitation's row) go with it too.
  const d = await adminCall<InviteDetail | null>("admin_invite", { p_id: id }).catch(() => null);
  const exp = (d?.invite as { experience?: unknown } | undefined)?.experience;
  await run(backOf(fd), "admin_delete_invite", { p_id: id }, "deleted", "/admin/invitations",
    async () => {
      await Promise.all([
        removeFiles(Array.from(new Set([...paths, ...expPaths(exp)]))),
        dropFiles(serverClient(), expAudioPaths(exp), AUDIO_BUCKET),
        dropWallPhotos(serverClient(), wall),
      ]);
    });
}

// ---------------------------------------------------------------- customers

export async function customerHold(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) redirect("/admin/customers");
  const hold = str(fd, "hold", 5) === "1";
  await run(backOf(fd), "admin_set_blocked", { p_user: id, p_blocked: hold, p_reason: str(fd, "reason", 300) }, hold ? "hold" : "release");
}

export async function customerRole(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) redirect("/admin/customers");
  const admin = str(fd, "admin", 5) === "1";
  await run(backOf(fd), "admin_set_role", { p_user: id, p_admin: admin }, admin ? "admin_add" : "admin_remove");
}

export async function addAdminByEmail(fd: FormData): Promise<void> {
  await requireAdmin();
  const back = backOf(fd);
  const email = str(fd, "email", 254);
  const { data, error } = await serverClient().rpc("admin_user_id", { p_email: email });
  if (error) redirect(withMsg(back, "err", error.message));
  if (!data) redirect(withMsg(back, "err", "No account uses that email yet. Ask them to sign up on the site first."));
  await run(back, "admin_set_role", { p_user: data, p_admin: true }, "admin_add");
}

export async function deleteCustomer(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  if (!UUID.test(id)) redirect("/admin/customers");
  // The photos guests pinned to the customer's Midnight Club walls, listed while the walls still exist.
  const c = await adminCall<CustomerDetail | null>("admin_customer", { p_user: id }).catch(() => null);
  const clubs = (c?.invites ?? []).filter((i) => i.design === CLUB).map((i) => i.id);
  const wall = (await Promise.all(clubs.map((i) => wallPhotos(serverClient(), i)))).flat();
  await run(backOf(fd), "admin_delete_customer", { p_user: id, p_confirm: str(fd, "confirm", 254) }, "deleted", "/admin/customers",
    async () => { await Promise.all([dropFolder(serverClient(), id), dropWallPhotos(serverClient(), wall)]); });
}

// ---------------------------------------------------------------- orders

export async function orderAction(fd: FormData): Promise<void> {
  const order = str(fd, "order", 80);
  const action = str(fd, "action", 20);
  if (!order || !["paid", "refunded"].includes(action)) redirect("/admin/orders");
  await run(backOf(fd), "admin_payment_action", {
    p_order_id: order, p_action: action, p_payment_id: str(fd, "payment_id", 80) || null,
    p_note: str(fd, "note", 300), p_unpublish: str(fd, "unpublish", 5) === "on",
  }, action);
}

/** Asks Razorpay whether an unpaid order was in fact paid (for when the webhook or the browser missed it). */
export async function checkRazorpay(fd: FormData): Promise<void> {
  await requireAdmin();
  const back = backOf(fd);
  const order = str(fd, "order", 80);
  const gw = keysInUse(await adminGateway());
  if (!gw) redirect(withMsg(back, "err", "There are no usable Razorpay keys (Admin → Payment gateway), so the order cannot be checked."));
  let items: Awaited<ReturnType<typeof orderPayments>> = [];
  let failure = "";
  try {
    items = await orderPayments(gw, order);
  } catch (e) {
    failure = e instanceof Error ? e.message : "Razorpay could not be reached.";
  }
  if (failure) redirect(withMsg(back, "err", `Razorpay: ${failure}`));
  const captured = items.find((p) => p.status === "captured");
  if (captured) {
    await run(back, "admin_payment_action", {
      p_order_id: order, p_action: "paid", p_payment_id: captured.id, p_note: "Confirmed with Razorpay", p_unpublish: false,
    }, "rzp_paid");
  }
  redirect(withMsg(back, "ok", items.some((p) => p.status === "authorized") ? "rzp_auth" : "rzp_none"));
}

// ---------------------------------------------------------------- settings

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

export async function saveSettings(fd: FormData): Promise<void> {
  await requireAdmin();
  const back = "/admin/settings";
  const current = await getSettings();

  const prices: Record<string, number> = {};
  for (const d of designs) {
    const raw = str(fd, `price:${d.n}`, 10);
    if (raw === "") continue;
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n) || n < 0 || n > MAX_PRICE) redirect(withMsg(back, "err", `Price for ${d.n} must be between 0 and ${MAX_PRICE}.`));
    if (n !== d.p) prices[d.n] = n;
  }
  const hiddenDesigns = designs.filter((d) => fd.get(`show:${d.n}`) !== "on").map((d) => d.n);
  if (hiddenDesigns.length === designs.length) redirect(withMsg(back, "err", "Keep at least one template visible."));

  let logoVersion = current.logoVersion;
  const sb = serverClient();
  if (fd.get("removeLogo") === "on") {
    const { error } = await sb.rpc("admin_delete_asset", { p_name: "logo" });
    if (error) redirect(withMsg(back, "err", error.message));
    logoVersion = 0;
  } else {
    const file = fd.get("logo");
    if (file && typeof file === "object" && "size" in file && file.size > 0) {
      if (!LOGO_TYPES.includes(file.type)) redirect(withMsg(back, "err", "The logo must be a PNG, JPG, WebP or SVG image."));
      if (file.size > 1024 * 1024) redirect(withMsg(back, "err", "The logo must be smaller than 1 MB."));
      const b64 = Buffer.from(await file.arrayBuffer()).toString("base64");
      const { data, error } = await sb.rpc("admin_save_asset", { p_name: "logo", p_mime: file.type, p_b64: b64 });
      if (error) redirect(withMsg(back, "err", error.message));
      logoVersion = Number(data) || Math.floor(Date.now() / 1000);
    }
  }

  const next = normalizeSettings({
    siteName: str(fd, "siteName", 40),
    heroTitle: str(fd, "heroTitle", 120),
    heroText: str(fd, "heroText", 400),
    metaDescription: str(fd, "metaDescription", 200),
    bannerOn: fd.get("bannerOn") === "on",
    bannerText: str(fd, "bannerText", 200),
    supportEmail: str(fd, "supportEmail", 120),
    supportPhone: str(fd, "supportPhone", 30),
    paymentsMode: str(fd, "paymentsMode", 10) === "free" ? "free" : "razorpay",
    acceptingNew: fd.get("acceptingNew") === "on",
    watermark: fd.get("watermark") === "on",
    aboutText: String(fd.get("aboutText") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 3000),
    prices,
    hiddenDesigns,
    logoVersion,
  });
  const { error } = await sb.rpc("admin_save_settings", { p_data: next });
  if (error) redirect(withMsg(back, "err", error.message));
  revalidateTag(SETTINGS_TAG);
  redirect(withMsg(back, "ok", "settings"));
}

/** Stores the fingerprint of the server's PAYMENTS_DB_SECRET, so the database accepts it. */
export async function linkPaymentsKey(fd: FormData): Promise<void> {
  await requireAdmin();
  const back = fd.get("back") ? backOf(fd) : GATEWAY;
  if (!paymentsDbConfigured()) redirect(withMsg(back, "err", "PAYMENTS_DB_SECRET is not set in Vercel yet (32+ characters), or the site was not redeployed after adding it."));
  await run(back, "admin_set_server_key", { p_hash: paymentsKeyHash() }, "payments_linked");
}

// ---------------------------------------------------------------- payment gateway

// Razorpay key secrets are letters and digits; webhook secrets are whatever the admin typed into Razorpay.
const KEY_SECRET = /^[\x21-\x7e]{8,200}$/;
const HOOK_SECRET = /^[\x20-\x7e]{1,200}$/;
const NO_ENCRYPTION = "SETTINGS_ENCRYPTION_KEY is not set in Vercel (32+ random characters), so keys cannot be stored encrypted yet. Add it, redeploy, then try again.";

const refused = (said: string) => `Razorpay did not accept this key ID and secret (it said: ${said.replace(/[.\s]+$/, "")}). Nothing was saved.`;

/** Saves the keys entered in Admin → Payment gateway, encrypted, once Razorpay accepts them. */
export async function saveGateway(fd: FormData): Promise<void> {
  await requireAdmin();
  const keyId = str(fd, "keyId", 60);
  const keySecret = String(fd.get("keySecret") ?? "").trim();
  const hookSecret = String(fd.get("webhookSecret") ?? "").trim();
  const removeHook = fd.get("removeWebhook") === "on";
  if (!KEY_ID.test(keyId)) redirect(withMsg(GATEWAY, "err", "The key ID starts with rzp_test_ or rzp_live_. Copy it from Razorpay → Account & Settings → API keys."));
  if (keySecret && !KEY_SECRET.test(keySecret)) redirect(withMsg(GATEWAY, "err", "That key secret does not look right. Copy it again from Razorpay; it has no spaces."));
  if (hookSecret && !HOOK_SECRET.test(hookSecret)) redirect(withMsg(GATEWAY, "err", "The webhook secret can use letters, digits and symbols, up to 200 characters."));
  if (secretboxState() !== "ok") redirect(withMsg(GATEWAY, "err", NO_ENCRYPTION));

  // A blank key secret keeps the saved one, which then has to belong to the same key ID.
  let secret = keySecret;
  if (!secret) {
    const saved = (await adminGateway()).saved;
    if (!saved) redirect(withMsg(GATEWAY, "err", "Enter the key secret too."));
    if (saved.keyId !== keyId) redirect(withMsg(GATEWAY, "err", "A new key ID needs its own key secret. Enter both."));
    if (!saved.opened) redirect(withMsg(GATEWAY, "err", "The saved key secret cannot be opened any more, so enter it again."));
    secret = saved.opened.keySecret;
  }
  const check = await checkKeys({ keyId, keySecret: secret });
  if (!check.ok && check.rejected) redirect(withMsg(GATEWAY, "err", refused(check.message)));
  if (!check.ok) console.error("admin gateway: keys saved without a check:", check.message);

  await run(GATEWAY, "admin_save_gateway", {
    p_key_id: keyId,
    p_key_secret: keySecret ? sealKeySecret(keyId, keySecret) : null,
    p_webhook_secret: removeHook ? "" : hookSecret ? sealWebhookSecret(hookSecret) : null,
  }, check.ok ? "gateway_saved" : "gateway_saved_unchecked");
}

/** Moves the keys from the Vercel environment into encrypted storage, once Razorpay accepts them. */
export async function importGatewayKeys(): Promise<void> {
  await requireAdmin();
  const env = envGateway();
  if (!env) redirect(withMsg(GATEWAY, "err", "There are no Razorpay keys in the Vercel environment to move."));
  if (!KEY_ID.test(env.keyId)) redirect(withMsg(GATEWAY, "err", "RAZORPAY_KEY_ID in Vercel is not a Razorpay key ID (rzp_test_… or rzp_live_…). Enter the keys below instead."));
  if (!KEY_SECRET.test(env.keySecret) || (env.webhookSecret && !HOOK_SECRET.test(env.webhookSecret))) {
    redirect(withMsg(GATEWAY, "err", "The Razorpay secrets in Vercel do not look right. Enter the keys below instead."));
  }
  if (secretboxState() !== "ok") redirect(withMsg(GATEWAY, "err", NO_ENCRYPTION));
  const check = await checkKeys(env);
  if (!check.ok && check.rejected) redirect(withMsg(GATEWAY, "err", `Razorpay did not accept the keys in Vercel (it said: ${check.message.replace(/[.\s]+$/, "")}). Nothing was moved.`));
  if (!check.ok) console.error("admin gateway: keys moved without a check:", check.message);

  await run(GATEWAY, "admin_save_gateway", {
    p_key_id: env.keyId,
    p_key_secret: sealKeySecret(env.keyId, env.keySecret),
    p_webhook_secret: env.webhookSecret ? sealWebhookSecret(env.webhookSecret) : null,
  }, check.ok ? "gateway_moved" : "gateway_moved_unchecked");
}

/** Asks Razorpay whether it still accepts the keys checkout uses. */
export async function checkGateway(): Promise<void> {
  await requireAdmin();
  const a = await adminGateway();
  const gw = keysInUse(a);
  if (!gw) redirect(withMsg(GATEWAY, "err", a.saved ? "The saved keys cannot be opened, so they cannot be checked. Enter them again below." : "There are no keys to check yet."));
  const check = await checkKeys(gw);
  if (check.ok) redirect(withMsg(GATEWAY, "ok", gw.mode === "live" ? "gateway_ok_live" : "gateway_ok_test"));
  redirect(withMsg(GATEWAY, "err", check.rejected
    ? `Razorpay no longer accepts these keys (it said: ${check.message.replace(/[.\s]+$/, "")}). Enter new keys below.`
    : `The keys could not be checked: ${check.message} Try again in a minute.`));
}

/** Removes the saved keys; checkout then uses the Vercel environment keys, if there are any. */
export async function clearGateway(): Promise<void> {
  await requireAdmin();
  await run(GATEWAY, "admin_clear_gateway", {}, envGateway() ? "gateway_cleared_env" : "gateway_cleared");
}

// ---------------------------------------------------------------- messages and reviews

export async function messageAction(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  const action = str(fd, "action", 10);
  if (!UUID.test(id) || !["read", "unread", "delete"].includes(action)) redirect("/admin/messages");
  await run(backOf(fd), "admin_message_action", { p_id: id, p_action: action }, `message_${action}`);
}

export async function reviewAction(fd: FormData): Promise<void> {
  const id = str(fd, "id", 40);
  const action = str(fd, "action", 10);
  if (!UUID.test(id) || !["approve", "hide", "delete"].includes(action)) redirect("/admin/reviews");
  await run(backOf(fd), "admin_review_action", { p_id: id, p_action: action }, `review_${action}`);
}
