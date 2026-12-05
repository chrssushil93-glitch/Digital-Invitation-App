import { BRAND, VIEWBOX } from "@/lib/brand";
import { WordmarkLetters } from "@/components/BrandLogo";

/**
 * The opening screen of a visit (and of every launch of the installed app): the न is drawn onto its
 * maroon plate the way Devanagari is written, the top bar first and then the letter hanging from it,
 * the plate catches the light, and the name settles in below. About two seconds; a tap skips it.
 *
 * Hidden unless the head script in app/layout.tsx sets <html data-intro> before the first paint,
 * so a page never flashes behind it; that script also decides when it is shown, and ends it.
 * Decorative only: screen readers go straight to the page.
 */
export default function AppIntro({ name }: { name: string | null }) {
  return (
    <div className="intro" aria-hidden="true">
      <div className="introlock">
        <div className="intromark">
          <svg viewBox={VIEWBOX.mark} focusable="false">
            <use href="#nm-plate" fill={BRAND.maroon} />
            <use href="#nm-glyph" fill={BRAND.gold} />
          </svg>
          <i className="introbar" />
          <i className="introbody" />
          <i className="introshine" />
        </div>
        {name === null ? (
          <svg className="introword" viewBox={VIEWBOX.word} focusable="false">
            <WordmarkLetters />
          </svg>
        ) : (
          <span className="introname">{name}</span>
        )}
      </div>
    </div>
  );
}
