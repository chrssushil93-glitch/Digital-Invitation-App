import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import EmptyState from "@/components/EmptyState";

/** Any address that does not exist: say so plainly and offer the two places most people want. */
export default function NotFound() {
  return (
    <div className="wrap">
      <SiteHeader />
      <main id="main">
        <EmptyState
          art="search"
          title="This page isn’t here"
          body="The link may be mistyped, or the page has moved. If it was an invitation, its host may have taken it down."
          actions={[{ href: "/templates", label: "Browse templates" }, { href: "/", label: "Go to the home page", ghost: true }]}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
