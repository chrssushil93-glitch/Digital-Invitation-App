# More Invitation Languages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Invitations in 13 languages (en, hi, mr, gu, ta, kn, te, ml, bn, pa, es, es-MX, de), each alphabet set in its own fonts, with English, Hindi and Marathi cards unchanged.

**Architecture:** A language registry (`lib/langs.ts`) and one wording pack per new language (`lib/lang/*.ts`), looked up wherever a guest-facing word is chosen today. Card text is typeset per alphabet: Google fonts by role through next/font, per-character width tables for fitting. One database check widens; the wizard gets a language choice.

**Tech Stack:** Next.js 14 App Router, TypeScript, next/font/google, Supabase (Postgres), Playwright (checks only).

**Spec:** `docs/superpowers/specs/2026-12-21-invitation-languages-design.md`

*Rewritten on 2026-12-25 after the first copy and its work were lost with a machine change. Checks now live in `tests/` and are committed, and the branch is pushed after every commit.*

## Global Constraints

- English, Hindi and Marathi wording stays where it is and reads exactly as today; their cards stay pixel-identical (336 sheet cards and the test guest pages, compared with `tests/shots/diff.cjs`).
- The host's own pages stay in English. Guest-facing words come from the invitation's language.
- New fonts: `next/font/google`, `display: "swap"`, `preload: false`, only the alphabet's subset, CSS variable `--s-<lang>-<role>`.
- Unknown or missing language codes read as English everywhere (`asLang`).
- Default copy never uses chitthi, kholo, pakka, mohalla, deewar, kismat, tota, gubbara.
- No secrets in code or tests; local keys are made up at run time and git-ignored.
- Ask the owner before the live database change and before publishing to main.

## Review Focus

1. Mixed alphabets on one card (a Tamil invitation with English names, or Hindi names on a Gujarati card): each text is set in the fonts of its own alphabet.
2. Spanish and German occasion grammar for every occasion, not only weddings ("la fiesta de", "zum Geburtstag von").
3. An invitation saved in a new language, then opened where only the old three were known (older tabs, admin lists): it still shows, as English if need be, and nothing crashes.
4. Very long names in Kannada and Telugu, whose joined consonants make words narrower than their letter count suggests: no needless shrinking, no overflow.
5. The `es-MX` code (five characters, with a hyphen) through forms, URLs, the database check and share links.

---

### Task 1: Language registry and the checks folder

**Files:** Create `lib/langs.ts`, `tests/run.cjs`, `tests/load.cjs`. Modify `lib/designs.ts` (Lang comes from langs).

