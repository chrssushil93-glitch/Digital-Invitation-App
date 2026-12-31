"use client";
import { BRAND, ICON, VIEWBOX } from "@/lib/brand";

/**
 * The last resort, for a failure in the site's own frame (the root layout). Nothing else is loaded here,
 * so the page carries its own few styles, in the brand's colours, light and dark, and its own copy of the
 * brand icon. Trying again reloads the whole page, since the frame itself has to be drawn afresh.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>This page didn’t load</title>
        <style>{`
          :root{color-scheme:light dark;--bg:#F5F0E6;--fg:#171411;--muted:#675D54;--brand:#8C1F1D;--on-brand:#F5F0E6;--ring:#8C1F1D}
          @media (prefers-color-scheme: dark){:root{--bg:#171411;--fg:#F5F0E6;--muted:#B4AA9C;--brand:#9B2522;--on-brand:#F5F0E6;--ring:#D4AF72}}
          body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:var(--bg);color:var(--fg);
            font-family:"Montserrat",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
          main{max-width:420px;text-align:center}
          svg{display:block;width:56px;height:56px;margin:0 auto 28px}
          h1{font-family:"Playfair Display",Georgia,serif;font-weight:400;font-size:28px;margin:0 0 12px}
          p{color:var(--muted);line-height:1.6;margin:0 0 20px}
          small{display:block;margin:0 0 20px;color:var(--muted);font-family:ui-monospace,Menlo,monospace}
          button{font:inherit;font-weight:600;color:var(--on-brand);background:var(--brand);border:0;border-radius:999px;min-height:44px;padding:0 22px;cursor:pointer}
          button:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
        `}</style>
      </head>
      <body>
        <main>
          <svg viewBox={VIEWBOX.icon} aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id="ge-tile" gradientUnits="userSpaceOnUse" x1="256" y1="0" x2="256" y2="512">
                <stop offset="0" stopColor={BRAND.maroon} />
                <stop offset="1" stopColor={BRAND.maroonDeep} />
              </linearGradient>
            </defs>
            <rect width={ICON.size} height={ICON.size} rx={ICON.r} fill="url(#ge-tile)" />
            <g fill={BRAND.gold}>{ICON.paths.map((p) => <path key={p.id} d={p.d} />)}</g>
          </svg>
          <h1>This page didn’t load</h1>
          <p>Something went wrong on our side. Try again in a moment.</p>
          {error.digest && <small>Reference {error.digest}</small>}
          <button type="button" onClick={() => location.reload()}>Try again</button>
        </main>
      </body>
    </html>
  );
}
