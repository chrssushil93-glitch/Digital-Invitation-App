# The Midnight Club Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A New Year carnival invitation ("experience") inside Nimantran: gate, envelope, letter, reply with QR pass, four stalls on a midnight clock, a moderated wall, a midnight finale with a souvenir, and a host dashboard that edits all of it.

**Architecture:** One new design entry routes the guest page and the studio page to new React trees under `components/club/`. Settings live in `invites.experience` (jsonb), cleaned by `lib/club.ts` on save and on read. Every guest write goes through a route handler that calls a security-definer database function with per-device and per-invitation limits; hosts read and moderate through row level security as owners.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, Supabase (Postgres functions, RLS, Storage), GSAP, canvas 2D, Web Audio, `qrcode`, Playwright (scratch suites), the local pgmock stand-in.

**Spec:** `docs/superpowers/specs/2026-12-17-midnight-club-design.md`

## Global Constraints

- Design name `The Midnight Club`; default price 999; occasion `newyear` ("New Year", group `party`).
- Game defaults: 12 balloons, 10 shots, at most 4 pops; 10 rings, at most 2 wins. Host-editable.
- The clock starts at 11:00 PM; each finished stall adds 15 minutes; the fourth strikes twelve; a ten-second countdown opens the finale.
- Fonts: Limelight (marquee), IM Fell English (letter, fortunes), Josefin Sans (everything else), self-hosted through `next/font`.
- Palette tokens: midnight blue, burgundy velvet, antique gold, warm ivory, bulb glow.
- Default copy never uses: chitthi, kholo, pakka, mohalla, deewar, kismat, tota, gubbara. Wall default title "The Midnight Wall".
- The brief's lines are defaults, verbatim: "THE MIDNIGHT CLUB", "One night. Four games. A thousand possibilities.", "Welcome to the last night of the year.", "What's your name, dost?", "LET ME IN", "Arre {name}! Your midnight invitation has arrived.", "YES, I'M COMING!", "CAN'T MAKE IT", "FOUR STALLS. FOUR CHANCES. WHAT'S YOUR 2027 LOOKING LIKE?", "THE ORACLE OF 2027", "POP YOUR BAD LUCK", "RING IN YOUR LUCK", "YOUR 2027 MOOD MACHINE", "SHUFFLE AGAIN", "PIN TO MY WALL", "NEXT STALL", "YOUR MIDNIGHT CLUB HAUL", "2027 IS YOUR YEAR, {name}!", "Make it count. Make it unforgettable.", "SHARE MY RESULTS", "SHARE ON WHATSAPP", "PLAY AGAIN", and the brief's letter text.
- Event date and time are Indian Standard Time (+05:30) wherever a countdown or calendar entry is computed.
- Host text renders as text, never as HTML. Phone and email reach only the host and site admins.
- Sound starts only after a tap; a mute button is always visible; `prefers-reduced-motion` gives still scenes with every game playable by buttons.
- No Tailwind, no Framer Motion. The experience's code loads only on its own pages.
- Nothing invented: the wall shows only real posts; host preview never writes and says "Preview: nothing is sent".

## Review Focus

1. Same guest on a second device (new secret, same phone) replies again: one reply row, the same pass code. Test in Task 2.
2. Host shortens a prize list (e.g. 5 balloon prizes) or turns a stall off after guests started: games still lay 12 balloons (prizes repeat), saved results keep their text, the clock counts only enabled stalls. Tests in Task 3.
3. Names in Devanagari, with emoji, or 32 characters long: no overflow on the ticket, envelope, wall card or souvenir image. Test in Task 1 (envelope, ticket) and Task 5 (souvenir).
4. A reply or a pin fails on the network: a clear message, the typed values stay, retrying works. Tests in Tasks 2 and 4.
5. A 320 px phone with reduced motion: the whole journey works by buttons with no sideways scrolling. Test in Task 8.

## File map

| File | Responsibility |
|---|---|
| `lib/club.ts` | `Exp` settings type, defaults (all copy and lists), `cleanExp`, `fillName`, palettes, `isClub`, `CLUB` |
| `lib/clubgames.ts` | Pure game logic: seeded random, balloons, rings, oracle, mood, clock |
| `lib/clubwords.ts` | Wish and name checks: length, links, word filter |
| `lib/clubart.ts` | Gallery poster SVG string for the template |
| `lib/souvenir.ts` | Draws the souvenir strip on a canvas; PNG blob |
| `components/club/*` | Guest scenes, store, sound, effects, art, pass ticket |
| `components/club/studio/*` | Host dashboard sections and live preview |
| `app/styles/club.css`, `app/club-fonts.ts` | Experience styles and fonts |
| `app/api/club/{rsvp,save,wall,photo}/route.ts` | Guest writes and wall reads |
| `app/i/[slug]/pass/[code]/page.tsx` | The entry pass page |
| `app/studio/club-actions.ts` | Start, save, moderate (host) |
| `supabase/migrations/2026-12-17-club.sql` (+ `setup.sql`) | Columns, tables, functions, policies, buckets |
| `$S/club/*` (scratch) | Unit, SQL and Playwright suites; `seed.sql` makes `mclub01`, a published club invite |

