import type { Metadata } from "next";
import "./globals.css";
import AuthHashHandler from "@/components/AuthHashHandler";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: { default: s.siteName, template: `%s · ${s.siteName}` }, description: s.metaDescription };
}

// Applies a saved light/dark choice before the first paint (no flash). Without one, CSS follows the device.
const THEME_SCRIPT = `try{var t=localStorage.getItem("nm-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The theme script sets data-theme on <html> before React loads, so React must not object to it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Hind:wght@400;500;600&family=Rozha+One&display=swap"
        />
      </head>
      <body>
        <AuthHashHandler />
        {children}
      </body>
    </html>
  );
}
