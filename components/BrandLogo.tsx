import { BrandIcon, FullLogo, StackedLogo } from "@/components/BrandMarks";
import { logoUrl, type SiteSettings } from "@/lib/settings";

/**
 * The site's logo in the header, the admin and the footer. A logo uploaded in the admin settings comes first;
 * a site renamed in the settings shows the brand icon with its new name; otherwise the Nimantran Studio logo:
 * the horizontal one in headers, and in the footer the primary one, stacked, with the tagline. Each takes the
 * text colour around it (maroon or ink on ivory, gold on ink). The link around it gives the name to screen readers.
 */
export default function BrandLogo({ s, size = "head" }: { s: SiteSettings; size?: "head" | "foot" }) {
  if (s.logoVersion) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="logoimg" src={logoUrl(s)} alt="" />;
  }
  if (!isNimantran(s)) {
    return (
      <span className={`brandname ${size}`}>
        <BrandIcon />
        <span>{s.siteName}</span>
      </span>
    );
  }
  if (size === "head") return <FullLogo />;
  // The tagline needs 280px; on the narrowest phones the footer shows the logo without it (shell.css).
  return (
    <>
      <StackedLogo className="withtag" />
      <StackedLogo tagline={false} className="bare" />
    </>
  );
}

/** True while the site still goes by the name the wordmark spells. */
export function isNimantran(s: SiteSettings): boolean {
  return s.siteName.trim().toLowerCase() === "nimantran";
}