---

### Task 1: Foundation and the opening (gate, envelope)

**Files:**
- Create: `lib/club.ts`, `lib/clubart.ts`, `components/club/ClubGuest.tsx`, `components/club/store.ts`, `components/club/sound.ts`, `components/club/fx.ts`, `components/club/art.tsx`, `components/club/Gate.tsx`, `components/club/Envelope.tsx`, `components/club/MuteButton.tsx`, `app/styles/club.css`, `app/club-fonts.ts`, `$S/club/seed.sql`, `$S/club/unit.cjs`, `$S/club/e2e_open.cjs`
- Modify: `lib/designs.ts` (`Design.x?: "club"`, `newyear` occasion, poster art), `lib/templates.ts` (entry `{ n: "The Midnight Club", c: "newyear", p: 999, …, x: "club" }`), `app/i/[slug]/page.tsx` (render `ClubGuest` when `isClub(inv.design)`), `package.json` (`gsap`)

**Interfaces:**
- Produces: `CLUB: string`; `isClub(design: string): boolean`; `type Exp` with groups `brand`, `letter`, `look`, `games` (`oracle`, `balloons`, `rings`, `mood`), `audio`, `wall`, `rsvp`, `finale`; `defaultExp(): Exp`; `cleanExp(raw: unknown): Exp`; `fillName(text: string, name: string): string`; `type Guest = { slug; title; hosts; date; time; venue; address; map; dress; contactName; contactPhone; rsvpBy }`.
- Produces: `<ClubGuest slug exp guest preview? startScene? />`; `useClubStore(slug, preview)` → `{ state, set }` with `state = { secret, name, scene, done: StallId[], results, reply? }` in `localStorage["nm-club:" + slug]`; `sound.unlock()`, `sound.sfx(name)`, `sound.music(on)`.

- [ ] **Step 1: Write the failing tests**
  - `unit.cjs`: `cleanExp({})` deep-equals `defaultExp()`; `cleanExp({ brand: { name: "x".repeat(500) } }).brand.name.length === 60`; `fillName("Arre {name}!", "Sushil") === "Arre Sushil!"`; `cleanExp({ look: { backdrop: "https://evil.example/x.jpg" } }).look.backdrop === ""`; defaults contain none of the banned words (case-insensitive scan of `JSON.stringify(defaultExp())`).
  - `e2e_open.cjs` on `/i/mclub01` (phone 390×844): marquee text "THE MIDNIGHT CLUB"; "LET ME IN" with an empty name shakes and stays; typing "Sushil" then "LET ME IN" shows "Arre Sushil! Your midnight invitation has arrived."; the envelope shows "Sushil"; holding the seal 1.2 s (or its button) reveals the letter; `/i/mclub01?name=Riya` fills the field; reload keeps the name; the mute button toggles `aria-pressed`; reduced motion skips animations and still reaches the letter; name "सुशील" and a 32-character name: envelope and ticket `scrollWidth <= clientWidth`; no page errors.
- [ ] **Step 2: Run both; expect failures** (`node $S/club/unit.cjs`, `node $S/club/e2e_open.cjs`).
- [ ] **Step 3: Implement** the library, art (poster style SVG: sky, ferris wheel, tents, marquee with bulbs, ticket booth, gates, envelope, wax seal), the scene machine, sound (Web Audio: music-box Auld Lang Syne, turnstile click, seal crack, paper), GSAP timelines for gates and envelope, and the guest page branch. Seed `mclub01` with `experience = '{}'` so defaults apply.
- [ ] **Step 4: Run both; expect ALL PASS; `npx tsc --noEmit -p .` clean.**
- [ ] **Step 5: Commit** "The Midnight Club: gate and envelope".

### Task 2: Letter, programme, reply and the pass

**Files:**
- Create: `supabase/migrations/2026-12-17-club.sql`, `components/club/Letter.tsx`, `components/club/Reply.tsx`, `components/club/PassTicket.tsx`, `app/api/club/rsvp/route.ts`, `app/i/[slug]/pass/[code]/page.tsx`, `$S/club/sql_club.sql`, `$S/club/e2e_reply.cjs`
- Modify: `supabase/setup.sql` (same changes), `app/i/[slug]/page.tsx` (read `experience`), `app/studio/[id]/page.tsx` and `app/studio/[id]/csv` (phone, email, pass), `package.json` (`qrcode`, `@types/qrcode`)

**Interfaces:**
- DB: `invites.experience jsonb not null default '{}'` (≤ 64 KB); `get_public_invite` also returns `experience`; `rsvps` gains `phone`, `email`, `pass` (unique), `visitor`.
- DB: `submit_club_rsvp(p_slug text, p_secret text, p_name text, p_resp text, p_phone text, p_email text, p_guests int) returns jsonb` → `{"ok":true,"pass":"<10 chars>"}` for yes, `{"ok":true}` for no, or `{"ok":false,"error":"invalid"|"busy"|"closed"}`. Yes rows key on `'p:' || phone digits`, no rows on `'v:' || visitor`; a repeat keeps the pass. Limits: 6 per device per hour, 300 per invitation per hour.
- DB: `get_club_pass(p_slug text, p_pass text) returns jsonb` → `{ name, guests, resp, title, hosts, date, time, venue, address, map, dress }` or null.
- Route: `POST /api/club/rsvp` body `{ slug, secret, name, resp: "yes"|"no", phone?, email?, guests? }` → the function's JSON; same-origin check as `/api/media`.
- Produces: `<PassTicket pass guest exp />` (QR of `${origin}/i/${slug}/pass/${pass}`), `icsFor(guest, exp): string`.

