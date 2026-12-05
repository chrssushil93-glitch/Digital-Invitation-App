import type { Metadata } from "next";
import { Download, LogOut, Mail, ShieldCheck } from "lucide-react";
import { NameForm, PasswordForm, ThemePicker } from "@/components/ProfileForms";
import StudioShell from "@/components/StudioShell";
import { currentAccount, displayName, initials } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { signOut } from "@/app/studio/actions";
import { signOutEverywhere } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile and settings" };

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "password", label: "Password" },
  { id: "appearance", label: "Appearance" },
  { id: "sessions", label: "Signed-in devices" },
  { id: "data", label: "Your data" },
];

export default async function Profile({ searchParams }: { searchParams: { reset?: string } }) {
  const [acct, s] = await Promise.all([currentAccount(), getSettings()]);
  if (!acct) return null; // StudioShell sends signed-out visitors to the login page
  const since = acct.createdAt ? new Date(acct.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "";
  const reset = searchParams.reset === "1";
  return (
    <StudioShell>
      <div className="pagehead">
        <div>
          <h1 className="pagetitle">Profile and settings</h1>
          <p className="note">Your account, how the app looks, and your data.</p>
        </div>
      </div>
      <div className="settings">
        <nav className="setnav" aria-label="Settings sections">
          <ul>
            {SECTIONS.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.label}</a></li>)}
          </ul>
        </nav>
        <div className="setbody">
          <section className="panel setcard" id="profile" aria-labelledby="profile-h">
            <div className="idcard">
              <span className="avatar xl" aria-hidden="true">{initials(acct)}</span>
              <div>
                <h2 className="h3" id="profile-h">{displayName(acct)}</h2>
                <p className="note">{acct.email}</p>
                <p className="meta">{acct.provider === "google" ? "Signs in with Google" : "Signs in with email"}</p>
                {since && <p className="meta">Member since {since}</p>}
                {acct.admin && <p><span className="badge">Site admin</span></p>}
              </div>
            </div>
            <NameForm name={acct.name} />
          </section>

          <section className="panel setcard" id="password" aria-labelledby="password-h">
            <h2 className="cardtitle" id="password-h">Password</h2>
            <p className="note">
              {acct.provider === "google"
                ? "You sign in with Google. Add a password if you would also like to sign in with your email."
                : "Change the password you use with your email address."}
            </p>
            <PasswordForm reset={reset} />
          </section>

          <section className="panel setcard" id="appearance" aria-labelledby="appearance-h">
            <h2 className="cardtitle" id="appearance-h">Appearance</h2>
            <p className="note">Saved on this device. Your guests always see your invitation as you designed it.</p>
            <ThemePicker />
          </section>

          <section className="panel setcard" id="sessions" aria-labelledby="sessions-h">
            <h2 className="cardtitle" id="sessions-h">Signed-in devices</h2>
            <p className="note">Signed in on a phone or computer you no longer use? Log out everywhere, then sign in again here.</p>
            <div className="row">
              <form action={signOutEverywhere}><button className="btn secondary" type="submit"><ShieldCheck aria-hidden="true" />Log out of all devices</button></form>
              <form action={signOut}><button className="btn quiet" type="submit"><LogOut aria-hidden="true" />Log out of this device</button></form>
            </div>
          </section>

          <section className="panel setcard" id="data" aria-labelledby="data-h">
            <h2 className="cardtitle" id="data-h">Your data</h2>
            <p className="note">Download a copy of your account, every invitation and every reply, as a JSON file.</p>
            <div className="row"><a className="btn secondary" href="/studio/profile/export" download><Download aria-hidden="true" />Download my data</a></div>
            <hr />
            <h3 className="h4">Delete your account</h3>
            <p className="note">
              Deleting removes your invitations, their guest links and every reply, and cannot be undone. Payments stay in our records as the law requires.
              {s.supportEmail ? " Write to us from this email address and we will delete it within 7 days." : " Send us a message from the Contact page and we will delete it within 7 days."}
            </p>
            <div className="row">
              {s.supportEmail ? (
                <a className="btn danger" href={`mailto:${s.supportEmail}?subject=${encodeURIComponent("Delete my account")}&body=${encodeURIComponent(`Please delete the account for ${acct.email} and everything in it.`)}`}>
                  <Mail aria-hidden="true" />Ask us to delete it
                </a>
              ) : (
                <a className="btn danger" href="/contact"><Mail aria-hidden="true" />Ask us to delete it</a>
              )}
            </div>
          </section>
        </div>
      </div>
    </StudioShell>
  );
}
