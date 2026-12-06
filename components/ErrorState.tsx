"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";
import { RotateCw } from "lucide-react";
import { EmptyArtwork } from "@/components/EmptyState";

/**
 * A page that failed to load: what happened in plain words, a way to try again and a way out. Focus moves
 * to the heading so a screen reader announces it. The reference is the server's own tag for this failure, so a person who
 * writes to us can quote it; the details stay in the server log.
 */
export default function ErrorState({
  error, reset, back,
}: { error: Error & { digest?: string }; reset: () => void; back: { href: string; label: string } }) {
  const router = useRouter();
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
    ref.current?.focus();
  }, [error]);

  // A page drawn on the server has to be fetched again, not just redrawn.
  const retry = () => startTransition(() => {
    router.refresh();
    reset();
  });

  return (
    <div className="empty errstate">
      <EmptyArtwork art="door" />
      <h1 className="h3" ref={ref} tabIndex={-1}>This page didn’t load</h1>
      <p className="note">
        Something went wrong on our side. Try again in a moment; if it keeps happening, <Link href="/contact">send us a message</Link>.
      </p>
      {error.digest && <p className="errref">Reference {error.digest}</p>}
      <div className="row center">
        <button type="button" className="btn" onClick={retry}><RotateCw aria-hidden="true" />Try again</button>
        <Link className="btn ghost" href={back.href}>{back.label}</Link>
      </div>
    </div>
  );
}