- [ ] **Step 1: Write the failing tests**
  - `sql_club.sql` (DO blocks with `assert`): yes with phone "98765 43210" returns a 10-char pass; the same phone from a second secret returns the same pass and leaves one row (Review Focus 1); a bad email, a 5-digit phone, guests 0 or 21 → `invalid`; a draft invitation → `closed`; the 7th reply from one secret in an hour → `busy`; `get_club_pass` returns the name and no email or phone.
  - `e2e_reply.cjs`: after the letter, "YES, I'M COMING!" → the form; empty submit shows field messages; a valid submit shows the ticket with a QR `<canvas>` or `<svg>`, "Download", "Add to calendar" (an `.ics` download containing `DTSTART;TZID=Asia/Kolkata`); the pass link opens the pass page with the name; "CAN'T MAKE IT" plays the moon animation and offers the fair; changing the answer works; with the route forced to fail (`page.route` → 500) the message reads "Could not send your reply. Please try again." and the typed values remain (Review Focus 4); the countdown shows days and hours to the seeded date.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement** the migration (apply locally with `psql`), the letter with programme and countdown, the reply stub, the route, the pass ticket and page, and the studio list columns.
- [ ] **Step 4: Run SQL, e2e, the existing `guest_e2e` and `app_e2e`, and tsc; expect all pass.**
- [ ] **Step 5: Commit** "The Midnight Club: letter, reply and entry pass".

### Task 3: The midway, the clock and the four stalls

**Files:**
- Create: `lib/clubgames.ts`, `components/club/Midway.tsx`, `components/club/stalls/Oracle.tsx`, `components/club/stalls/Balloons.tsx`, `components/club/stalls/Rings.tsx`, `components/club/stalls/MoodMachine.tsx`, `components/club/StallShell.tsx`, `app/api/club/save/route.ts`, `$S/club/e2e_games.cjs`
- Modify: the migration (+ `club_visits`, `club_save`), `$S/club/unit.cjs`

