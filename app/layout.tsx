import type { Metadata, Viewport } from "next";
import { DM_Sans, Hind, Montserrat, Playfair_Display, Poppins, Rozha_One, Tiro_Devanagari_Hindi } from "next/font/google";
// The design system, in cascade order: tokens, base, shared components, the app shell, then each area's own rules.
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/shell.css";
import "./styles/marketing.css";
import "./styles/account.css";
import "./styles/studio.css";
import "./styles/host.css";
import "./styles/gallery.css";
import "./styles/invite.css";
import "./styles/editor.css";
import "./styles/admin.css";
import "./styles/intro.css";
import AppIntro from "@/components/AppIntro";
import AuthHashHandler from "@/components/AuthHashHandler";
import { isNimantran } from "@/components/BrandLogo";
import { BrandSprite } from "@/components/BrandMarks";
import PwaSetup from "@/components/PwaSetup";
import { templateFontVars } from "./fonts";
import { getSettings } from "@/lib/settings";

// Fonts are served from this site (no request to Google from a guest's phone) and swap in without a layout jump.
// The brand's faces: Playfair Display for headings, Montserrat for text, Poppins for Hindi and Marathi (in both
// stacks, after the Latin face, so it draws only Devanagari). Only Playfair Display and Montserrat are preloaded.
// DM Sans, Tiro Devanagari Hindi, Hind and Rozha One stay for the invitation designs, which use them; they download
// only when a page first uses one of their letters.
const sans = Montserrat({ subsets: ["latin", "latin-ext"], variable: "--f-montserrat", display: "swap" });
const serif = Playfair_Display({ subsets: ["latin", "latin-ext"], style: ["normal", "italic"], variable: "--f-playfair", display: "swap" });
// Next 14's list has only Poppins' Latin subsets, but Google also serves its Devanagari one, and it is kept.
const deva = Poppins({ weight: ["400", "500", "600"], variable: "--f-poppins", display: "swap", preload: false });
const cardSans = DM_Sans({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--f-dmsans", display: "swap", preload: false });
const serifDeva = Tiro_Devanagari_Hindi({ weight: "400", subsets: ["devanagari"], variable: "--f-tiro", display: "swap", preload: false });
const sansDeva = Hind({ weight: ["400", "500", "600"], subsets: ["devanagari", "latin"], variable: "--f-hind", display: "swap", preload: false });
const legacy = Rozha_One({ weight: "400", subsets: ["devanagari", "latin"], variable: "--f-rozha", display: "swap", preload: false });
const fontVars = [sans, serif, deva, cardSans, serifDeva, sansDeva, legacy].map((f) => f.variable).join(" ") + " " + templateFontVars;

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
    { media: "(prefers-color-scheme: light)", color: "#F5F0E6" },
    { media: "(prefers-color-scheme: dark)", color: "#171411" },
  ],
};

// Before the first paint: applies a saved light/dark choice (no flash; without one, CSS follows the device),
// gives the browser's bars the colour of what is on screen (the intro, or the chosen theme), and keeps the
// browser's "install app" offer for the install button (lib/pwa.ts) in case it arrives before the page is interactive.
const HEAD_SCRIPT = `try{var t=localStorage.getItem("nm-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}
window.__nmTc=function(){var d=document.documentElement,t=d.dataset.theme;document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){if(m.dataset.c==null)m.dataset.c=m.getAttribute("content")||"";m.setAttribute("content",d.dataset.intro?"#171411":t==="dark"?"#171411":t==="light"?"#F5F0E6":m.dataset.c)})};
document.addEventListener("DOMContentLoaded",window.__nmTc);
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__nmBip=e;window.dispatchEvent(new Event("nm-bip"))});`;

// The logo intro (components/AppIntro.tsx): once per visit (each launch of the installed app is a new
// visit), not on guests' invitations (they open with their own doors) or their previews, the admin pages or signing in,
// not for people who ask for less motion, and not in automated browsers. A tap or a key skips it.
const INTRO_SCRIPT = `(function(){try{var d=document.documentElement;
if(/^\\/(i|admin|auth|api|demo|login|preview)(\\/|$)/.test(location.pathname)||navigator.webdriver||matchMedia("(prefers-reduced-motion: reduce)").matches||sessionStorage.getItem("nm-intro"))return;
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
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: intro ? HEAD_SCRIPT + "\n" + INTRO_SCRIPT : HEAD_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <BrandSprite />
        {intro && <AppIntro name={isNimantran(s) ? null : s.siteName} />}
        <AuthHashHandler />
        <PwaSetup />
        {children}
      </body>
    </html>
  );
}
