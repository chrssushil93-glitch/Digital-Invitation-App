import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getSettings } from "@/lib/settings";
import { sendMessage } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact us", description: "Questions about an invitation, a payment or working together? Send us a message." };

const ERR: Record<string, string> = {
  invalid: "Please add your name, a valid email address and a message.",
  busy: "We have just received a few messages from you. Please wait a little before sending another.",
  setup: "Messages cannot be sent from the site yet. Please use the email or WhatsApp details on this page.",
  failed: "Your message could not be sent. Please try again in a moment.",
};

export default async function Contact({ searchParams }: { searchParams: { sent?: string; err?: string } }) {
  const s = await getSettings();
  const phone = s.supportPhone.replace(/[^\d+]/g, "");
  const err = searchParams.err ? ERR[searchParams.err] ?? ERR.failed : "";

  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <section className="pagehero">
          <h1>Contact us</h1>
          <p className="lead">Questions about an invitation, a payment, or working with us? Send a message and we will reply by email.</p>
        </section>

        <div className="split">
          <section className="panel" aria-labelledby="form-h">
            <h2 className="h3" id="form-h" style={{ marginBottom: "1rem" }}>Send a message</h2>
            {searchParams.sent === "1" ? (
              <div className="formstack">
                <p className="sentok" role="status">Thank you. Your message has been sent, and we will reply by email.</p>
                <p><Link className="linkbtn" href="/contact">Send another message</Link></p>
              </div>
            ) : (
              <form action={sendMessage} className="formstack">
                {err && <p className="flash err" role="alert">{err}</p>}
                <div className="fgrid">
                  <div className="field"><label htmlFor="name">Your name</label>
                    <input id="name" name="name" type="text" required maxLength={80} autoComplete="name" /></div>
                  <div className="field"><label htmlFor="email">Email</label>
                    <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" inputMode="email" /></div>
                  <div className="field"><label htmlFor="phone">Phone or WhatsApp <span className="opt">optional</span></label>
                    <input id="phone" name="phone" type="tel" maxLength={30} autoComplete="tel" /></div>
                  <div className="field"><label htmlFor="topic">What is it about?</label>
                    <select id="topic" name="topic" defaultValue="invitation">
                      <option value="invitation">Help with an invitation</option>
                      <option value="payment">A payment or refund</option>
                      <option value="feedback">Feedback or an idea</option>
                      <option value="business">Business or bulk orders</option>
                      <option value="other">Something else</option>
                    </select></div>
                </div>
                <div className="field"><label htmlFor="message">Message</label>
                  <textarea id="message" name="message" required maxLength={2000} rows={6}
                    placeholder="If it is about an invitation, include the names on it or its link." /></div>
                <div className="hp" aria-hidden="true">
                  <label htmlFor="company">Company</label>
                  <input id="company" name="company" type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <div className="row"><button className="btn" type="submit">Send message</button></div>
              </form>
            )}
          </section>

          <aside className="panel sidecard" aria-labelledby="other-h">
            <h2 className="h3" id="other-h">Other ways to reach us</h2>
            {s.supportEmail || phone ? (
              <ul>
                {s.supportEmail && <li>Email <a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></li>}
                {phone && <li>WhatsApp <a href={`https://wa.me/${phone.replace(/^\+/, "")}`} target="_blank" rel="noreferrer">{s.supportPhone}</a></li>}
              </ul>
            ) : (
              <p className="note">The form is the quickest way to reach us.</p>
            )}
            <p className="note">Many answers are on <Link href="/how-it-works">How it works</Link>, including what to do if a payment did not go through.</p>
            <p className="note">Hosts can open and edit their invitations any time from <Link href="/studio">My invitations</Link>.</p>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
