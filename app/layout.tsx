import type { Metadata, Viewport } from "next";
import "./globals.css";
import AuthHashHandler from "@/components/AuthHashHandler";
import PwaSetup from "@/components/PwaSetup";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: s.siteName, template: `%s · ${s.siteName}` },
    description: s.metaDescription,
    applicationName: s.siteName,
    // Added to an iPhone's home screen, the site opens full screen like an app.
    appleWebApp: { capable: true, title: s.siteName, statusBarStyle: "default" },
  };
}

// The browser's bars take the page's colour (light or dark), and pages run under a phone's rounded corners and notch.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#16080b" },
  ],
};

// Before the first paint: applies a saved light/dark choice (no flash; without one, CSS follows the device),
// gives the browser's bars the chosen colour, and keeps the browser's "install app" offer for the
// install button (lib/pwa.ts) in case it arrives before the page is interactive.
const HEAD_SCRIPT = `try{var t=localStorage.getItem("nm-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}
window.__nmTc=function(){var t=document.documentElement.dataset.theme;if(t!=="light"&&t!=="dark")return;var c=t==="dark"?"#16080b":"#fbf6f1";document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content",c)})};
document.addEventListener("DOMContentLoaded",window.__nmTc);
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__nmBip=e;window.dispatchEvent(new Event("nm-bip"))});`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The head script sets data-theme on <html> before React loads, so React must not object to it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HEAD_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Hind:wght@400;500;600&family=Rozha+One&display=swap"
        />
      </head>
      <body>
        <AuthHashHandler />
        <PwaSetup />
        {children}
      </body>
    </html>
  );
}
