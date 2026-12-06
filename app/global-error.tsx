"use client";
import { BRAND, GLYPH, PLATE, VIEWBOX } from "@/lib/brand";

/**
 * The last resort, for a failure in the site's own frame (the root layout). Nothing else is loaded here,
 * so the page carries its own few styles, in the site's colours, light and dark, and its own copy of the
 * monogram. Trying again reloads the whole page, since the frame itself has to be drawn afresh.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>This page didn’t load</title>
        <style>{`
          :root{color-scheme:light dark;--bg:#faf9f6;--fg:#242321;--muted:#6b6760;--brand:#5e202b;--on-brand:#dfbd7f}
          @media (prefers-color-scheme: dark){:root{--bg:#191817;--fg:#f2efe9;--muted:#a9a49c;--brand:#6b2532;--on-brand:#e8c98c}}
          body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:var(--bg);color:var(--fg);
            font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
          main{max-width:420px;text-align:center}
          svg{display:block;width:48px;height:48px;margin:0 auto 28px}
          h1{font-family:"Playfair Display",Georgia,serif;font-weight:400;font-size:28px;margin:0 0 12px}
          p{color:var(--muted);line-height:1.6;margin:0 0 20px}
          small{display:block;margin:0 0 20px;color:var(--muted);font-family:ui-monospace,Menlo,monospace}
          button{font:inherit;font-weight:600;color:var(--on-brand);background:var(--brand);border:0;border-radius:999px;min-height:44px;padding:0 22px;cursor:pointer}
          button:focus-visible{outline:3px solid #b79a70;outline-offset:2px}
        `}</style>
      </head>
      <body>
        <main>
          <svg viewBox={VIEWBOX.mark} aria-hidden="true" focusable="false">
            <rect width={PLATE.size} height={PLATE.size} rx={PLATE.r} fill={BRAND.maroon} />
            <path d={GLYPH} fill={BRAND.gold} />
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
