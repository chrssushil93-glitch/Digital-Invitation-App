"use client";
import ErrorState from "@/components/ErrorState";

/** An admin page that failed to load; the header and side menu stay where they are. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} back={{ href: "/admin", label: "Back to the overview" }} />;
}
