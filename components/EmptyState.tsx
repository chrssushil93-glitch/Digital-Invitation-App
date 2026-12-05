import Link from "next/link";

export type EmptyArt = "envelope" | "door" | "pen" | "guests" | "search" | "calendar" | "heart" | "chart";

type Action = { href: string; label: string; ghost?: boolean };

/**
 * An empty screen is an invitation to act: a small line drawing, what is missing, and the next step.
 * The drawings share one hand: 1.5px ink lines with a single gold detail.
 */
export default function EmptyState({
  art, title, body, actions = [], compact = false, children,
}: { art: EmptyArt; title: string; body?: string; actions?: Action[]; compact?: boolean; children?: React.ReactNode }) {
  return (
    <div className={compact ? "empty compact" : "empty"}>
      <EmptyArtwork art={art} />
      <h2 className="h3">{title}</h2>
      {body && <p className="note">{body}</p>}
      {children}
      {actions.length > 0 && (
        <div className="row center">
          {actions.map((a) => (
            <Link key={a.href + a.label} className={a.ghost ? "btn ghost" : "btn"} href={a.href}>{a.label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmptyArtwork({ art }: { art: EmptyArt }) {
  return (
    <svg className="emptyart" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      <ellipse cx="80" cy="108" rx="52" ry="5" className="ea-shadow" />
      {ART[art]}
    </svg>
  );
}

const ART: Record<EmptyArt, React.ReactNode> = {
  envelope: (
    <g>
      <rect x="34" y="30" width="92" height="64" rx="6" className="ea-paper" />
      <path d="M36 34l44 33 44-33" className="ea-line" />
      <path d="M36 92l30-26M124 92l-30-26" className="ea-line soft" />
      <circle cx="80" cy="67" r="9" className="ea-seal" />
      <path d="M76.5 67h7M80 63.5v7" className="ea-on-seal" />
      <path d="M126 18l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" className="ea-gold" />
    </g>
  ),
  door: (
    <g>
      <path d="M46 100V48a34 34 0 0 1 68 0v52z" className="ea-paper" />
      <path d="M54 100V50a26 26 0 0 1 26-26v76" className="ea-line" />
      <path d="M80 24a26 26 0 0 1 26 26v50l-12 4V54a18 18 0 0 0-14-18" className="ea-line soft" />
      <circle cx="74" cy="66" r="2" className="ea-goldfill" />
      <path d="M80 14v-6M64 18l-3-5M96 18l3-5" className="ea-gold" />
    </g>
  ),
  pen: (
    <g>
      <rect x="30" y="34" width="84" height="60" rx="5" className="ea-paper" transform="rotate(-6 72 64)" />
      <path d="M44 56h40M44 66h52M44 76h28" className="ea-line soft" transform="rotate(-6 72 64)" />
      <path d="M118 22l14 14-38 38-18 4 4-18z" className="ea-paper" />
      <path d="M118 22l14 14M80 78l4-18 34-38M94 74l-14 4" className="ea-line" />
      <circle cx="99" cy="55" r="2.4" className="ea-goldfill" />
    </g>
  ),
  guests: (
    <g>
      <circle cx="56" cy="50" r="12" className="ea-paper" />
      <path d="M34 94c2-14 11-22 22-22s20 8 22 22" className="ea-paper" />
      <circle cx="104" cy="50" r="12" className="ea-paper" />
      <path d="M82 94c2-14 11-22 22-22s20 8 22 22" className="ea-paper" />
      <circle cx="80" cy="42" r="14" className="ea-paper strong" />
      <path d="M54 96c2-17 13-27 26-27s24 10 26 27" className="ea-paper strong" />
      <path d="M74 42h12" className="ea-gold" />
    </g>
  ),
  search: (
    <g>
      <rect x="30" y="28" width="70" height="70" rx="6" className="ea-paper" />
      <path d="M42 46h34M42 56h46M42 66h24" className="ea-line soft" />
      <circle cx="102" cy="64" r="20" className="ea-paper strong" />
      <path d="M116 78l16 16" className="ea-line thick" />
      <path d="M94 60a9 9 0 0 1 9-7" className="ea-gold" />
    </g>
  ),
  calendar: (
    <g>
      <rect x="38" y="26" width="84" height="72" rx="7" className="ea-paper" />
      <path d="M38 44h84" className="ea-line" />
      <path d="M58 20v12M102 20v12" className="ea-line" />
      <path d="M52 58h8M68 58h8M84 58h8M100 58h8M52 72h8M68 72h8M100 72h8M52 86h8M68 86h8" className="ea-line soft" />
      <circle cx="88" cy="76" r="8" className="ea-seal" />
      <path d="M88 70v12M82 76h12" className="ea-on-seal" />
    </g>
  ),
  heart: (
    <g>
      <rect x="44" y="24" width="72" height="78" rx="6" className="ea-paper" />
      <path d="M80 82s-20-12-20-26a10 10 0 0 1 20-3 10 10 0 0 1 20 3c0 14-20 26-20 26z" className="ea-seal" />
      <path d="M124 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" className="ea-gold" />
    </g>
  ),
  chart: (
    <g>
      <rect x="30" y="26" width="100" height="72" rx="7" className="ea-paper" />
      <path d="M44 84h72" className="ea-line soft" />
      <path d="M50 84V70M64 84V58M78 84V64M92 84V48M106 84V40" className="ea-line thick" />
      <path d="M48 62l16-10 14 6 14-16 14-6" className="ea-gold" />
    </g>
  ),
};
