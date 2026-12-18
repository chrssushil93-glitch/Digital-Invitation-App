"use client";
import { usePathname } from "next/navigation";
import EmptyState from "@/components/EmptyState";

/** A pass link that leads nowhere: the code is wrong or the invitation is offline. Point back to the invitation. */
export default function PassNotFound() {
  const slug = /^\/i\/([a-z0-9]{4,32})\//.exec(usePathname() ?? "")?.[1];
  return (
    <div className="guestpage">
      <main id="main" className="guest gmissing">
        <EmptyState
          art="envelope"
          title="This pass isn’t valid"
          body="The link may be incomplete, or the invitation is no longer online. Open the invitation and reply again to get your pass."
          actions={slug ? [{ href: `/i/${slug}`, label: "Open the invitation" }] : [{ href: "/", label: "Go to the home page", ghost: true }]}
        />
      </main>
    </div>
  );
}
