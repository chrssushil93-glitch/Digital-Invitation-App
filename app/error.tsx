"use client";
import Link from "next/link";
import ErrorState from "@/components/ErrorState";
import { BRAND, VIEWBOX } from "@/lib/brand";

/**
 * A page outside the studio and the admin (they keep their own frame) failed to load. The site's header
 * is drawn on the server, so this page shows just the monogram, linking home, above the message.
 */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="wrap">
      <header className="errhome">
        <Link className="logo" href="/" aria-label="Home">
          <svg className="monogram" viewBox={VIEWBOX.mark} aria-hidden="true" focusable="false">
            <use href="#nm-plate" fill={BRAND.maroon} />
            <use href="#nm-glyph" fill={BRAND.gold} />
          </svg>
        </Link>
      </header>
      <main id="main" className="errpage">
        <ErrorState error={error} reset={reset} back={{ href: "/", label: "Go to the home page" }} />
      </main>
    </div>
  );
}
