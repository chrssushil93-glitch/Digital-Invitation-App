import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay over its REST API, with the keys lib/gateway.ts provides (saved in Admin -> Payment gateway,
 * or the Vercel environment). Server-only: never import from a client component.
 */

export type RazorpayKeys = { keyId: string; keySecret: string };

/** Razorpay's API address. RAZORPAY_API_BASE points local tests at a stand-in; production builds ignore it. */
function api(path: string): string {
  const test = process.env.NODE_ENV !== "production" ? process.env.RAZORPAY_API_BASE : "";
  return `${test ? test.replace(/\/$/, "") : "https://api.razorpay.com"}${path}`;
}

const authOf = (k: RazorpayKeys) => "Basic " + Buffer.from(`${k.keyId}:${k.keySecret}`).toString("base64");

type ApiError = { error?: { description?: string } };

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };

/** Creates an order for `amount` paise. Checkout can only charge exactly this amount. */
export async function createOrder(keys: RazorpayKeys, amount: number, receipt: string, notes: Record<string, string>): Promise<RazorpayOrder> {
  const res = await fetch(api("/v1/orders"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authOf(keys) },
    body: JSON.stringify({ amount, currency: "INR", receipt: receipt.slice(0, 40), notes }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as (RazorpayOrder & ApiError) | null;
  if (!res.ok || !body?.id) {
    throw new Error(`Razorpay order failed (${res.status}): ${body?.error?.description ?? "no details"}`);
  }
  return body;
}

function safeEqualHex(expected: string, received: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The checkout handler's signature: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
export function validPaymentSignature(keySecret: string, orderId: string, paymentId: string, signature: string): boolean {
  if (!keySecret || !orderId || !paymentId || !signature) return false;
  const expected = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC-SHA256 of the raw request body with the webhook secret. */
export function validWebhookSignature(webhookSecret: string, rawBody: string, signature: string): boolean {
  if (!webhookSecret || !signature) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}

export type RazorpayPayment = { id: string; status: string; amount: number; method?: string; created_at?: number };

/** The payments Razorpay has recorded against an order (for the admin's "Check with Razorpay"). */
export async function orderPayments(keys: RazorpayKeys, orderId: string): Promise<RazorpayPayment[]> {
  const res = await fetch(api(`/v1/orders/${encodeURIComponent(orderId)}/payments`), {
    headers: { Authorization: authOf(keys) },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as ({ items?: RazorpayPayment[] } & ApiError) | null;
  if (!res.ok) throw new Error(body?.error?.description ?? `Razorpay answered ${res.status}`);
  return body?.items ?? [];
}

export type KeyCheck = { ok: true } | { ok: false; rejected: boolean; message: string };

/**
 * Asks Razorpay whether it accepts a key ID and secret, by listing one order (which changes nothing).
 * `rejected` means Razorpay said no; otherwise it could not be asked.
 */
export async function checkKeys(keys: RazorpayKeys): Promise<KeyCheck> {
  try {
    const res = await fetch(api("/v1/orders?count=1"), {
      headers: { Authorization: authOf(keys) },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as ApiError | null;
    const said = body?.error?.description ?? `it answered ${res.status}`;
    return { ok: false, rejected: res.status === 401, message: said };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, rejected: false, message: timeout ? "Razorpay did not answer in time." : "Razorpay could not be reached." };
  }
}
