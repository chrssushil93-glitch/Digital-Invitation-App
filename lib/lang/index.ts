import type { NewLang } from "../langs";
import type { Pack } from "./pack";
import gu from "./gu";
import ta from "./ta";
import kn from "./kn";
import te from "./te";
import ml from "./ml";
import bn from "./bn";
import pa from "./pa";
import de from "./de";
import { es, esMX } from "./es";

export type { Pack, TimeWords } from "./pack";

/** The wording of the ten newer languages (English, Hindi and Marathi keep theirs where they always were). */
export const PACKS: Record<NewLang, Pack> = { gu, ta, kn, te, ml, bn, pa, es, "es-MX": esMX, de };

/** A language's pack, or undefined for English, Hindi, Marathi and unknown codes. */
export function packOf(lang: string): Pack | undefined {
  return Object.prototype.hasOwnProperty.call(PACKS, lang) ? PACKS[lang as NewLang] : undefined;
}
