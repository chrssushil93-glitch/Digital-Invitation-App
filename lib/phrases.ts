import { G, type GuestStrings } from "./i18n";
import { LANGS, type Lang } from "./langs";
import { packOf } from "./lang";
import { cats, catLabel, longSampleFor, SAMPLE_OCCASIONS, sampleFor, type Sample } from "./designs";
import { EVENT_KINDS, formatDate, formatShortDate, formatTime, kindName } from "./details";
import { SAMPLE_NAMES } from "./fonts";
import { tr, type L10n } from "./doc";
import * as TEMPLATES from "./templates";
import * as CARDART from "./cardart";

/**
 * Every phrase an invitation can show, in every language, for the review page (/design/phrases): one row per
 * phrase, one cell per language, each cell what a card or a guest page shows in that language (through the
 * same functions the cards use). The sections follow the language packs in lib/lang.
 */
export type PhraseRow = { key: string; label: string; values: Record<Lang, string> };
export type PhraseSection = { id: string; title: string; where: string; rows: PhraseRow[] };

const each = (f: (l: Lang) => string): Record<Lang, string> =>
  Object.fromEntries(LANGS.map((l) => [l.id, f(l.id)])) as Record<Lang, string>;

/**
 * The templates' and the card editor's own lines, by their English text: every { en, hi?, mr? } in
 * lib/templates.ts and lib/cardart.ts, as the packs' phrases are keyed (tests/checks/02-packs.cjs).
 */
function cardLines(): Map<string, L10n[]> {
  const out = new Map<string, L10n[]>();
  const seen = new WeakSet<object>();
  const walk = (v: unknown) => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    const o = v as Record<string, unknown>;
    if (typeof o.en === "string" && Object.keys(o).every((k) => k === "en" || k === "hi" || k === "mr")) {
      out.set(o.en, [...(out.get(o.en) ?? []), o as L10n]);
      return;
    }
    Object.values(o).forEach(walk);
  };
  walk(TEMPLATES);
  walk(CARDART);
  return out;
}

const FIELDS: [keyof Sample, string][] = [["n1", "first name"], ["n2", "second name"], ["time_text", "time"], ["venue", "venue"], ["msg", "message"]];

export function phraseTable(): PhraseSection[] {
  const lines = [...cardLines()];
  const guestKeys = Object.keys(G.en) as (keyof GuestStrings)[];
  return [
    {
      id: "guest", title: "The guest page", where: "English, Hindi and Marathi in lib/i18n.ts; the others under guest in their pack.",
      rows: guestKeys.map((k) => ({ key: k, label: k, values: each((l) => G[l][k]) })),
    },
    {
      id: "occ", title: "Occasions", where: "English, Hindi and Marathi in cats (lib/designs.ts); the others under occ in their pack, with the article a card line puts before them after the dot (occArt).",
      rows: cats.map((c) => ({
        key: c.id, label: c.id,
        values: each((l) => {
          const art = packOf(l)?.occArt?.[c.id];
          return art ? `${catLabel(c.id, l)} · ${art}` : catLabel(c.id, l);
        }),
      })),
    },
    {
      id: "events", title: "Functions in a programme", where: "English, Hindi and Marathi in EVENT_KINDS (lib/details.ts); the others in lib/lang/clock.ts.",
      rows: EVENT_KINDS.map((k) => ({ key: k.id, label: k.id, values: each((l) => kindName(k.id, l)) })),
    },
    {
      id: "phrases", title: "Lines on the cards", where: "English, Hindi and Marathi with each template (lib/templates.ts) and the card editor's ready-made lines (lib/cardart.ts); the others under phrases in their pack, keyed by the English line. Where two templates word a line differently in Hindi or Marathi, both are shown.",
      rows: lines.map(([en, list], i) => ({ key: en, label: String(i + 1), values: each((l) => [...new Set(list.map((t) => tr(t, l)))].join(" / ")) })),
    },
    {
      id: "time", title: "Dates and times", where: "formatDate and formatTime in lib/details.ts; the newer languages' words around a time in lib/lang/clock.ts.",
      rows: [
        { key: "date", label: "a date", values: each((l) => formatDate("2027-02-06", l)) },
        { key: "short", label: "a short date", values: each((l) => formatShortDate("2027-02-06", l)) },
        { key: "morning", label: "9:30 in the morning", values: each((l) => formatTime("09:30", l)) },
        { key: "afternoon", label: "1 in the afternoon", values: each((l) => formatTime("13:00", l)) },
        { key: "evening", label: "7:30 in the evening", values: each((l) => formatTime("19:30", l)) },
        { key: "whole", label: "7 in the evening", values: each((l) => formatTime("19:00", l)) },
        { key: "range", label: "7:30 to 11 at night", values: each((l) => formatTime("19:30", l, "23:00")) },
      ],
    },
    {
      id: "samples", title: "Sample details", where: "What a new invitation starts with. English, Hindi and Marathi in lib/designs.ts; the others under samples in their pack.",
      rows: SAMPLE_OCCASIONS.flatMap((o) =>
        FIELDS.filter(([f]) => sampleFor(o, "en")[f]).map(([f, name]) => ({ key: `${o}.${f}`, label: `${catLabel(o)}: ${name}`, values: each((l) => sampleFor(o, l)[f]) })),
      ),
    },
    {
      id: "long", title: "Long details", where: "Only on the template sheet, to check that cards hold long text. English, Hindi and Marathi in lib/designs.ts; the others under long in their pack.",
      rows: FIELDS.map(([f, name]) => ({ key: f, label: name, values: each((l) => longSampleFor(l)[f]) })),
    },
    {
      id: "names", title: "Names in the font picker", where: "SAMPLE_NAMES in lib/fonts.ts; the others under names in their pack.",
      rows: [{ key: "names", label: "two names", values: each((l) => SAMPLE_NAMES[l]) }],
    },
  ];
}
