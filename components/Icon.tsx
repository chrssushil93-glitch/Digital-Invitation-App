import { CATEGORY_ICON, ICONS, type IconName } from "@/lib/icons";
import type { CategoryId } from "@/lib/designs";

/** One of the site's line icons (lib/icons.ts). Decorative: the text next to it says what it is. */
export default function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className ? `ic ${className}` : "ic"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

/**
 * A category's round seal: its icon in its two colours. On a neutral background the seal is the
 * category colour with a light icon; on the category's own colour (tiles, page band) it flips.
 */
export function CatMark({ id, a, b, className }: { id: CategoryId; a: string; b: string; className?: string }) {
  return (
    <span className={className ? `catmark ${className}` : "catmark"} style={{ "--ca": a, "--cb": b } as React.CSSProperties} aria-hidden="true">
      <Icon name={CATEGORY_ICON[id]} />
    </span>
  );
}
