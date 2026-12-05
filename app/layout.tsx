import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppIntro from "@/components/AppIntro";
import AuthHashHandler from "@/components/AuthHashHandler";
import { BrandSprite, isNimantran } from "@/components/BrandLogo";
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
    { media: "(prefers-color-scheme: dark)", color: "#151110" },
  ],
};

// Before the first paint: applies a saved light/dark choice (no flash; without one, CSS follows the device),
// gives the browser's bars the colour of what is on screen (the intro, or the chosen theme), and keeps the
// browser's "install app" offer for the install button (lib/pwa.ts) in case it arrives before the page is interactive.
const HEAD_SCRIPT = `try{var t=localStorage.getItem("nm-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}
window.__nmTc=function(){var d=document.documentElement,t=d.dataset.theme;document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){if(m.dataset.c==null)m.dataset.c=m.getAttribute("content")||"";m.setAttribute("content",d.dataset.intro||t==="dark"?"#151110":t==="light"?"#fbf6f1":m.dataset.c)})};
document.addEventListener("DOMContentLoaded",window.__nmTc);
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__nmBip=e;window.dispatchEvent(new Event("nm-bip"))});`;

// The logo intro (components/AppIntro.tsx): once per visit (each launch of the installed app is a new
// visit), not on guests' invitations (they open with their own doors), the admin pages or signing in,
// not for people who ask for less motion, and not in automated browsers. A tap or a key skips it.
const INTRO_SCRIPT = `(function(){try{var d=document.documentElement;
if(/^\\/(i|admin|auth|api|demo|login)(\\/|$)/.test(location.pathname)||navigator.webdriver||matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("nm-intro"))return;
sessionStorage.setItem("nm-intro","1");d.dataset.intro="on";
var done=function(){if(!d.dataset.intro)return;delete d.dataset.intro;window.__nmTc();removeEventListener("pointerdown",skip,true);removeEventListener("keydown",skip,true)};
var skip=function(){if(d.dataset.intro!=="on")return;d.dataset.intro="out";setTimeout(done,350)};
addEventListener("pointerdown",skip,true);addEventListener("keydown",skip,true);setTimeout(done,2500)}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  // An uploaded logo replaces the Nimantran one, so the intro (which draws that logo) is left out.
  const intro = !s.logoVersion;
  return (
    // The head script sets data-theme on <html> before React loads, so React must not object to it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: intro ? HEAD_SCRIPT + "\n" + INTRO_SCRIPT : HEAD_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Hind:wght@400;500;600&family=Rozha+One&display=swap"
        />
      </head>
      <body>
        <BrandSprite />
        {intro && <AppIntro name={isNimantran(s) ? null : s.siteName} />}
        <AuthHashHandler />
        <PwaSetup />
        {children}
      </body>
    </html>
  );
}
