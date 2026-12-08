# Nimantran — product roadmap

> Create. Invite. Celebrate.

This file is the working plan for turning Nimantran into a premium invitation platform. It records what
already works, what the brief asks for that is missing, the architecture decisions behind the build, and
the status of each phase. It is updated as phases land.

## 1. What already works (December 2026)

| Area | What exists |
| --- | --- |
| Accounts | Email + password, email sign-in link, Google, sign-out, session cookies (Supabase Auth) |
| Invitations | One card per invitation: names, occasion, language (English / हिन्दी / मराठी), date, time, venue, message |
| Templates | 55 designs: 24 document templates, each with its own layout, type and ornament in English, हिन्दी and मराठी, plus the original 4 illustrated scenes and 27 colour + motif cards; per-template prices set by the admin |
| Template gallery | `/templates`: search (English and Devanagari), occasion filters, sort, saved and recently opened on this device, a preview with the sample in each language, shareable filtered addresses |
| Card editing | Move and resize the six pieces of text, up to four photos with shapes, a photo background, name fonts |
| Guest page | `/i/<slug>`: 3D pooja-door opening, the card, music, RSVP (name, yes/maybe/no, head count, note), view count |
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
| Creation flow | Single editor page | Phase 3: five steps — occasion, template, details, customise, preview and publish |
| Event details | Free-text date, time, venue | Phase 3: structured title, hosts, description, dates, times, venue, map, dress code, RSVP deadline, contact; several functions per invitation |
| Editor | Six fixed text blocks + four photos | Phase 3: Canva-style editor on a structured document — pages, text, images, shapes, ornaments, icons, dividers, buttons, stickers, backgrounds, layers, lock, undo/redo, autosave, versions, animations, zoom; bottom sheets on phones |
| Guest website | Door + card + RSVP | Phase 4: cover, hosts, story, countdown, schedule, venue + map, dress code, gallery, video, music, RSVP, contact; add to calendar |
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
nothing is ever a flattened image. From Phase 3 every new invitation stores its own document
(`invites.doc`, JSON) in the same schema, adding image, icon, divider, button and sticker elements and
animation settings. Older invitations keep rendering with their original card until their host saves them
in the new editor, which converts them.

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
2. **Templates and gallery** — document schema, renderer, ornament library, 24 templates, gallery with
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
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | server | payments |
| `RESEND_API_KEY`, `EMAIL_FROM` | server | emails (Phase 6); without them email features say they are not set up |

## 6. Status

| Phase | Status |
| --- | --- |
| 1. Design system and app shell | Done |
| 2. Templates and gallery | Done |
| 3. Creation flow and editor | Planned |
| 4. Guest website and RSVP | Planned |
| 5. Guests, dashboard and analytics | Planned |
| 6. Plans, admin, email and check-in | Planned |

**Phase 2 notes.** 24 templates across weddings, receptions, engagements, haldi, mehendi, sangeet,
birthdays, anniversaries, parties, baby showers, housewarmings and festivals (Diwali, Holi, Ganesh
Chaturthi, Navratri, Eid, Christmas). `/design/templates` shows all of them with sample or deliberately
long details in each language; browser checks confirm that every picture loads, nothing leaves its column
or card and no word is split, in all six combinations. Moving and resizing text, name fonts, photos and
photo backgrounds work on the new templates as on the original designs, and the gallery, studio, editor
and admin show each template's real card as its thumbnail.
