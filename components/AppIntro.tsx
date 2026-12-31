import { BrandIcon, Tagline, matrix } from "@/components/BrandMarks";
import { STACK, STUDIO, SYMBOL, VIEWBOX, WORD } from "@/lib/brand";

/**
 * The opening screen of a visit (and of every launch of the installed app), gold on ink: the dove swoops in
 * with the invitation, the N's right stroke rises, the dove's eye opens, the seal is stamped and the invitation
 * rings out, three lines one after another; then "Nimantran" settles letter by letter, STUDIO's rules draw
 * outwards and the tagline appears. About two seconds; a tap skips it. A renamed site shows the brand icon
 * and its own name instead.
 *
 * Hidden unless the head script in app/layout.tsx sets <html data-intro> before the first paint,
 * so a page never flashes behind it; that script also decides when it is shown, and ends it.
 * Decorative only: screen readers go straight to the page. The parts come from <BrandSprite>.
 */
export default function AppIntro({ name }: { name: string | null }) {
  return (
    <div className="intro" aria-hidden="true">
      {name === null ? (
        <svg className="introlock" viewBox={VIEWBOX.stacked} focusable="false">
          <g transform={matrix(STACK.symbol)}>
            {SYMBOL.map((p) => (
              <use key={p.id} className={`introsym is-${p.id}`} href={`#nm-s-${p.id}`} />
            ))}
          </g>
          <g transform={matrix(STACK.word)}>
            {WORD.map((p, i) => (
              <use key={p.id} className="introletter" href={`#nm-w-${p.id}`} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </g>
          <g transform={matrix(STACK.studio)}>
            {STUDIO.map((p) => (
              <use key={p.id} className={p.id.startsWith("rule") ? `introrule is-${p.id}` : "introstudio"} href={`#nm-t-${p.id}`} />
            ))}
          </g>
          <Tagline className="introtag" />
        </svg>
      ) : (
        <div className="introlock is-name">
          <BrandIcon className="introicon" />
          <span className="introname">{name}</span>
        </div>
      )}
    </div>
  );
}
