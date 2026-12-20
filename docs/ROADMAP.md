# Nimantran — product roadmap

> Create. Invite. Celebrate.

This file is the working plan for turning Nimantran into a premium invitation platform. It records what
already works, what the brief asks for that is missing, the architecture decisions behind the build, and
the status of each phase. It is updated as phases land.

## 1. What already works (December 2026)

| Area | What exists |
| --- | --- |
| Accounts | Email + password, email sign-in link, Google, sign-out, session cookies (Supabase Auth) |
| Invitations | One card per invitation: names, occasion, language (English / हिन्दी / मराठी), date, time, venue, message; structured details (hosts, date and time, full address, map link, dress code, reply-by date, contact) and up to 12 functions, each with its own date, times, place, dress code and note |
| Creation flow | Five steps in one form — occasion and language, template, details, customise, preview and publish — with the step in the address, a dock to move and save, and the draft kept on the device until the host signs in |
| Templates | 55 designs: 24 document templates, each with its own layout, type and ornament in English, हिन्दी and मराठी, plus the original 4 illustrated scenes and 27 colour + motif cards; per-template prices set by the admin |
| Template gallery | `/templates`: search (English and Devanagari), occasion filters, sort, saved and recently opened on this device, a preview with the sample in each language, shareable filtered addresses |
| Card editing | Canva-style editor on the template: select, move, resize, rotate, snap, lock, hide and animate every piece; add text, ornaments, dividers, icons, stickers, shapes and photos; backgrounds, layers, zoom, undo/redo; bottom sheets on phones. Saved drafts save themselves, and every save keeps a copy in a version history (latest 30) that can be restored |
| Guest page | `/i/<slug>`: 3D pooja-door opening, the card, music, who is hosting, when and where with the address, the host's own map pin and dress code, the programme of functions, RSVP (name, yes/maybe/no, head count, note) with the reply-by date, who to call, view count |
| Interactive invitation | The Midnight Club (New Year 2027): a lit marquee gate, a wax-sealed envelope, the letter and programme, YES with a QR entry pass or CAN'T MAKE IT, four games on a clock that strikes midnight (the Oracle of 2027, POP YOUR BAD LUCK, RING IN YOUR LUCK, the mood machine), a wall with the host's approval, the countdown and a souvenir picture. Its own host dashboard with a live phone preview: brand and look, invitation text, details, games, wall, music and sounds, publishing with the link, a QR code and a preview poster |
| Host studio | List of invitations with opened / replied / coming counts, share panel, RSVP list, CSV export |
| Payments | Razorpay order, server-side signature check, signed webhook, refunds by admin, "free publishing" switch |
| Admin | Overview charts, orders, customers, invitations (edit, take offline), messages, reviews, settings, activity log |
| Site | Home, categories + 5 category pages, How it works, About, Contact, Reviews, light/dark, installable app (PWA) |

## 2. Gaps against the brief

| Module | Status | Plan |
| --- | --- | --- |
| Design system | Done (Phase 1): tokens, type, spacing, components, living style guide at `/design` | — |
| Navigation | Done (Phase 1): app shell for signed-in hosts — Home, Templates, My invitations, Guests, Profile — with "Create invitation" | — |
| Dashboard | List of invitations | Phase 5: welcome, continue editing, upcoming events, recommendations, performance, upgrade |
| Template gallery | Done (Phase 2) | Trending needs view counts, which come with Phase 5 analytics |
| Templates | Done (Phase 2): 24 document templates | Admin-made templates in Phase 6 |
| Creation flow | Done (Phase 3): five steps — occasion, template, details, customise, preview and publish | — |
| Event details | Done (Phase 3): hosts, date, time, address, map link, dress code, reply-by date, contact; up to 12 functions | — |
| Editor | Done (Phase 3), except several pages per card and button elements | Pages and buttons later, if hosts ask: the guest page already carries the reply, map and call buttons |
| Guest website | Door, card, hosts, when and where, map, dress code, programme, RSVP, contact | Phase 4: cover, story, countdown, gallery, video; add to calendar |
| RSVP | Name-keyed reply | Phase 4: per-function replies, plus-ones, meal, dietary, custom questions, deadline, limits, edit link, duplicate-safe updates |
| Guest management | None | Phase 5: guest list with groups, families, VIP, per-function access, personal links, statuses, CSV/Excel import and export, duplicates, reminders |
| Analytics | Three counts per invitation | Phase 5: response rate, attendance per function, views over time, filters |
| Plans and payments | Pay per template | Phase 6: Free / Premium / Wedding Pro per invitation, upgrades, coupons, payment history; subscriptions behind configuration |
| Admin | No template or coupon tools | Phase 6: template catalogue (create, edit, publish, categorise, premium), plans, coupons, platform analytics |
| Email | None | Phase 6: Resend integration layer (RSVP alerts, reminders, invitations by email) |
| QR check-in | None | Phase 6: QR per guest, scanner, per-function check-in, duplicate protection, live counts |
| Account | Profile and password reset done (Phase 1) | Phase 6: phone OTP (works once an SMS provider is set in Supabase), data export and deletion |

