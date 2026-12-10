import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Encrypts secrets the admin saves (the Razorpay key secret and webhook secret) before they reach the
 * database, with AES-256-GCM under SETTINGS_ENCRYPTION_KEY: a server environment variable of 32+ random
 * characters that the database never sees. A sealed value reads "v1.<iv>.<data>.<tag>"; it opens only
 * with the same key and the same label, so one secret cannot be swapped in for another. Server-only:
 * never import this from a client component.
 */

const ENV = "SETTINGS_ENCRYPTION_KEY";
const SEALED = /^v1\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{22})$/;

function rawKey(): string {
  return process.env[ENV] ?? "";
}

/** The AES key, derived from the environment variable so any long random text works. */
function aesKey(): Buffer | null {
  const raw = rawKey();
  if (raw.length < 32) return null;
  return Buffer.from(hkdfSync("sha256", Buffer.from(raw, "utf8"), Buffer.alloc(0), Buffer.from("nimantran settings v1", "utf8"), 32));
}

export function secretboxReady(): boolean {
  return rawKey().length >= 32;
}

/** "missing", "short" (under 32 characters) or "ok": what the admin screens report. */
export function secretboxState(): "ok" | "missing" | "short" {
  const raw = rawKey();
  return raw.length >= 32 ? "ok" : raw ? "short" : "missing";
}

/** Encrypts `plain` for the given label. Throws when the encryption key is not set. */
export function seal(plain: string, label: string): string {
  const key = aesKey();
  if (!key) throw new Error(`${ENV} is not set (32+ characters), so secrets cannot be stored.`);
  if (!plain) throw new Error("Nothing to encrypt.");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  c.setAAD(Buffer.from(label, "utf8"));
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), data.toString("base64url"), c.getAuthTag().toString("base64url")].join(".");
}

/** Decrypts a sealed value; null when the key is missing or different, the label differs, or the value was altered. */
export function unseal(sealed: string, label: string): string | null {
  const key = aesKey();
  const m = SEALED.exec(sealed);
  if (!key || !m) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key, Buffer.from(m[1], "base64url"), { authTagLength: 16 });
    d.setAAD(Buffer.from(label, "utf8"));
    d.setAuthTag(Buffer.from(m[3], "base64url"));
    return Buffer.concat([d.update(Buffer.from(m[2], "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
