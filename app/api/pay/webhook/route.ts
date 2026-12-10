import { NextResponse } from "next/server";
import { confirmPayment, markRefunded, paymentsDbConfigured } from "@/lib/paymentsDb";
import { validWebhookSignature } from "@/lib/razorpay";
import { paymentGateway } from "@/lib/gateway";

export const dynamic = "force-dynamic";

type Entity = { id?: string; order_id?: string; payment_id?: string; amount?: number };
type Event = { event?: string; payload?: { payment?: { entity?: Entity }; order?: { entity?: Entity }; refund?: { entity?: Entity } } };

/**
 * Razorpay webhook (events: payment.captured, order.paid, refund.processed). Publishes the invitation
 * even if the host closed the page before checkout reported back, and marks refunds made in the
 * Razorpay dashboard. Set it up in Razorpay: Settings -> Webhooks -> <site>/api/pay/webhook, with the
 * same secret as in Admin -> Payment gateway (Admin -> Payment gateway shows the steps).
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!/^[0-9a-f]{64}$/i.test(signature)) return NextResponse.json({ ok: false }, { status: 400 });
  if (!paymentsDbConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  // Unreadable keys answer 503, so Razorpay tries the event again later instead of dropping it.
  const gw = await paymentGateway();
  if (!gw) return NextResponse.json({ ok: false }, { status: 503 });
  if (!validWebhookSignature(gw.webhookSecret, raw, signature)) {
    if (!gw.webhookSecret) console.error("pay/webhook: an event arrived but no webhook secret is saved (Admin -> Payment gateway)");
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let ev: Event;
  try {
    ev = JSON.parse(raw) as Event;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (ev.event === "refund.processed" || ev.event === "refund.created") {
    const paymentId = ev.payload?.refund?.entity?.payment_id ?? ev.payload?.payment?.entity?.id ?? "";
    if (!paymentId) return NextResponse.json({ ok: true, ignored: true });
    try {
      await markRefunded(paymentId);
    } catch (e) {
      console.error("pay/webhook: refund not recorded", e instanceof Error ? e.message : e, paymentId);
      return NextResponse.json({ ok: false }, { status: 500 }); // Razorpay retries
    }
    return NextResponse.json({ ok: true });
  }
  if (ev.event !== "payment.captured" && ev.event !== "order.paid") return NextResponse.json({ ok: true, ignored: true });

  const pay = ev.payload?.payment?.entity;
  const orderId = pay?.order_id ?? ev.payload?.order?.entity?.id ?? "";
  if (!orderId || !pay?.id) return NextResponse.json({ ok: true, ignored: true });

  try {
    const done = await confirmPayment(orderId, pay.id, typeof pay.amount === "number" ? pay.amount : null);
    if (!done) console.error("pay/webhook: no matching order or amount mismatch", orderId);
  } catch (e) {
    console.error("pay/webhook: confirm failed", e instanceof Error ? e.message : e, orderId);
    return NextResponse.json({ ok: false }, { status: 500 }); // Razorpay retries
  }
  return NextResponse.json({ ok: true });
}
