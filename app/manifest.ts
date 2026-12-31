import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";

// The admin can rename the site, so the app's name is read from the settings (refreshed every few minutes).
export const revalidate = 300;

/** Lets phones and computers install the site as an app (home screen icon, full screen, its own window). */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  return {
    id: "/",
    name: s.siteName,
    short_name: s.siteName.slice(0, 12),
    description: s.metaDescription,
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The phone's splash screen while the app starts: the brand's ink, with the gold logo, which the intro then continues.
    background_color: "#171411",
    theme_color: "#171411",
    categories: ["lifestyle", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Create an invitation", short_name: "Create", url: "/create", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My invitations", short_name: "My invites", url: "/studio/invitations", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
