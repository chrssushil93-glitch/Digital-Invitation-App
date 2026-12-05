import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SupportLine from "@/components/SupportLine";
import TabBar from "@/components/TabBar";
import { currentAccount } from "@/lib/auth";

/**
 * The signed-in studio's frame: header, the account-on-hold notice and the phone tab bar stay in place
 * while pages change, so loading states fill only the content. Signed-out visitors go to the login page.
 */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const acct = await currentAccount();
  if (!acct) redirect("/login");
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main className="studio" id="main">
        {acct.blocked && (
          <div className="panel notice" role="alert">
            <h2 className="h3">Your account is on hold</h2>
            <p>You can see your invitations, but you cannot create, change or publish them right now.{acct.reason ? ` Reason: ${acct.reason}.` : ""}</p>
            <SupportLine />
          </div>
        )}
        {children}
      </main>
      <TabBar signedIn />
    </div>
  );
}
