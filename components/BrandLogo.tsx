import { BRAND, GLYPH, LETTERS, PLATE, VIEWBOX } from "@/lib/brand";
import { logoUrl, type SiteSettings } from "@/lib/settings";

/**
 * The logo's shapes, once per page (root layout); the logos below draw them with <use>, so each
 * page carries the paths only once however many logos it shows.
 */
export function BrandSprite() {
  return (
    <svg className="sprite" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <rect id="nm-plate" width={PLATE.size} height={PLATE.size} rx={PLATE.r} />
        <path id="nm-glyph" d={GLYPH} />
        {LETTERS.map((d, i) => (
          <path key={i} id={`nm-l${i}`} d={d} />
        ))}
      </defs>
    </svg>
  );
}

/** "Nimantran", letter by letter, in the text colour around it. */
export function WordmarkLetters() {
  return (
    <>
      {LETTERS.map((_, i) => (
        <use key={i} href={`#nm-l${i}`} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </>
  );
}

/** The monogram: a gold न on a maroon plate. Decorative; the link or text around it names it. */
export function Monogram({ className }: { className?: string }) {
  return (
    <svg className={className ? `monogram ${className}` : "monogram"} viewBox={VIEWBOX.mark} aria-hidden="true" focusable="false">
      <use href="#nm-plate" fill={BRAND.maroon} />
      <use href="#nm-glyph" fill={BRAND.gold} />
    </svg>
  );
}

/** The full logo: the monogram and the "Nimantran" wordmark, which takes the text colour around it. */
export function FullLogo({ className }: { className?: string }) {
  return (
    <svg className={className ? `fulllogo ${className}` : "fulllogo"} viewBox={VIEWBOX.full} aria-hidden="true" focusable="false">
      <use href="#nm-plate" fill={BRAND.maroon} />
      <use href="#nm-glyph" fill={BRAND.gold} />
      <g fill="currentColor">
        <WordmarkLetters />
      </g>
    </svg>
  );
}

/**
 * The site's logo in the header and footer. A logo uploaded in the admin settings comes first; a site
 * renamed in the settings shows the monogram with its new name; otherwise the full Nimantran logo.
 * The link around it gives the name to screen readers.
 */
export default function BrandLogo({ s, size = "head" }: { s: SiteSettings; size?: "head" | "foot" }) {
  if (s.logoVersion) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="logoimg" src={logoUrl(s)} alt="" />;
  }
  if (!isNimantran(s)) {
    return (
      <span className={`brandname ${size}`}>
        <Monogram />
        <span>{s.siteName}</span>
      </span>
    );
  }
  return <FullLogo className={size} />;
}

/** True while the site still goes by the name the wordmark spells. */
export function isNimantran(s: SiteSettings): boolean {
  return s.siteName.trim().toLowerCase() === "nimantran";
}