## 3. Architecture decisions

**Stack.** Next.js 14 App Router, React 18, TypeScript, Supabase (Postgres, Auth, Storage, RLS), Razorpay,
Vercel. Styling stays on the existing CSS custom-property system instead of moving to Tailwind: it already
carries light/dark theming, is fully token-driven, and a rewrite would replace working screens for no user
benefit (the brief allows a compatible alternative). Animations use CSS, the Web Animations API and View
Transitions rather than Framer Motion, so guest pages stay light on phones. UI icons come from
`lucide-react`; occasion icons stay custom-drawn.

**Invitation document.** Templates are structured documents (`lib/doc.ts`): pages on a 900 × 1600
artboard (the 9:16 card) holding a background, columns of text and ornaments, freely placed ornaments and
shapes, and a theme (palette, foil, fonts). Text in a column can be *bound* to event details (greeting,
names, occasion, date and time, venue, message), so details typed once flow into the card; a column sets
its type smaller when long names or Devanagari would overflow its box. The artwork is drawn from the
document as SVG and served as static, cached files (`/art/<template>/…`); the text stays real text, so
nothing is ever a flattened image. Each invitation keeps the host's own design layer on top of its
template (`invites.layout`, JSON, checked by `lib/layout.ts`): where each of the template's pieces sits,
its size, rotation, lock, visibility and entrance animation, plus the text, ornaments, icons, shapes and
photos the host added, and the background. Switching template keeps the host's additions; the template
underneath stays in code, so a fix to a template reaches every invitation that uses it.

**Details and functions.** The structured details are one JSON column (`invites.details`, checked by
`lib/details.ts` on the server, before they are shown to guests, and again by the database). The card's
own date and time lines stay the host's words; the editor writes them out from the picked date in the
invitation's language, and keeps what the host typed by hand. Functions are rows in `invite_events`,
replaced as a whole, in order, by `save_invite_events`, so a function keeps its id while it exists.

**Autosave and history.** A draft that has been saved once saves itself a few seconds after the host stops
typing (`autosaveDraft`), with the same checks as saving by hand; a live invitation changes for guests only
when the host saves. Each save, and at most one autosave per ten minutes, keeps a copy of the whole
invitation in `invite_versions` (`invite_snapshot`, 30 per invitation). Restoring a copy first keeps what is
there now, so a restore can be undone the same way. Photos a kept copy still uses are not deleted; deleting
the invitation deletes them with its history. When the site team takes a host's photos off an invitation
(`admin_update_invite` with `clear_photos`), they come out of its kept copies too, and their files go.

**Templates.** Built-in templates live in code (`lib/templates.ts`, drawn by `components/DocCard.tsx`
with ornaments from `lib/ornaments.ts`). Admins override or add templates in the `templates` table without
code changes (Phase 6); the catalogue merges both.

**Events.** An invitation is the event. Its functions (Mehndi, Haldi, Sangeet, Wedding, Reception…) live in
`invite_events`. Guests can be invited to some functions only (`guest_event_access`).

**RSVP.** Replies are written only through security-definer database functions. A reply belongs to a
guest (personal link) or to a name on the open link; each reply gets a secret edit token. Per-function
answers live in `rsvp_events`. Hosts read only their own data through row-level security.

**Security.** Service keys never reach the browser. All writes are validated on the server and again in
the database. Uploads are type- and size-checked. Payment success is decided only by the server-side
signature check and the signed webhook.

## 4. Phases

1. **Design system and app shell** — tokens, typography, spacing, components, states, `/design` style guide,
   signed-in navigation, profile and settings, password reset, restyle of every existing screen.
2. **Templates and gallery** — document schema, renderer, ornament library, 25 templates, gallery with
   search, filters, favourites and previews.
3. **Creation flow and editor** — five-step wizard, structured event details with several functions,
   the visual editor, autosave, undo/redo, version history, uploads.
4. **Guest website and RSVP** — published invitation site, RSVP with per-function replies and custom
   questions, edit links.
5. **Guests, dashboard and analytics** — guest CRM, import/export, personal links, reminders, home
   dashboard, analytics.
6. **Plans, admin, email and check-in** — Free / Premium / Pro, coupons, admin template catalogue,
   Resend, QR check-in, phone OTP.

After each phase: type-check, production build, end-to-end tests in a real browser on phone and desktop
sizes, light and dark, then a status update here.

## 5. Environment variables

