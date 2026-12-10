import type { Metadata } from "next";
import { CircleAlert, CircleCheck, CreditCard, ExternalLink, LockKeyhole } from "lucide-react";
import ConfirmSubmit from "@/components/ConfirmSubmit";
import CopyField from "@/components/admin/CopyField";
import SecretInput from "@/components/admin/SecretInput";
import { EnvText, Flash } from "@/components/admin/ui";
import { requireAdmin, when } from "@/lib/admin";
import { adminGateway, hint, keysInUse } from "@/lib/gateway";
import { paymentsKeyState } from "@/lib/paymentsDb";
import { secretboxState } from "@/lib/secretbox";
import { getSettings } from "@/lib/settings";
import { siteOrigin } from "@/lib/studio";
import { checkGateway, clearGateway, importGatewayKeys, linkPaymentsKey, saveGateway } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment gateway" };

const EVENTS = ["payment.captured", "order.paid", "refund.processed"];
const KEY_ID_PATTERN = "rzp_(test|live)_[A-Za-z0-9]{6,40}";

function Check({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className={done ? "is-done" : "is-todo"}>
      {done ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
      <span>{children}</span>
    </li>
  );
}

export default async function AdminGatewayPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  await requireAdmin();
  const [a, pk, settings] = await Promise.all([adminGateway(), paymentsKeyState(), getSettings()]);
  const enc = secretboxState();
  const saved = a.saved;
  const gw = keysInUse(a); // what checkout uses right now
  const broken = Boolean(saved && !saved.opened);
  const canSave = a.setup && enc === "ok";
  const webhookUrl = `${siteOrigin()}/api/pay/webhook`;

  const pill = broken ? { cls: "bad", text: "Off" }
    : !gw ? { cls: "muted", text: "Not set up" }
    : gw.mode === "live" ? { cls: "ok", text: "Live" } : { cls: "warn", text: "Test mode" };
  const source = broken ? "The saved keys cannot be opened, so online payment is off."
    : gw?.source === "saved" ? "Checkout uses the keys saved here."
    : gw ? "Checkout uses the keys in the Vercel environment."
    : "No keys yet, so hosts cannot pay online.";

  const setupDone = a.setup && enc === "ok" && pk === "ok" && Boolean(gw?.webhookSecret);
  const setup = (
    <section className="panel gwsec" aria-labelledby="gs-h">
      <h2 className="h3" id="gs-h">Setup</h2>
      <ul className="checklist">
        <Check done={a.setup}>
          <b>Database</b>{" "}
          {a.setup ? "is ready for saved keys." : <>needs this release&rsquo;s update: run <code>supabase/migrations/2026-12-10-gateway.sql</code> in the Supabase SQL editor.</>}
        </Check>
        <Check done={enc === "ok"}>
          <b>Encryption key</b>{" "}
          <EnvText text={enc === "ok" ? "(SETTINGS_ENCRYPTION_KEY) is set."
            : enc === "short" ? "SETTINGS_ENCRYPTION_KEY is shorter than 32 characters: replace it in Vercel with a longer random value and redeploy."
            : "is missing: add SETTINGS_ENCRYPTION_KEY (32+ random characters) in Vercel and redeploy. It encrypts the secrets saved here."} />
        </Check>
        <Check done={pk === "ok"}>
          <b>Payments key</b>{" "}
          <EnvText text={pk === "ok" ? "is connected."
            : pk === "missing" ? "is missing: add PAYMENTS_DB_SECRET (any random text, 32+ characters) in Vercel and redeploy."
            : pk === "setup" ? "needs the database update (supabase/setup.sql)."
            : "is set in Vercel but not connected yet."} />
          {pk === "unlinked" && (
            <form action={linkPaymentsKey} className="gwinline">
              <input type="hidden" name="back" value="/admin/gateway" />
              <button className="btn small" type="submit">Connect payments</button>
            </form>
          )}
        </Check>
        <Check done={Boolean(gw?.webhookSecret)}>
          <b>Webhook</b>{" "}
          {gw?.webhookSecret ? "secret is set." : "secret is not set: when a host closes the page before checkout reports back, the payment is confirmed only when you check the order."}
        </Check>
      </ul>
    </section>
  );

  return (
    <>
      <div className="adminpagehead">
        <div>
          <h1 className="pagetitle">Payment gateway</h1>
          <p className="note">The Razorpay keys hosts pay with. Secrets are encrypted before they are stored, and never shown in full again.</p>
        </div>
      </div>
      <Flash ok={searchParams.ok} err={searchParams.err} />

      <section className="panel gwcard gwsec" aria-labelledby="gw-h">
        <div className="gwhead">
          <span className="gwmark" aria-hidden="true"><CreditCard /></span>
          <div className="gwname">
            <h2 className="h3" id="gw-h">Razorpay</h2>
            <p className="note">{source}</p>
          </div>
          <span className={`pill dot ${pill.cls}`}>{pill.text}</span>
        </div>

        {(gw || saved) && (
          <dl className="facts gwfacts">
            <dt>Key ID</dt>
            <dd><span className="mono">{(gw ?? saved)!.keyId}</span></dd>
            <dt>Key secret</dt>
            <dd className="gwval">
              {gw ? <span className="mono">{hint(gw.keySecret)}</span> : <span className="bad-text">Cannot be opened</span>}
              {saved && !broken && <span className="sealed"><LockKeyhole aria-hidden="true" />Encrypted</span>}
            </dd>
            <dt>Webhook secret</dt>
            <dd className="gwval">
              {gw?.webhookSecret ? <span className="mono">{hint(gw.webhookSecret)}</span> : broken && saved?.hasWebhook ? <span className="bad-text">Cannot be opened</span> : <span className="note">Not set</span>}
              {saved && !broken && gw?.webhookSecret && <span className="sealed"><LockKeyhole aria-hidden="true" />Encrypted</span>}
            </dd>
            <dt>Stored</dt>
            <dd>{saved ? "In the site’s database, encrypted with AES-256-GCM. The key that opens them lives only in Vercel." : <EnvText text="In Vercel environment variables (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)." />}</dd>
            {saved && (<><dt>Saved</dt><dd>{when(saved.updatedAt)}{saved.updatedBy ? ` by ${saved.updatedBy}` : ""}</dd></>)}
          </dl>
        )}

        {saved && a.env && !broken && (
          <p className="note gwaside">
            <EnvText text="Vercel still has RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET set. They are not used while keys are saved here, so you can delete them from Vercel." />
          </p>
        )}

        {(gw || saved) && (
          <div className="gwactions">
            {gw && (
              <form action={checkGateway}>
                <button className="btn ghost small" type="submit">Check with Razorpay</button>
              </form>
            )}
            <a className="btn quiet small" href="https://dashboard.razorpay.com/" target="_blank" rel="noreferrer">
              Razorpay dashboard<ExternalLink aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        )}
      </section>

      {broken && (
        <section className="panel notice gwsec" aria-labelledby="gb-h">
          <h2 className="h3" id="gb-h">Enter the keys again</h2>
          <p>
            <EnvText text={enc === "ok"
              ? "The saved secrets do not open with the current SETTINGS_ENCRYPTION_KEY, so it was changed after they were saved. Until you enter the keys again below, hosts cannot pay."
              : "SETTINGS_ENCRYPTION_KEY is missing from Vercel, so the saved secrets cannot be opened and hosts cannot pay. Put the same key back, or add a new one and enter the keys again."} />
          </p>
        </section>
      )}

      {a.setup && !saved && a.env && (
        <section className="panel gwsec gwmove" aria-labelledby="gm-h">
          <div>
            <h2 className="h3" id="gm-h">Move the Vercel keys here</h2>
            <p className="note">
              <EnvText text={`RAZORPAY_KEY_ID (${a.env.keyId.slice(0, 9)}…) and RAZORPAY_KEY_SECRET${a.env.webhookSecret ? " and RAZORPAY_WEBHOOK_SECRET" : ""} are set in Vercel. Move them here to keep the secrets encrypted in the database and change them from this screen. Razorpay checks them first, and nothing is shown on screen.`} />
            </p>
          </div>
          <form action={importGatewayKeys}>
            <button className="btn" type="submit" disabled={!canSave}>Move keys here</button>
            {!canSave && <p className="hint">Needs the encryption key and the database update first (see Setup).</p>}
          </form>
        </section>
      )}

      {!setupDone && setup}

      {gw?.mode === "test" && !broken && (
        <section className="panel notice gwsec" aria-labelledby="gt-h">
          <h2 className="h3" id="gt-h">Test mode</h2>
          <p>Checkout accepts Razorpay&rsquo;s test cards and UPI IDs, so anyone can publish an invitation without real money changing hands. Before launch, generate live keys in Razorpay&rsquo;s Live mode and enter them below.</p>
        </section>
      )}

      {settings.paymentsMode === "free" && (
        <p className="flash info" role="status">Publishing is free right now (Settings → Payments and publishing), so hosts do not see checkout. These keys are used once you switch back to Razorpay.</p>
      )}

      <div className="detailgrid gwgrid">
        <section className="panel gwsec" aria-labelledby="gf-h">
          <h2 className="h3" id="gf-h">{saved ? "Change keys" : "Add keys"}</h2>
          <p className="note gwlead">Find them in Razorpay under Account &amp; Settings → API keys. Razorpay checks them before anything is saved.</p>
          {/* A new key after each save empties the secret fields; after a refusal they keep what was typed. */}
          <form action={saveGateway} className="gwform" autoComplete="off" key={saved?.updatedAt ?? "none"}>
            <div className="field">
              <label htmlFor="keyId">Key ID</label>
              <input id="keyId" name="keyId" type="text" required maxLength={60} pattern={KEY_ID_PATTERN} defaultValue={saved?.keyId ?? ""}
                placeholder="rzp_test_… or rzp_live_…" title="Starts with rzp_test_ or rzp_live_" autoComplete="off" autoCapitalize="off" spellCheck={false}
                className="mono" disabled={!canSave} aria-describedby="keyId-hint" />
              <p className="hint" id="keyId-hint">Test keys start with rzp_test_, live keys with rzp_live_.</p>
            </div>
            <div className="field">
              <label htmlFor="keySecret">Key secret{saved && <span className="opt"> (leave empty to keep)</span>}</label>
              <SecretInput id="keySecret" name="keySecret" describedBy="keySecret-hint" disabled={!canSave}
                placeholder={saved?.opened ? `Saved: ${hint(saved.opened.keySecret)}` : "Paste the key secret"} />
              <p className="hint" id="keySecret-hint">
                {saved ? "A different key ID needs its own secret." : "Razorpay shows it once, when the key is generated. Lost it? Regenerate the key in Razorpay."}
              </p>
            </div>
            <div className="field">
              <label htmlFor="webhookSecret">Webhook secret <span className="opt">{saved?.hasWebhook ? "(leave empty to keep)" : "(recommended)"}</span></label>
              <SecretInput id="webhookSecret" name="webhookSecret" describedBy="webhookSecret-hint" disabled={!canSave}
                placeholder={saved?.opened?.webhookSecret ? `Saved: ${hint(saved.opened.webhookSecret)}` : "Same as on the Razorpay webhook"} />
              <p className="hint" id="webhookSecret-hint">The same text you type as the secret when adding the webhook in Razorpay (see Webhook).</p>
              {saved?.hasWebhook && (
                <label className="checkline"><input type="checkbox" name="removeWebhook" disabled={!canSave} /> Remove the saved webhook secret</label>
              )}
            </div>
            <div className="gwsubmit">
              <button className="btn" type="submit" disabled={!canSave}>Check and save keys</button>
              <p className="hint">
                {canSave
                  ? "New keys apply to new checkouts. Orders started with old keys can be checked only in that Razorpay account."
                  : "Saving needs the encryption key and the database update first (see Setup)."}
              </p>
            </div>
          </form>

          {saved && (
            <div className="dangerzone gwremove">
              <h3 className="h4">Remove saved keys</h3>
              <p className="note">{a.env ? "Checkout goes back to the keys in the Vercel environment." : "Hosts cannot pay online until you add keys again."}</p>
              <form action={clearGateway}>
                <ConfirmSubmit className="btn ghost small dangerbtn"
                  question={a.env ? "Remove the saved Razorpay keys? Checkout goes back to the Vercel keys." : "Remove the saved Razorpay keys? Hosts cannot pay online until you add keys again."}>
                  Remove saved keys
                </ConfirmSubmit>
              </form>
            </div>
          )}
        </section>

        <div className="gwside">
          <section className="panel gwsec" aria-labelledby="gh-h">
            <h2 className="h3" id="gh-h">Webhook</h2>
            <p className="note gwlead">Razorpay reports payments to the site directly, so an invitation goes live even if the host closes the page early, and refunds made in Razorpay show up in Orders.</p>
            <ol className="gwsteps">
              <li>In Razorpay, open Account &amp; Settings → Webhooks and add a webhook. Use the same mode as your keys: test and live webhooks are separate.</li>
              <li>Webhook URL:<CopyField value={webhookUrl} label="Webhook URL" /></li>
              <li>Secret: type a long random text, and enter the same text as the webhook secret here.</li>
              <li>Active events: {EVENTS.map((e, i) => <span key={e}>{i > 0 && (i === EVENTS.length - 1 ? " and " : ", ")}<code>{e}</code></span>)}.</li>
            </ol>
          </section>
          {setupDone && setup}
        </div>
      </div>
    </>
  );
}
