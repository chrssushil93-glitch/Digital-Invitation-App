import { AdminError, adminCall } from "@/lib/admin";
import { savedGateway, type SealedGateway } from "@/lib/paymentsDb";
import { seal, secretboxState, unseal } from "@/lib/secretbox";

/**
 * Which Razorpay keys the site takes payments with. Keys saved in Admin -> Payment gateway (stored
 * encrypted, see lib/secretbox.ts) come first; without them, the Vercel environment keys
 * (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET). Server-only.
 */

export type Mode = "test" | "live";
export type Gateway = { keyId: string; keySecret: string; webhookSecret: string; mode: Mode; source: "saved" | "env" };

export const KEY_ID = /^rzp_(test|live)_[A-Za-z0-9]{6,40}$/;
export const modeOf = (keyId: string): Mode => (keyId.startsWith("rzp_live_") ? "live" : "test");

// Each secret is sealed under its own label; the key secret's names its key ID, so it opens only with it.
const keyLabel = (keyId: string) => `razorpay.key_secret:${keyId}`;
const HOOK_LABEL = "razorpay.webhook_secret";

export const sealKeySecret = (keyId: string, secret: string) => seal(secret, keyLabel(keyId));
export const sealWebhookSecret = (secret: string) => seal(secret, HOOK_LABEL);

/** The keys in the Vercel environment, if both the key ID and the key secret are set. */
export function envGateway(): Gateway | null {
  const keyId = (process.env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim(), mode: modeOf(keyId), source: "env" };
}

/** Opens saved keys; null when they cannot be (the encryption key is missing or different, or the row was altered). */
export function openSaved(row: SealedGateway): Gateway | null {
  const keySecret = unseal(row.key_secret, keyLabel(row.key_id));
  if (keySecret === null) return null;
  const webhookSecret = row.webhook_secret ? unseal(row.webhook_secret, HOOK_LABEL) : "";
  if (webhookSecret === null) return null;
  return { keyId: row.key_id, keySecret, webhookSecret, mode: modeOf(row.key_id), source: "saved" };
}

/**
 * The keys to take payments with right now. Null turns online payment off: when saved keys cannot be
 * opened, or the database cannot be asked. It never falls back to other keys then, so a broken setup
 * cannot quietly move payments to another Razorpay account or from live to test mode.
 */
export async function paymentGateway(): Promise<Gateway | null> {
  const saved = await savedGateway();
  if ("failed" in saved) {
    console.error("gateway: could not read the saved Razorpay keys:", saved.failed);
    return null;
  }
  if (!saved.row) return envGateway();
  const gw = openSaved(saved.row);
  if (!gw) {
    console.error(secretboxState() === "ok"
      ? "gateway: the saved Razorpay keys do not open with SETTINGS_ENCRYPTION_KEY (it was changed); save the keys again in Admin -> Payment gateway"
      : "gateway: SETTINGS_ENCRYPTION_KEY is missing or shorter than 32 characters, so the saved Razorpay keys cannot be opened");
  }
  return gw;
}

export type SavedRow = SealedGateway & { updated_at: string; updated_by: string | null };

export type AdminGateway = {
  /** False until the database update for this screen has been run. */
  setup: boolean;
  saved: null | { keyId: string; mode: Mode; updatedAt: string; updatedBy: string | null; hasWebhook: boolean; opened: Gateway | null };
  env: Gateway | null;
};

/** What the admin screens show, read as the signed-in admin (so it works before the payments key is linked). */
export async function adminGateway(): Promise<AdminGateway> {
  let row: SavedRow | null;
  try {
    row = await adminCall<SavedRow | null>("admin_gateway");
  } catch (e) {
    if (e instanceof AdminError && (e.code === "PGRST202" || e.code === "42883")) return { setup: false, saved: null, env: envGateway() };
    throw e;
  }
  return {
    setup: true,
    saved: row
      ? { keyId: row.key_id, mode: modeOf(row.key_id), updatedAt: row.updated_at, updatedBy: row.updated_by, hasWebhook: Boolean(row.webhook_secret), opened: openSaved(row) }
      : null,
    env: envGateway(),
  };
}

/** The keys payments use, as the admin screens see them: saved keys win (null if they cannot be opened). */
export function keysInUse(a: AdminGateway): Gateway | null {
  return a.saved ? a.saved.opened : a.env;
}

/** A secret shown safely: dots and, for long secrets, its last four characters. */
export function hint(secret: string): string {
  return secret.length >= 12 ? `••••${secret.slice(-4)}` : "••••";
}
