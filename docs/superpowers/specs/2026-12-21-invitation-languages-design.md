# More invitation languages: design

Hosts can write an invitation in thirteen languages instead of three. The owner asked for "more languages
like Gujarati, Tamil, Kannada, Spanish, German, Mexican etc". The proposal below was approved by the owner
on 2026-12-21. This copy was rewritten on 2026-12-25: the first one was lost with the machine it lived on,
before it was pushed.

## Why

Nimantran's hosts invite family and friends who read many languages. Today an invitation can be English,
Hindi or Marathi. A Gujarati family in Ahmedabad, a Tamil couple in Chennai or a cousin's wedding in Madrid
should be able to send an invitation their guests read in their own language, set in type that looks made
for that language.

## Scope: the invitation, not the site

The language belongs to each invitation (`invites.lang`), as it does now: the card, the guest page around it,
the reply form, the programme, dates and times, and the message shared on WhatsApp. The host's own pages
(studio, wizard, admin, the marketing site) stay in English.

## The thirteen languages

| Group | Languages |
| --- | --- |
| Indian | English `en`, Hindi `hi`, Marathi `mr`, Gujarati `gu`, Tamil `ta`, Kannada `kn`, Telugu `te`, Malayalam `ml`, Bengali `bn`, Punjabi `pa` (Gurmukhi) |
| International | Spanish `es`, Spanish as written in Mexico `es-MX`, German `de` |

"Mexican" is read as Mexican Spanish: its own entry, with Mexican wording where it differs ("pastel", not
"tarta"), Mexican sample details, and dates written the Mexican way.

## Goals

- Every word a guest reads is in the invitation's language: the card's own phrases, the occasion, the guest
  page's labels, the reply form, the programme, dates, times and the shared message.
- Each alphabet is set in its own fonts, chosen to match each template's character (a calligraphic template
  gets a calligraphic Tamil face, a bold one a bold Bengali face).
- Long names and messages stay inside the card in every alphabet, as they do in English today.
- The host picks the language when making the invitation and can change it; the name fonts on offer follow it.
- English, Hindi and Marathi invitations look exactly as they do today, pixel for pixel.
- A native speaker can check every phrase of every language on one page.

## Non-goals

- Translating the host's own pages.
- Right-to-left languages (Urdu, Arabic). Not asked for; they need their own layout work.
- Translating what the host types. Hosts write their own names, venue and message.

## Anti-goals

- English words left on a guest page in another language.
- Boxes in place of letters, or a system font that clashes with the template.
- Slower pages for guests of English, Hindi and Marathi invitations: the new fonts load only for the new
  alphabets.

## Approaches

**Wording.**
1. *Language packs in code* (chosen). One file per new language holds every phrase, keyed by the English
   text. A check fails if a pack misses a phrase or a placeholder. Type-checked, no new dependency, and it
   works where cards are drawn as SVG text outside React. A wording change needs a deploy.
2. *An i18n library* (next-intl and message files). Built for translating whole sites by route; this site
   stays English, and the card renderer works on strings, not components.
3. *Translating on the fly* through a translation service. Quality nobody checked, a cost on every view,
   and guests' details sent to a third party. Ruled out.

**Fonts.**
1. *Google Fonts per alphabet through next/font, by role* (chosen). Served from the site itself, loaded only
   when a page shows that alphabet.
2. *The phone's own fonts.* Phones differ widely, and many have no serif or decorative Indian faces.
3. *One Noto family per alphabet.* Safe, but every template would look the same in that language.

**Fitting long text.** The renderer estimates text widths from measured letter widths, on the server, and
shrinks a line that would not fit. The new alphabets get the same: a measured width for each character of
each face, with an allowance for joined consonants.

## Design

### Language registry
One module lists the languages: code, English name, own name ("ગુજરાતી"), alphabet, date locale and group.
Unknown or missing codes read as English, as now.

### Language packs
English, Hindi and Marathi keep their wording where it is today, unchanged. Each new language has a pack:
the guest page's words, occasion names, the names of the functions in a programme, the templates' own
phrases, the card editor's ready-made lines, the words around times ("onwards", "to", times of day), sample
details for each occasion (short and long), and sample names for the font picker. Mexican Spanish is the
Spanish pack with its own differences.

Spanish and German put an article in front of the occasion. The templates' "The {occ} of" becomes
"{occ+} de" and "{occ+} von", where `{occ+}` is the occasion with its article: "la boda de", "zur Hochzeit von".

The wording is written as an invitation in that language would say it, not word for word. The review page
`/design/phrases` shows every phrase in every language side by side; a correction is a one-line edit.

### Fonts by alphabet
Each template face already has a Devanagari partner (Tiro, Rozha, Eczar, Yatra, Amita, Baloo, Hind). Each
partner has a role: serif, strong, festive, calligraphy, rounded or sans. Each new alphabet has a face per
role where Google Fonts has a good one; a missing role falls back (strong to serif, festive to rounded to
serif, calligraphy to festive to serif).

| Alphabet | Serif | Strong | Festive | Calligraphy | Rounded | Sans |
| --- | --- | --- | --- | --- | --- | --- |
| Gujarati | Noto Serif Gujarati | | Shrikhand | Farsan | Baloo Bhai 2 | Hind Vadodara |
| Tamil | Tiro Tamil | Noto Serif Tamil | Arima | Kavivanar | Baloo Thambi 2 | Hind Madurai |
| Kannada | Tiro Kannada | Noto Serif Kannada | | | Baloo Tamma 2 | Noto Sans Kannada |
| Telugu | Tiro Telugu | Noto Serif Telugu | Ramaraja | | Baloo Tammudu 2 | Hind Guntur |
| Malayalam | Noto Serif Malayalam | | Arima | Chilanka | Baloo Chettan 2 | Manjari |
| Bengali | Tiro Bangla | Noto Serif Bengali | Galada | Atma | Baloo Da 2 | Hind Siliguri |
| Punjabi | Tiro Gurmukhi | Noto Serif Gurmukhi | | | Baloo Paaji 2 | Mukta Mahee |

Each face carries a scale, so a line in Tamil looks the same size as the English line it replaces, and the
alphabets with tall signs get more line height. The original designs (drawn scenes and motifs) get the new
alphabets in their font lists, after the Latin and Devanagari faces.

### Name fonts
The font picker for the names lists fonts for the invitation's language: a few per new Indian alphabet, the
Latin list for Spanish and German. Changing the language keeps the nearest font of the same style.

### Database
The check on `invites.lang` allows the thirteen codes. Nothing else in the database changes.

### Host flow
The details step of the wizard gets a language choice, grouped as Indian languages and International.
The studio, the admin pages and the template preview show and accept every language; the server checks
the code before saving.

## How we know it works

- Checks that every pack has every phrase and every placeholder, and that the width estimates stay close to
  widths measured in the browser.
- All 336 English, Hindi and Marathi cards on the template sheet and the test guest pages compared with
  screenshots taken before the change: no pixel differs.
- In the ten new languages, every line of text stays inside its card: all templates, and the original
  designs with usual details.
- Making an invitation in each new language, publishing it locally and opening the guest page: no English
  is left except what the host typed.

## Left to the builder

The exact wording, the sizes and line heights by eye, and any template that needs a per-language touch.
