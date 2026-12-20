"use client";
import dynamic from "next/dynamic";

/**
 * The club dashboard, fetched only on a Midnight Club invitation's studio page, so a host editing a card
 * never downloads it. The server still draws it; its code and styles follow with the page.
 */
const ClubStudio = dynamic(() => import("./ClubStudio"));
export default ClubStudio;