**Interfaces:**
- Produces: `type Lang`, `type Script = "latn"|"deva"|"gujr"|"taml"|"knda"|"telu"|"mlym"|"beng"|"guru"`, `LANGS: LangInfo[]` (`{ id, name, own, script, locale, group: "indian"|"intl" }`), `isLang(v): v is Lang`, `asLang(v): Lang` (unknown → "en"), `langInfo(l)`, `scriptOf(l)`, `langLabel(l)` (own name), `type NewLang = Exclude<Lang,"en"|"hi"|"mr">`, `isNewLang(l)`, `SCRIPT_LANG: Record<Exclude<Script,"latn">, Lang>`, `scriptOfText(text): Script` (first Indian letter's alphabet, else "latn").

- [ ] Write `tests/run.cjs` (loads TypeScript through `typescript.transpileModule`, `@/` = repo root) with a "languages" section: 13 ids in order; `asLang("es-MX") === "es-MX"`, `asLang("xx") === "en"`, `asLang(undefined) === "en"`; `scriptOf("pa") === "guru"`; `scriptOfText("Meera & கபீர்") === "taml"`; `scriptOfText("मीरा") === "deva"`; `scriptOfText("Ana") === "latn"`.
- [ ] Run `node tests/run.cjs`. Expected: fails, `lib/langs.ts` missing.
- [ ] Write `lib/langs.ts`; `lib/designs.ts` re-exports `Lang` from it. The app's `asLang` in `lib/i18n.ts` stays three-language until Task 3.
- [ ] Run `node tests/run.cjs` and `npx tsc --noEmit`. Expected: all pass, tsc clean.
- [ ] Commit "Language registry for thirteen invitation languages" and push.

### Task 2: Wording packs for the ten new languages

**Files:** Create `lib/lang/pack.ts`, `lib/lang/{gu,ta,kn,te,ml,bn,pa,es,de}.ts` (es-MX inside es.ts), `lib/lang/index.ts`. Test: `tests/run.cjs`.

**Interfaces:**
- Produces: `type Pack = { guest: GuestStrings; occ: Record<OccId,string>; occArt?: Record<OccId,string>; events: Record<EventKindId,string>; phrases: Record<string,string>; presets: Record<PresetId,string>; time: { onwards: string; range: string; periods?: [string,string,string,string]; ampm?: [string,string] }; samples: Record<string,Sample>; long: LongSample; names: string }`; `PACKS: Record<NewLang, Pack>`; `packOf(l: Lang): Pack | undefined`.
- Keys of `phrases` are the English texts of the templates' and card art's own lines.

- [ ] Add a "packs" section: every pack has every key of the English tables (occasions, functions, phrases, presets, sample occasions); every `{…}` placeholder of the English string appears in the translation (`{occ}` may become `{occ+}` in es/es-MX/de); no pack value is empty; no Indian pack value is pure ASCII letters except names and brand words on an allow list.
- [ ] Run. Expected: fails, packs missing.
- [ ] Write the packs. Expected after: the section passes.
- [ ] Commit "Invitation wording in ten more languages" and push.

### Task 3: Use the packs wherever a guest reads a word

**Files:** Modify `lib/i18n.ts` (G for all 13, `asLang` from langs), `lib/designs.ts` (`catLabel`, `sampleFor`, `sampleDates`, `occArticle(id, lang)`), `lib/details.ts` (event names, date locales, `formatClock`, `formatTime`), `lib/doc.ts` (`tr` falls back to the pack's phrase), `lib/cardart.ts` (`textOf`), `lib/fonts.ts` (`SAMPLE_NAMES`), `lib/share.ts`, `components/DocCard.tsx` (`{occ+}`), `app/design/templates/page.tsx` (13 languages, long details per language), other places the grep for `lang ===` turns up.

- [ ] Add checks: `formatTime("19:30","ta")`, `formatTime("19:30","es")` ("19:30 h en adelante" style, as the pack says), `formatDate("2027-02-14","de")` = "Sonntag, 14. Februar 2027"; `catLabel("wedding","gu")` from the pack; `tr` of "The {occ} of" in es/de; `occArticle` for every occasion in es and de; `G` has all 13 languages.
- [ ] Run. Expected: fails.
- [ ] Wire the packs. Run. Expected: passes; tsc clean.
- [ ] `tests/shots/sheet_text.cjs`: every new language's sheet has no `{…}` left; es/es-MX show "la boda de", de "zur Hochzeit von". Expected: passes.
- [ ] Screenshots: `tests/shots/sheet_shots.cjs` en,hi,mr against the reference set, and guest pages. Expected: "same 336, different 0" and "same 6, different 0".
- [ ] Commit "Guest pages and cards speak the invitation's language" and push.

### Task 4: Fonts and typesetting by alphabet

**Files:** Modify `app/fonts.ts` (34 faces), `lib/docfonts.ts` (roles, partners, stacks, width tables), `lib/doc.ts` (`setStyle`, line heights, `widthEm`), `components/CardItems.tsx` (`langOf`), `components/InviteCard.tsx` (names shrink on original designs), `app/styles/tokens.css`, `app/styles/invite.css`. Create `tests/shots/measure.cjs`, `tests/shots/overflow.cjs`.

**Interfaces:**
- Produces: `type Role`, `ROLE: Record<DevaFace, Role>`, `type Indic`, `partnerOf(id, script, override?): Partner` (`{ css, scale, w, t? }`), `indicAdvance(id, script, ch, prev?, override?)`, `stackFor(id, lang, override?)`; `langOf(lang, ...texts): Lang`.

- [ ] Add checks: for twenty measured words across the seven alphabets, the estimate is within 0.85–1.25 of the browser's width; `stackFor` of each template face in each new language names its alphabet's face before the Noto fallback; `langOf("en","கபீர்") === "ta"`, `langOf("ta","Kabir") === "en"`.
- [ ] Run. Expected: fails.
- [ ] Fonts, partners, measured tables (`tests/shots/measure.cjs` writes them), setStyle, langOf, CSS stacks, name fitting.
- [ ] Run the checks, tsc, the 336 + 6 screenshot comparison. Expected: pass; "same 336", "same 6".
- [ ] `tests/shots/overflow.cjs` for the ten languages: templates usual and long, original designs usual. Expected: 0 lines outside their card. Look at a contact sheet per language and tune scales and line heights by eye.
- [ ] Commit "Cards set each alphabet in its own fonts" and push.

### Task 5: Name fonts for every language

**Files:** Modify `lib/fonts.ts`, `components/FontPicker.tsx`, `app/fonts.ts` if a name font is new.

- [ ] Checks: `fontsFor(l)` is non-empty for all 13 and every font in it covers that alphabet; `fontFor(id, l)` keeps the same style family when the language changes (`NEAREST`); Spanish and German get the Latin list.
- [ ] Run (fails), implement, run (passes), tsc, screenshots unchanged.
- [ ] Commit "Name fonts for every invitation language" and push.

### Task 6: The database accepts the new languages

**Files:** Create `supabase/migrations/2026-12-21-languages.sql`. Modify `supabase/setup.sql` (the `lang` check). Create `tests/db_check.sh`.

- [ ] `tests/db_check.sh`: on the local database, saving each of the 13 codes works and "xx" is refused. Run before the change. Expected: the ten new codes are refused.
- [ ] Write the migration (drop and re-add `invites_lang_check`), update setup.sql, apply locally. Run. Expected: passes; setup.sql runs twice cleanly.
- [ ] Commit "Database accepts the new invitation languages" and push.

### Task 7: Host flow, admin and guest page

**Files:** Modify `components/WizardSteps.tsx` (language choice), `app/studio/actions.ts` (`isLang`, 8-character limit), `components/TemplatePreview.tsx`, `components/CardEditor.tsx`, `app/admin/...` where the language shows, `app/i/[slug]/page.tsx`. Create `tests/e2e.cjs`.

- [ ] `tests/e2e.cjs`: sign in locally, make an invitation in each new language, publish it, open the guest page; checks the card and page carry that language's words and no English phrase from the English guest strings. Run. Expected: fails (no language choice).
- [ ] Implement. Run. Expected: passes for all ten; tsc clean; screenshots unchanged.
- [ ] Commit "Hosts choose from thirteen invitation languages" and push.

### Task 8: A page to review every phrase

**Files:** Create `app/design/phrases/page.tsx`; link from `/design`.

- [ ] Check: the page lists every phrase key once with all 13 columns, and none empty. Run (fails), implement, run (passes).
- [ ] Commit "Review page for every phrase in every language" and push.

## Final verification

- `node tests/run.cjs`, `npx tsc --noEmit`, production build (sizes of the guest page compared with before), `tests/e2e.cjs` against the production build, the 336 + 6 comparison, the overflow check in ten languages.
- Whole-branch review (self-review if no reviewer is available), then ask the owner about the live database change and publishing.