| Variable | Where | Needed for |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | everything |
| `NEXT_PUBLIC_SITE_URL` | client + server | guest links |
| `PAYMENTS_DB_SECRET` | server | recording and confirming payments |
| `SETTINGS_ENCRYPTION_KEY` | server | encrypting the Razorpay keys saved in Admin → Payment gateway |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | server | payments, when no keys are saved in the admin |
| `RESEND_API_KEY`, `EMAIL_FROM` | server | emails (Phase 6); without them email features say they are not set up |

## 6. Status

| Phase | Status |
| --- | --- |
| 1. Design system and app shell | Done |
| 2. Templates and gallery | Done |
| 3. Creation flow and editor | Done |
| 4. Guest website and RSVP | Planned |
| 5. Guests, dashboard and analytics | Planned |
| 6. Plans, admin, email and check-in | Planned |

**Phase 2 notes.** 25 templates across weddings, receptions, engagements, haldi, mehendi, sangeet,
birthdays, anniversaries, parties, baby showers, housewarmings and festivals (Diwali, Holi, Ganesh
Chaturthi, Navratri, Eid, Christmas). `/design/templates` shows all of them with sample or deliberately
long details in each language; browser checks confirm that every picture loads, nothing leaves its column
or card and no word is split, in all six combinations. Moving and resizing text, name fonts, photos and
photo backgrounds work on the new templates as on the original designs, and the gallery, studio, editor
and admin show each template's real card as its thumbnail.

**Rang Mahal and the curtain opening.** Rang Mahal is a wedding template whose invitation opens with a
red velvet theatre curtain instead of the door. The curtain parts onto a palace hall; then the room dims
and each line comes into focus in reading order while candles flicker and rose petals fall. Everything is
drawn in SVG and CSS, with no photos or video. A tap, Enter or Space opens it, and it opens by itself after
about three seconds. With reduced motion the curtain is skipped and the card shows straight away; without
JavaScript the card shows with no curtain. The candles and petals pause while the card is off screen.
`curtain_e2e` covers it on phone and desktop sizes, in Hindi, with reduced motion and with JavaScript off.

**The Midnight Club.** An interactive New Year's Eve invitation, built to
`docs/superpowers/specs/2026-12-17-midnight-club-design.md` and its plan in `docs/superpowers/plans/`.
A guest types their name at the gate, opens the envelope, reads the letter and replies; YES gives an entry
pass with a QR code that opens the pass anywhere. Each game moves a clock a quarter of an hour; at midnight
come the countdown, fireworks and the guest's haul as a photo strip that saves as a picture, and results or
wishes can be pinned to the wall (shown at once, or after the host approves). The host edits everything
from a dashboard with a live phone preview, can upload music and moment sounds (MP3, M4A, Ogg or WAV, up
to 4 MB each), and publishes like a card: free, or through Razorpay with the payment checked on the
server. Shared links show a poster of the invitation. The database part is
`supabase/migrations/2026-12-17-club.sql` (also folded into `supabase/setup.sql`); until it is applied,
starting a Midnight Club says it needs a database update and everything else works as before. Browser
tests cover the guest journey, replies, the four games, the wall and its moderation, midnight and the
souvenir, the dashboard, uploads and publishing, and the whole journey by buttons alone on 320 and 360 px
phones with reduced motion (nothing wider than the screen, no word split across lines, the sound button
in reach); `sql_club.sql` checks the database rules. They pass on the development server and on a
production build. On an iPhone 13 profile with the processor slowed four times, the gate paints in about
a quarter of a second, and in 1.7 s on a slow 4G network. Card invitations load none of the club's code,
and the studio loads the club dashboard only for a club.

**Phase 3 notes.** The wizard, the details and functions, the guest page's programme, autosave and the
version history are covered by browser tests on phone and desktop sizes (`wizard_e2e`, `history_e2e`,
`guest_prog`), alongside the earlier suites, which now drive the new editor (moving and sizing text,
snapping, photos, backgrounds, saving, the admin's photo removal, fonts). Occasion and template stay in
step: picking an occasion brings its templates, and a template from another category brings its occasion,
unless the host picked the occasion themselves. The database part is `supabase/migrations/2026-12-08-phase3.sql`
(also folded into `supabase/setup.sql`); until it is applied the site keeps working as before: details,
functions and the history are simply not saved, and the History panel says it is coming soon.

**Known gap: template price on a live invitation.** Hosts may update their invitation's `design` column
directly through the database API (the column grant the editor relies on). Payment is safe — the order is
priced on the server from the template saved at checkout, and a draft goes live only through a verified
payment — but a host could switch an invitation that is already live to a dearer template without paying
the difference. The editor refuses that; the database does not yet. Plan: Phase 6 moves template changes
on live invitations behind a database function that compares the template's price with what was paid.
