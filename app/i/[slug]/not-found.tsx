import EmptyState from "@/components/EmptyState";

/** A guest link that leads nowhere: say so plainly, and who can fix it. */
export default function GuestNotFound() {
  return (
    <div className="guestpage">
      <main id="main" className="guest gmissing">
        <EmptyState
          art="envelope"
          title="This invitation isn’t available"
          body="The link may be incomplete, or the invitation is no longer online. Ask the person who sent it to share the link again."
          actions={[{ href: "/", label: "Go to the home page", ghost: true }]}
        />
      </main>
    </div>
  );
}