**Interfaces:**
- Produces: `seeded(seed: number): () => number`; `clockAt(done: number, total: number): { h: number; m: number; label: string }` ("11:00 PM" … "12:00 AM"); `drawFortune(exp, r): Fortune`; `layBalloons(prizes: string[], r): Balloon[]` (always 12, prizes repeat when fewer); `hitBalloon(balloons, from: Pt, dir: Pt): Balloon | null`; `layBottles(prizes: string[], r): Bottle[]`; `ringLanding(flick: Pt): Pt` (where a flick lands on the tray, in tray units); `ringer(bottles, land: Pt, spin: number): Bottle | null` (the tray's turn when the hoop lands; a hoop within `RING_CATCH` 0.12 of a bottle rings it); `drawMood(exp, r): Ticket` (`mood, colour, number 1–99, month, snack, resolution, no`).
- Produces: `type Fortune = { cat: FortuneCat; text: string }`; `type Results = { oracle?: Fortune; balloons?: string[]; rings?: string[]; mood?: Ticket; wish?: string }`.
- DB: `club_save(p_slug text, p_secret text, p_name text, p_results jsonb) returns boolean` (results ≤ 8 KB; 120 per device per hour); route `POST /api/club/save`.
- A test hook: `window.__clubSeed` (number) seeds every game when present.

- [ ] **Step 1: Write the failing tests**
  - `unit.cjs`: `layBalloons(["a"], seeded(1)).length === 12` and all prizes "a" (Review Focus 2); `hitBalloon` hits a balloon on the ray and misses one 2 radii off; a centred flick of strength 1 lands within the tray and `ringer` returns the bottle within `RING_CATCH` (0.12), null outside; `clockAt(0,4).label === "11:00 PM"`, `clockAt(1,4).label === "11:15 PM"`, `clockAt(4,4).label === "12:00 AM"`; with a stall off the clock still steps 15 minutes per finished stall and strikes twelve when every enabled stall is done: `clockAt(2,3).label === "11:30 PM"`, `clockAt(3,3).label === "12:00 AM"`; `drawMood` number in 1–99.
  - `e2e_games.cjs` (`__clubSeed = 7`): the midway shows the clock at 11:00 PM and four stalls; Oracle: tap the deck → a card flips with a category and text, "SHUFFLE AGAIN" gives a new card, "PIN TO MY WALL" and "NEXT STALL" present; Balloons: shots counter 10, firing by drag and by the button, after 4 pops the stall ends with "4 popped" and four prize cards, a run of 10 misses ends with the no-pop message; Rings: 10 rings, a win lands on a bottle and shows its prize, two wins end the stall, ten misses show the try-again message; Mood Machine: crank by drag and by "TURN THE CRANK", six dials stop and a ticket prints with six fields, "DRAW AGAIN" works; every stall shows "PIN TO MY WALL", "SHARE", "NEXT STALL" and play again; after four stalls the clock reads 12:00 AM; a stall turned off in `experience` is absent from the map and the clock still reaches twelve; "Reply later" on the letter goes straight to the midway, whose reply booth reopens the stub.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement** logic, the four stalls (canvas for balloons and rings, SVG plus GSAP for the oracle and the machine), the clock, saving results.
- [ ] **Step 4: Run unit, e2e, tsc; expect all pass.**
- [ ] **Step 5: Commit** "The Midnight Club: the midway and four stalls".

### Task 4: The Midnight Wall

**Files:**
- Create: `lib/clubwords.ts`, `lib/clubwall.ts`, `components/club/Wall.tsx`, `components/club/WallCard.tsx`, `components/club/PinSheet.tsx`, `components/club/photo.ts`, `app/api/club/wall/route.ts`, `app/api/club/photo/route.ts`, `$S/club/e2e_wall.cjs`, `$S/club/e2e_wall_delete.cjs`
- Modify: the migration (+ `wall_posts`, `club_uploads`, functions, RLS, bucket `wall-photos` and policies), `lib/media.ts` and the studio and admin delete actions (wall photos go with their invitation), `$S/club/sql_club.sql`, `$S/club/unit.cjs`

**Interfaces:**
- Produces: `cleanWish(text: string): { ok: true; text: string } | { ok: false; reason: "empty" | "long" | "link" | "words" }` (≤ 140 characters).
- DB: `wall_posts(id, invite_id, visitor, name, kind, body jsonb, photo, status 'live'|'pending'|'hidden', created_at)`; `wall_list(p_slug, p_secret, p_before timestamptz) returns jsonb` (60 live posts newest first, plus the caller's own pending ones with `mine` and `status`); `wall_post(p_slug, p_secret, p_name, p_kind, p_body jsonb, p_photo text) returns jsonb` (`{ok, id, status}` or `{ok:false,error}`; 10 per device per hour, 400 per invitation per hour; pending when it has a photo or the host asks for approval of everything; `closed` when the wall is off; when visibility is "guests" the device must have a yes reply); `wall_remove(p_slug, p_secret, p_id) returns jsonb` (`{ok, photo}`: the photo to clear away); `club_upload_ok(p_slug, p_secret, p_ext) returns jsonb` (`{ok, path, stale}`; 5 per device per hour, 200 per invitation per day, 1000 kept; `stale` lists up to 20 files the site may clear). `club_uploads` keeps a record per photo place; deleting an invitation empties its `invite_id`, which lets any session clear the files. Owners and admins select, update and delete through RLS.
- Routes: `GET /api/club/wall?slug&before` with the guest's key in the `x-club-key` header (never in the address), `POST /api/club/wall`, `DELETE /api/club/wall`, `POST /api/club/photo` (JPEG/WebP ≤ 3 MB by magic bytes, path `<invite id>/<uuid>.<ext>`).
- Also: `lib/clubwall.ts` (`cleanBody`, `cleanPost`, `postText`, `PIN_ERROR`, `wallPhotoUrl`), `lib/media.ts` (`wallPhotos(sb, inviteId)`, `dropWallPhotos(sb, paths)`).

- [ ] **Step 1: Write the failing tests**
  - `unit.cjs`: `cleanWish("")` → empty; 141 characters → long; "see www.x.com" → link; a listed word → words; "नया साल मुबारक 🎉" → ok.
  - `sql_club.sql`: post → live and listed without `visitor`; another secret cannot remove it, the owner secret can; the 11th post in an hour → busy; a photo post → pending, absent from others' lists, present in the poster's own list; owner RLS can set it live; wall off → closed.
  - `e2e_wall.cjs`: an empty wall reads "Nothing pinned yet. Be the first."; pin the oracle result → edit sheet → post → the card appears with the name; write a wish with a listed word → the message names the problem; remove own card; "Share" on any card offers the card's text and link; a photo wish shows "Waiting for the host's approval"; with the POST forced to fail the sheet keeps the text and says "Could not pin it. Please try again." (Review Focus 4).
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement** the words list, the functions and policies, the routes (photos shrunk in the browser to ≤ 1600 px JPEG first), the wall and the pin sheet, polling every 30 s while visible.
- [ ] **Step 4: Run unit, SQL, e2e, tsc; expect all pass.**
- [ ] **Step 5: Commit** "The Midnight Club: the wall".

### Task 5: Midnight and the souvenir

**Files:**
- Create: `components/club/Midnight.tsx`, `lib/souvenir.ts`, `$S/club/e2e_midnight.cjs`, `$S/club/unit_souvenir.cjs`
- Modify: `components/club/fx.ts` (fireworks), `components/club/sound.ts` (crackle; the bell and tick were there), `components/club/store.ts` (`struck`), `components/club/play.ts` (`saveFile`, shared with the pass), `components/club/ClubGuest.tsx` (the midnight scene; the last stall's button), `components/club/Midway.tsx` (the way to midnight under the tower), `app/styles/club.css`

**Interfaces (as built):**
- `souvenirFrom(exp: Exp, guest: Pick<Guest, "title" | "date" | "when">, results: Results, name: string): SouvenirData`, where `SouvenirData = { brand; sub; year; headline; line; haul; title; date; frames: Frame[]; said: string[]; palette }` and a `Frame` is an oracle card, a prize list (balloons or rings, with the line for nothing won), a mood ticket, or the wish. Only stalls that are on and played make frames; the page adds frames for the rest with a Play button.
- `headlineFor(exp, name)`: the name in capitals when the host's title is in capitals; `NO_NAME` when there is no name.
- `drawSouvenir(g, d, fonts: SouvenirFonts)` at 1080×1920 (`SOUVENIR`, with the headline kept between rows 250 and 480 and inside a 72 px margin); `souvenirBlob(d, fonts): Promise<Blob | null>` waits for the page's fonts first. `SouvenirFonts = { marquee; fell; sans }`, read from `.club`'s `--f-*` properties.
- `haulText(d, url?)` (each played stall's `resultLine`, the wish, the line, the link) replaces the planned `shareText(d, url)`; `whatsappUrl(text)` (`https://wa.me/?text=`); `souvenirFile(name, year)` (`midnight-club-2027-sushil.png`); `WISH_ERROR` for a wish written on the finale (checked with `cleanWish`).
- `ClubState.struck`: set when the haul first shows; after that the tower's button reads "See your haul" and the haul opens without the countdown, fireworks or bell. PLAY AGAIN clears `done`, the results (the wish stays) and `struck`.

- [ ] **Step 1: Write the failing tests** (`e2e_midnight.cjs`): finishing the fourth stall starts the countdown 10…1 (the clock tower's "Skip to midnight" does the same at any time), then "2027 IS YOUR YEAR, SUSHIL!" and "Make it count. Make it unforgettable."; the strip lists the fortune, prizes, rings, ticket and wish; "SHARE ON WHATSAPP" has an `href` starting `https://wa.me/?text=` that contains the invitation link; "Download" saves a PNG of 1080×1920; a Devanagari name renders within the image bounds (pixel scan of the name row, Review Focus 3); "PLAY AGAIN" returns the clock to 11:00 PM and clears results but keeps the name and reply; reduced motion shows the finale without the countdown animation.
- [ ] **Step 2: Run; expect failures.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run; expect all pass; tsc clean.**
- [ ] **Step 5: Commit** "The Midnight Club: midnight and the souvenir".

### Task 6: The host dashboard

**Files:**
- Create: `app/studio/club-actions.ts`, `components/club/studio/ClubStudio.tsx`, `components/club/studio/Section*.tsx` (General, Invitation, Look, Games, Sound, Wall, Publish), `components/club/studio/PhonePreview.tsx`, `$S/club/e2e_studio.cjs`
- Modify: `app/studio/[id]/page.tsx` (render `ClubStudio` for the design), `app/create/page.tsx` (a start form for the design), `app/studio/actions.ts` (keep the card editor from saving over an experience)

**Interfaces:**
- Produces: `startClub(fd: FormData): Promise<void>` (title, date, time → new invite with `experience = defaultExp()`, redirect `/studio/<id>`); `saveClub(id: string, general: Guest, exp: Exp): Promise<{ ok: true; at: string } | { ok: false; error: string }>` (owner only, cleaned with `cleanExp` and `cleanDetails`); `moderate(id: string, postId: string, action: "live" | "hidden" | "delete"): Promise<{ ok: boolean }>`.
- Preview: `<ClubGuest preview exp guest startScene />` in a phone frame; scene picker; preview writes nothing and shows "Preview: nothing is sent".

**As built:**
- Files created: `app/studio/club-actions.ts`, `app/create/club/page.tsx` (the start form; `/create?d=The Midnight Club` and `/studio/new?d=…` redirect here, and the gallery's card links here), `app/preview/[id]/page.tsx` (owner only, `noindex`, framed only by this site: `frame-ancestors 'self'` in `next.config.mjs`), `components/club/studio/{ClubStart,ClubStudio,PhonePreview,PreviewFrame,fields,edit}.tsx|ts`, `components/club/studio/Section{General,Invitation,Look,Games,Sound,Wall,Publish}.tsx`, `app/styles/clubstudio.css`, `$S/club/e2e_studio.cjs`.
- Files changed: `app/studio/[id]/page.tsx` (a club invitation renders `ClubStudio`, with the share card, replies and delete panel drawn on the server), `app/studio/actions.ts` (the card editor's save, autosave and version restore refuse a club invitation or send it to its dashboard; deleting also clears its experience's pictures), `components/InviteEditor.tsx` and `components/WizardSteps.tsx` (the club is a link to its start form, never a card template), `lib/club.ts` (`General`, `generalFrom`, `detailsOf`, `guestOf`, `asGeneral`, `expPaths`), `lib/studio.ts`, `lib/media.ts`, the CSV export and the pay order route (club-aware titles and photos), `middleware.ts` and `app/layout.tsx` (the preview route), `components/club/{ClubGuest,Gate,Letter}.tsx` and `app/styles/club.css` (jumps, logo and photos).
- `startClub(prev: StartState, fd: FormData): Promise<StartState>` (a `useFormState` action: title, date, time; errors name the field); `saveClub(id, general: General, exp: unknown): Promise<{ ok: true; at } | { ok: false; error; fields? }>` (owner only; `cleanExp`, `cleanDetails`; clears pictures the host took out); `wallPosts(id)` and `moderate(id, postId, "live" | "hidden" | "delete")` for the Wall section's pins.
- The General section is kept in the invitation's columns (`n1` title, `n2` project name, which guests never get, `venue`, `date_text`, `time_text`, `details`), the rest in `experience`.
- Saving is automatic: 0.8 s after the last change, a retry after 5 s when the connection drops, a save on leaving the page, and nothing written while a field has a problem (the title, a maps link, a phone number). The status line reads "Changes save by themselves", "Saving…", "Saved" ("Saved. Guests see it now." when live) or "Not saved: …".
- The live preview is an iframe of `/preview/[id]` (the same `ClubGuest` guests get, in preview mode). The dashboard posts each change (`club:update`) and each jump to a scene (`club:jump`) to it; it answers `club:ready` and reports the scene the host reaches (`club:scene`). Origin and source are checked both ways. Beside the sections it is a whole phone scaled to fit; on phones and tablets Edit and Preview take turns, and the preview fills the screen under the toggle.
- Deviations: inside the dashboard the preview shows no "Preview: nothing is sent" badge (it covered the gate's button and the stalls' back button); the stand-alone preview tab shows the note for four seconds, and each action that would send says it. Another account opening `/studio/<id>` gets "This page isn't here" with status 200, not 404, because the studio's loading screen starts the response first (the card editor behaves the same); the HTML carries none of the invitation. `/preview/<id>` returns a real 404. Music and per-moment sound uploads, and publishing from the Publish section, are labelled "Coming soon" until Task 7.

- [x] **Step 1: Write the failing tests** (`e2e_studio.cjs`, logged in as the seeded host): from the gallery, The Midnight Club → start form → dashboard; editing the heading in Invitation changes the preview's letter within 300 ms; Games: turning Balloons off removes it from the preview map; adding a fortune and removing one persist after reload; Look: a palette preset changes the preview's `--club-bg`; changes save by themselves ("Saved" status) and survive reload; Wall: a pending photo post approves to live and hides; another account cannot open the dashboard (404).
- [x] **Step 2: Run; expect failures.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run; expect all pass; run the existing `wizard_e2e`, `edit_e2e`, `tpl_e2e`, `gallery_e2e` too.** Results: `e2e_studio` 93, `wizard_e2e` 67 (three runs), `edit_e2e` 99, `tpl_e2e` 70, `gallery_e2e` 61; the club suites again: unit 134, unit_reply 48, unit_souvenir 29, e2e_midnight 66, e2e_games 154, e2e_wall 106, e2e_wall_delete 8, e2e_reply 90, e2e_open 66, SQL all passed. Test changes: `e2e_wall_delete` and `e2e_reply` open the dashboard's Publish section (the delete panel and replies moved there); `gallery_e2e` previews a card template (the club now links to its start form, which it also checks); `wizard_e2e` waits for the publish box to mount (it raced the page on the last commit too, passing one run in two).
- [x] **Step 5: Commit** "The Midnight Club: the host dashboard".

### Task 7: Publishing, uploads and sharing

**Files:**
- Create: `app/i/[slug]/opengraph-image.tsx` (club invites: the poster with the title and date), `$S/club/e2e_publish.cjs`
- Modify: `components/club/studio/SectionPublish.tsx` (publish through `PayButton` or `publishFree`, link, QR download), `app/api/media/route.ts` (audio kind: MP3, M4A, OGG, WAV by magic bytes, ≤ 10 MB, bucket `invite-audio`), the migration (bucket and owner policies), `components/club/sound.ts` (host music and sounds)

**Interfaces:**
- Route: `POST /api/media?kind=audio` → `{ url }` under `invite-audio/<user id>/<uuid>.<ext>`.
- `cleanExp` accepts only own `invite-media` and `invite-audio` URLs for images and sounds.

**As built:**
- Files created: `app/api/media/audio/route.ts` (sound uploads), `app/i/[slug]/poster/route.tsx` (the poster chat apps show), `lib/og/` (Limelight 400 and Josefin Sans 600 as WOFF, with their OFL licences), `components/ShareQr.tsx`, `$S/club/e2e_publish.cjs`.
- Files changed: `components/club/studio/SectionSound.tsx` and `SectionPublish.tsx` (rewritten: the "Coming soon" labels are gone), `components/club/studio/ClubStudio.tsx` (`pay`, `problem`, `ready()`, blockers), `app/studio/[id]/page.tsx` (price and free mode from the admin settings, `?error=` notices, the share card with its QR code), `components/ShareCard.tsx` (`paid`, `qr`), `components/PayButton.tsx` (`before`), `components/club/sound.ts` (host music and moment sounds), `lib/club.ts` (`AUDIO_BUCKET`, `MAX_AUDIO_BYTES`, `MAX_AUDIO_FILES`, `expAudioPaths`), `lib/media.ts` (housekeeping per bucket, `dropFiles`), `app/studio/club-actions.ts`, `app/studio/actions.ts` and `app/admin/actions.ts` (sounds deleted with what used them), `app/i/[slug]/page.tsx` (preview tags for a club invitation), `next.config.mjs` (the poster's fonts traced into its function), the migration and `supabase/setup.sql` (bucket `invite-audio`), `app/styles/clubstudio.css`, `app/styles/studio.css`.
- `POST /api/media/audio` (multipart field `file`) → `{ url }` under `invite-audio/<user id>/<uuid>.<ext>`, or `{ error }` with 400 (no file), 401 (signed out), 403 (another site, or an account on hold), 413 (over 4 MB), 415 (too short, or not MP3, M4A, Ogg or WAV by its first bytes), 429 (30 files kept), 502 or 503. The bucket is public, limited to those four types and 4 MB, and its policies keep each host to their own folder.
- `GET /i/[slug]/poster` → a 1200×630 PNG of a published club invitation (brand, title, when, venue), cached a day; 404 for drafts, other designs and bad slugs. The guest page's `og:image` and Twitter card point at it with `?v=` (a hash of what it shows), so chat apps fetch a new one after an edit.
- Publishing: the price and free mode come from the admin settings, as for cards. Publish lists what must be fixed first (a title, a maps link, a phone number) with a way back to General; Publish now (free) and Pay (Razorpay) both wait for the latest edit to save (`ready()`), and the server checks the payment's signature or the webhook's before publishing. Live, the section shows the share card (copy, WhatsApp, share sheet, guest view) and a QR code of the link, drawn in the browser by `qrcode` and downloadable as a 1200 px PNG named `<slug>-qr-code.png`.
- Deviations: sound files are limited to 4 MB, not 10 MB, because Vercel functions accept request bodies up to 4.5 MB and the file passes through the route to be checked (an MP3 at 128 kbps fits about four minutes). Sounds have their own route rather than `?kind=audio` on the photo route, which is unchanged. The poster is a route at `/i/[slug]/poster` rather than `opengraph-image.tsx`, so card invitations keep their own tags and the address can carry the version; satori cannot shape Devanagari and the fonts are Latin, so the poster leaves out other scripts and emoji. Host moment sounds are fetched and decoded after the guest's first tap, because iPhone Safari only starts `new Audio()` inside a tap; this needs storage to allow cross-origin reads (Supabase's public objects send `access-control-allow-origin: *`). A host's files are shared by their invitations: a replaced or removed sound is deleted once none of them uses it, uploads never saved are cleared after a day when the host reaches 30 sound files, and deleting an invitation (by the host or an admin) deletes its sounds.

- [x] **Step 1: Write the failing tests** (`e2e_publish.cjs`): in free mode Publish makes the link live and shows it with a QR that downloads as PNG; in paid mode the Pay button opens checkout against the local Razorpay stand-in and the webhook publishes; an uploaded MP3 replaces the built-in music (the guest page requests its URL after the first tap); a text file renamed `.mp3` is refused; the OG image route returns `image/png` for `mclub01`.
- [x] **Step 2: Run; expect failures.**
- [x] **Step 3: Implement.**
- [x] **Step 4: Run; expect all pass.** Results: `e2e_publish` 105 (sounds added, played, replaced and removed; the route's refusals and its 30-file limit; the guest page playing the host's files, and the built-in sound when a file is missing; free publishing with the blockers, the QR code and its PNG, the preview tags and the poster; Razorpay checkout faked in the page with the signature made from the local test key; a forged signature refused; the webhook alone; deleting a draft with its sounds). The club suites again: unit 134, unit_reply 48, unit_souvenir 29, e2e_midnight 66, e2e_games 154, e2e_wall 106, e2e_wall_delete 8, e2e_reply 90, e2e_open 66, e2e_studio 93, SQL all passed (now also the sound bucket and its policies); `wizard_e2e` 67, `edit_e2e` 99, `tpl_e2e` 70, `gallery_e2e` 61; `tsc` clean; the production build passes, with the poster's two fonts traced into its function. `/studio/[id]` now loads 244 kB of JavaScript first (238 kB before), for Task 8.
- [x] **Step 5: Commit** "The Midnight Club: publishing, uploads and sharing".

### Task 8: Full testing, performance and handover

**Files:**
- Create: `$S/club/e2e_small.cjs`
- Modify: `docs/ROADMAP.md` (the template, what is not yet done), `$S/runall.sh` (the club suites)

**As built:**
- Files created: `components/club/studio/ClubStudioLazy.tsx` (the club dashboard through `next/dynamic`), `$S/club/e2e_small.cjs`, `$S/club/perf.cjs` and `perf2.cjs` (scripts loaded, gate paint and first tap), `$S/club/nojs_studio.cjs` (the dashboard's styles with JavaScript off), `$S/club/record.cjs` (the owner's recording and screenshots), `$S/club/sheet.cjs` (contact sheets), `$S/gw/build_prod.sh` and `$S/gw/start_prod.sh` (a production build and `next start` from a copy of the repo), `$S/prod_run.sh` (every suite against that server).
- Files changed: `app/styles/club.css` (small phones, below), `app/studio/[id]/page.tsx` (imports the dashboard through `ClubStudioLazy`), `docs/ROADMAP.md` (the template in "What already works" and a Midnight Club note), `$S/club/run_all.sh` (runs `e2e_small` at 320 and 360 px), `$S/club/e2e_publish.cjs` (skips checkout and the webhook against `next start`).
- `e2e_small` (101 checks) walks the journey by buttons with reduced motion, from the gate to the souvenir and the wall, with the longest default mood answers set in the database. In every scene it checks that nothing scrolls sideways, that nothing leaves the screen, and that no word breaks across two lines (each word's letters are measured; one on two line tops fails). `NAME=long` uses "Bartholomew Fitzgerald-Ramachan".
- What the small phones found: the mood ticket broke long answers mid-word on every phone under 390 px ("Octo/ber", "grand/parents"). It now measures its own width (a container query) and below 232 px puts each answer under its label. The haul's mood frame and the wall card's mood grid broke words at 320 px; they keep two columns only while each column holds a long answer (112 and 110 px), and one column otherwise. The machine's windows broke "grandparents" at 320 px; under 360 px they have 4 px of side padding. At 390 px and wider nothing changes.
- Measured on the production build: a card invitation (Royal Portico) loads no club code (24 scripts, 1394 kB unpacked, 672 kB of it the existing 3D door, loaded after the page). A club invitation loads 25 scripts, 268 kB over the wire (813 kB unpacked); the stalls, the wall and midnight load when reached. On an iPhone 13 profile at 4× CPU the gate paints in about 0.24 s and answers a tap at about 0.6 s; with slow 4G added, about 1.7 s and 4.0 s. The card studio had been downloading the club dashboard: with `ClubStudioLazy` it loads 796 kB unpacked instead of 877 kB, and `/studio/[id]` first-load JavaScript is 215 kB instead of 244 kB. The dashboard's styles still arrive with the server's HTML, so it never shows unstyled.
- Deviations: against `next start`, `e2e_publish` skips Razorpay checkout and the webhook, because `lib/razorpay.ts` ignores `RAZORPAY_API_BASE` in production, so the made-up local key goes to Razorpay itself and is refused; those parts passed on the dev server in Task 7. The club's studio page still loads the card editor (about 107 kB unpacked): a dynamic import of `InviteEditor` in the server page did not split its client parts in Next 14.2, and splitting them means reworking the card editor, so it is left for later. Step 2 used `$S/gw/build_prod.sh`, which builds a copy in `$S/buildcheck` and leaves the dev server's `.next` alone, instead of `$S/gw/build.sh`. The club suites stay in `$S/club/run_all.sh`, and `$S/prod_run.sh` runs it and then `$S/runall.sh`, instead of joining `$S/runall.sh`. The owner's recording is at 390×844, an iPhone 12 to 15 screen.

- [x] **Step 1: Write `e2e_small.cjs`** (Review Focus 5): 320×568, reduced motion, the journey by buttons only from the gate to the souvenir; `document.documentElement.scrollWidth <= 320` in every scene.
- [x] **Step 2: Run every suite** (`$S/runall.sh` plus the club suites), `npx tsc --noEmit -p .`, `$S/gw/build.sh`; then the club suites against `next start`. Results against `next start`: unit 134, unit_reply 48, unit_souvenir 29, e2e_midnight 66, e2e_games 154, e2e_wall 106, e2e_wall_delete 8, e2e_reply 90, e2e_open 66, e2e_studio 93, e2e_publish 87 (checkout and the webhook skipped), e2e_small 101 at 320 px, 101 at 360 px and 101 at 320 px with the long name, SQL all passed; the site's 15 suites all passed (curtain_e2e 45, wizcurtain_e2e 28, wizard_e2e 67, history_e2e 32, guest_prog 27, tpl_e2e 70, gallery_e2e 61, edit_e2e 99, font_e2e 12, guest_e2e 57, app_e2e 48, pages_e2e 69, admin_smoke 31, admin_head_e2e 33, intro_e2e 36). On the dev server, e2e_small passed 101 at 320, 360, 375 and 390 px. `tsc` clean; the production build passes.
- [x] **Step 3: Measure** the guest page JavaScript (card invitations must not load the club chunk: check the network log of `/i/<a card slug>`), and first paint of the gate on an iPhone 13 profile with 4× CPU throttling (under 2 s).
- [x] **Step 4: Screenshots and a short screen recording for the owner; update the roadmap; commit and push the branch.** A 98-second recording of the journey on a phone, from typing a name at the gate to the souvenir, and 11 screenshots.
- [ ] **Step 5: Ask the owner** before applying the migration to the live database and before publishing to main.
