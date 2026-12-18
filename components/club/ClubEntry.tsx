"use client";
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type ClubGuestType from "./ClubGuest";

/**
 * The door to The Midnight Club from the guest page (app/i/[slug]/page.tsx). The experience is imported
 * from here, a client component, so its code and its stylesheet load only when a club invitation is
 * shown: imported from the server page itself, Next.js puts its styles into the stylesheet every
 * invitation loads. Still drawn on the server, with its styles linked in the first response.
 */
const ClubGuest = dynamic(() => import("./ClubGuest"));

export default function ClubEntry(props: ComponentProps<typeof ClubGuestType>) {
  return <ClubGuest {...props} />;
}
