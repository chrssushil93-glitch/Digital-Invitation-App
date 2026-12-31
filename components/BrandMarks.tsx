import { BRAND, ICON, STACK, STUDIO, SYMBOL, TAGLINE, VIEWBOX, WORD } from "@/lib/brand";

/**
 * The Nimantran Studio logo's pieces (lib/brand.ts), drawn once per page by <BrandSprite> in the root layout. The
 * logos below draw them with <use>, so a page carries the artwork once however many logos it shows. The logos
 * are decorative: the link or text around each one names it.
 */
export function BrandSprite() {
  return (
    <svg className="sprite" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <g id="nm-symbol">{SYMBOL.map((p) => <path key={p.id} id={`nm-s-${p.id}`} d={p.d} />)}</g>
        <g id="nm-word">{WORD.map((p) => <path key={p.id} id={`nm-w-${p.id}`} d={p.d} />)}</g>
        <g id="nm-studio">{STUDIO.map((p) => <path key={p.id} id={`nm-t-${p.id}`} d={p.d} />)}</g>
        <linearGradient id="nm-icon-tile" gradientUnits="userSpaceOnUse" x1="256" y1="0" x2="256" y2="512">
          <stop offset="0" stopColor={BRAND.maroon} />
          <stop offset="1" stopColor={BRAND.maroonDeep} />
        </linearGradient>
        <symbol id="nm-icon" viewBox={VIEWBOX.icon}>
          <rect width={ICON.size} height={ICON.size} rx={ICON.r} fill="url(#nm-icon-tile)" />
          <g fill={BRAND.gold}>{ICON.paths.map((p) => <path key={p.id} d={p.d} />)}</g>
        </symbol>
      </defs>
    </svg>
  );
}

const cx = (base: string, extra?: string) => (extra ? `${base} ${extra}` : base);
export const matrix = (m: readonly number[]) => `matrix(${m.join(" ")})`;

/** The horizontal logo (symbol, "Nimantran" and STUDIO side by side), in the text colour around it. */
export function FullLogo({ className }: { className?: string }) {
  return (
    <svg className={cx("fulllogo", className)} viewBox={VIEWBOX.full} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <use href="#nm-symbol" />
        <use href="#nm-word" />
        <use href="#nm-studio" />
      </g>
    </svg>
  );
}

/** The tagline as the stacked logo sets it: Playfair Display Italic, tracked to the artwork's width. */
export function Tagline({ className }: { className?: string }) {
  const t = STACK.tagline;
  return (
    <text className={cx("logotag", className)} x={t.x} y={t.y} fontSize={t.size} textLength={t.length} lengthAdjust="spacing" textAnchor="middle">
      {TAGLINE}
    </text>
  );
}

/**
 * The primary logo: the symbol over "Nimantran" over STUDIO, and the tagline, in the text colour around it.
 * Without the tagline (tagline={false}) for spaces under 280px, the sheet's smallest size with it.
 */
export function StackedLogo({ className, tagline = true }: { className?: string; tagline?: boolean }) {
  return (
    <svg className={cx("stackedlogo", className)} viewBox={tagline ? VIEWBOX.stacked : VIEWBOX.stackedBare} aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <use href="#nm-symbol" transform={matrix(STACK.symbol)} />
        <use href="#nm-word" transform={matrix(STACK.word)} />
        <use href="#nm-studio" transform={matrix(STACK.studio)} />
        {tagline && <Tagline />}
      </g>
    </svg>
  );
}

/** The small icon: the symbol, simplified, in gold on its maroon tile (as in browser tabs). */
export function BrandIcon({ className }: { className?: string }) {
  return (
    <svg className={cx("brandicon", className)} viewBox={VIEWBOX.icon} aria-hidden="true" focusable="false">
      <use href="#nm-icon" />
    </svg>
  );
}
