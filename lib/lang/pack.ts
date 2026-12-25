import type { GuestStrings } from "../i18n";
import type { Sample } from "../designs";

/** How a language writes a clock time (read by formatClock and formatTime). */
export type TimeWords = {
  /** "period": a time-of-day word before a 12-hour time (સાંજે 7:30); "ampm": a 12-hour time with am/pm words; "24h": a 24-hour time. */
  clock: "period" | "ampm" | "24h";
  /** Time-of-day words by the hour each begins at, earliest first; hours before the first belong to the last. */
  periods?: [number, string][];
  /** The words after a morning and after an afternoon time. */
  ampm?: [string, string];
  /** Whole hours drop ":00" (સાંજે 7, ab 19 Uhr). */
  dropZero?: boolean;
  /** Written after a whole hour once ":00" is dropped (Bengali 7টা). */
  whole?: string;
  /** The article before the time, for one o'clock and for the other hours (la 1:00, las 7:30). */
  article?: [string, string];
  /** The time line with a start ({t}), and with a start and an end ({a}, {b}). */
  from: string;
  range: string;
};

/** Everything an invitation says in one of the newer languages, keyed like the English tables. */
export type Pack = {
  /** The guest page: the same keys as the English G.en. */
  guest: GuestStrings;
  /** Occasion names by occasion id. */
  occ: Record<string, string>;
  /** Occasion names with the article or preposition a card line puts before them, for "{occ+}" (la boda, zur Hochzeit). */
  occArt?: Record<string, string>;
  /** Function names by function kind (EVENT_KINDS); kept in lib/lang/clock.ts with the time words. */
  events: Record<string, string>;
  /** The templates' and the card editor's own lines, keyed by their English text. */
  phrases: Record<string, string>;
  /** How the language writes a time; kept in lib/lang/clock.ts. */
  time: TimeWords;
  /** Sample details by occasion (SAMPLE_OCCASIONS), for previews. */
  samples: Record<string, Sample>;
  /** Long sample details, for checking that cards hold long text. */
  long: Sample;
  /** Two names, for the name-font picker. */
  names: string;
};
