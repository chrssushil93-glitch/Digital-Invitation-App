import { IM_Fell_English, Josefin_Sans, Limelight } from "next/font/google";

// The Midnight Club's faces: Limelight for the marquee, IM Fell English for the letter and the
// fortunes, Josefin Sans for everything else. Served from this site; none is preloaded, so other
// invitations never download them (Devanagari falls through to the site's own Hindi faces).
const marquee = Limelight({ display: "swap", preload: false, subsets: ["latin"], weight: "400", variable: "--club-marquee" });
const fell = IM_Fell_English({ display: "swap", preload: false, adjustFontFallback: false, subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--club-fell" });
const sans = Josefin_Sans({ display: "swap", preload: false, subsets: ["latin"], variable: "--club-sans" });

/** Class names that define the --club-* font variables. */
export const clubFontVars = [marquee, fell, sans].map((f) => f.variable).join(" ");
