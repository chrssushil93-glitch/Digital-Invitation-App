"use client";
import ErrorState from "@/components/ErrorState";

/** A studio page that failed to load; the header and tab bar stay, so the rest of the studio is a tap away. */
export default function StudioError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState error={error} reset={reset} back={{ href: "/studio", label: "Back to your studio" }} />;
}
