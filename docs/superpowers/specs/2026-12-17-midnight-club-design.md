# The Midnight Club: design

A New Year 2027 party invitation that plays like a midnight carnival. It is a new kind of Nimantran
invitation (an "experience"), made and published from the studio like any other, and opened by guests
at the usual invitation link.

Approved by the owner on 2026-12-17: built inside Nimantran, and **not similar to the reference**
(diwali.nailin.it, a Diwali party invite designed and built by Sameep Rehlan). The owner's brief was
inspired by that site; this design keeps the brief's ingredients and gives them a different story,
structure, look, cast and wording. Nothing is copied from the reference: no art, code or text.

## Why

The owner wants guests to feel they have walked into a New Year carnival, not opened a greeting card:
a personal welcome, an invitation worth opening, a reply that earns an entry pass, four stalls that say
something about each guest's 2027, a wall where everyone's results gather, and a souvenir to share. It
is for the owner's own New Year party first and, as a Nimantran template, for any host after that.

## Goals

- A guest goes from their name to a confirmed entry pass in under a minute, and can then play.
- All four stalls are real games with clear win and lose states; every drag or flick has a button.
- Every word, picture, prize, colour and sound is editable by the host, with a live preview.
- Replies, wall posts and results are stored in the database; the host sees replies and moderates the wall.
- Works on phones first, then tablets and desktops; respects reduced motion; sound only after a tap.

## Non-goals (this release)

- Emailing the pass (Nimantran cannot send email yet). The pass shows on screen, downloads as an image
  and stays on the guest's own pass link.
- A door scanner that marks guests as checked in (Phase 6). The pass QR opens the guest's pass page.
- Live push updates on the wall: it refreshes every 30 seconds and after the guest's own posts.
- Server-checked game outcomes. Prizes are for fun; the dashboard says not to promise anything valuable.
- Hindi and Marathi interface text for this template (every guest-facing line is host-editable instead).

## Anti-goals (failure even if it works)

- Anything that reads as a re-skin of the reference (see "Not similar" below).
- A static card with decorations on it.
- Invented activity: the wall shows only real posts; an empty wall invites the first pin. The host's
  preview never writes anything and says so.
- A guest's phone number or email shown to anyone but the host and site admins.

## Not similar: how it differs from the reference

| | Reference | The Midnight Club |
|---|---|---|
| Story spine | Strike a match, burn the letter, scroll the page | The last hour of 2026: a clock runs from 11:00 PM to midnight. Each stall played moves it 15 minutes; the fourth strikes twelve, a countdown runs and fireworks open the finale |
| Structure | One long page: poster, signs, postcard, a row of stall tabs | Scenes: the gate, the envelope, the letter, the midway (a night map with a clock tower and five places to go in any order), midnight |
| Opening | Loader of diyas, matchbox, burning envelope | A ticket booth under marquee bulbs, an admission ticket printed with your name, turnstile and gates; a wax seal you press and hold until it cracks |
| Details | Three hanging signboards | The letter unfolds; its foot is a printed programme with a live countdown to the party |
| Reply | Postcard, hosts approve, pass by email | The letter's tear-off stub: "YES, I'M COMING!" punches it into an admission ticket with a QR code, at once |
| Fortune | A parrot picks a card | The Oracle, a veiled automaton in a glass booth, fans a deck of constellation cards, one per category |
| Balloons | Air rifle at a wall of balloons | A slingshot fires shooting stars at balloons drifting up the night sky; each balloon carries a piece of 2026's bad luck |
| Ring toss | Rings onto banta bottles on a shelf | Neon hoops onto champagne bottles on a slowly turning tray |
| Lucky draw | A drum turned by a crank drops a slip | The Mood Machine: brass, gears and six spinning dials; turning the crank stops them one by one and it prints a ticket |
| Wall | A marquee strip above the stalls, "mohalle ki deewar" | A noticeboard by the gate, "The Midnight Wall" (host can rename it), with ticket-stub cards pinned by brass tacks |
| End | A list of what you won | The clock strikes twelve; a souvenir strip (fortune, balloons, rings, mood, wish) prints like a photo-booth strip |
| Look | Diwali reds, pinks and yellows, bunting, diyas | Midnight blue, burgundy velvet, antique gold, warm ivory, marquee bulbs, vintage circus posters |
| Type | Bakbak One, Bungee, Teko, Barlow | Limelight (marquee), IM Fell English (the letter and fortunes), Josefin Sans (everything else) |
| Words | chitthi, kholo, pakka, mohalla, deewar, kismat | The brief's own lines; defaults never use the reference's phrases |

Game numbers stay as the brief sets them (12 balloons, 10 shots, at most 4 pops; 10 rings, at most 2
wins) and the host can change them.

## What the guest meets

1. **Gate.** Night sky, a ferris wheel and tents in silhouette, a marquee sign whose bulbs light in turn
   while the page loads: "THE MIDNIGHT CLUB", "Welcome to the last night of the year." A ticket booth
   asks "What's your name, dost?" with "LET ME IN". The name prints onto an admission ticket, the
   turnstile clicks, the gates swing open: "Arre Sushil! Your midnight invitation has arrived." The name
   is remembered on the device; a personal link (`?name=`) fills it in.
2. **Envelope.** Their name on the front, a wax seal; press and hold (or tap the button) until the seal
   cracks, the flap lifts and the letter slides out.
3. **Letter.** The host's letter ("Dear {name}," and the text), signed by the host. It unfolds into the
   programme: date and time with a live countdown, venue with the map link, dress code, host and
   contact. Scrolling moves from the letter to the reply stub.
4. **Reply.** "YES, I'M COMING!" asks full name, mobile, email and number of guests, then punches the
   stub into an admission ticket with a QR code: download it, add it to the calendar, open it again from
   its own link. "CAN'T MAKE IT" gets a friendly animation (the moon takes off its hat) and a note that
   the games are still open. The answer can be changed.
5. **The midway.** A map of the fair at night: the clock tower in the middle, four stalls and the wall
   around it. Tap a place to go there. The clock shows how far the night has gone.
6. **Stalls.** Each has a title, a one-line how-to, the game, a result, and "PIN TO MY WALL", "SHARE",
   "NEXT STALL" and play again. Results are kept on the device and saved to the database.
7. **The wall.** Real posts only. Pin a result or write a wish (edit before posting), optionally add a
   photo. Remove your own. Share any card.
8. **Midnight.** After the fourth stall (or from the clock at any time): ten-second countdown, the bell,
   fireworks, "2027 IS YOUR YEAR, SUSHIL!", "Make it count. Make it unforgettable." The souvenir strip
   prints; "SHARE MY RESULTS", "SHARE ON WHATSAPP", "PLAY AGAIN"; the strip downloads as an image.

A mute button is always in reach. Reduced motion shows still scenes and the games still play.

## What the host meets

Choosing The Midnight Club in the gallery asks for the event's name, date and time, then opens the
dashboard in the studio. Sections, as in the brief:

- **General:** project name, event title, host name, date and time, venue and address, maps link,
  dress code, contact, reply-by date.
- **Invitation:** greeting, heading, letter text, letter font, size, alignment, paper, decorations.
- **Look:** colour palette (presets and custom), backdrop image, logo, photos, scenery, button style,
  effects (confetti, fireworks, sparkle).
- **Games:** each stall on or off, its title, how-to, prizes and colour; fortunes by category (add and
  remove); mood machine lists; numbers of shots, rings and wins.
- **Music and sound:** upload music, upload sounds for five moments, sound on or off by default.
- **Wall:** on or off, photos allowed, what needs approval, who can see it; the moderation list
  (approve, hide, delete).
- **Publish:** preview in a new tab, save draft, publish (the usual Nimantran publishing and payment),
  link and its QR code; the reply list with phone, email and guests, and the CSV export.

A phone-sized live preview sits beside every section and changes as the host types; it can jump to any
scene. Changes save by themselves.

## Rules

- Nothing a guest does is public until they pin it. Text posts appear at once after a word filter and
  posting limits; photos wait for the host's approval (the host can make text wait too).
- A guest's device holds a random secret; the database keeps only its hash. Owning a post or a reply
  means holding that secret (or, for a reply, its pass code).
- Phone and email are visible only to the host and site admins. Photos are shrunk in the browser before
  upload, which also strips location data.
- Limits per device and per invitation on replies, posts and uploads; the database enforces them.
- Every guest-facing text the host writes is shown as text, never as markup.

## How it is built (the builder's calls)

- **Data.** `invites.experience` (jsonb) holds the template's settings; the general fields use the
  invitation's existing columns (title, venue, details) so lists, admin and exports keep working.
  `rsvps` gains phone, email, a pass code and the device hash. New tables: `wall_posts` and
  `club_visits` (results per device). New public functions do every guest write, with limits; hosts
  read and moderate through row level security as owners. Buckets: `wall-photos` (guest photos, owner
  moderation) and `invite-audio` (host music and sounds).
- **Routes.** The guest page renders the experience when the design is The Midnight Club; the pass has
  its own page. Guest writes go through route handlers that call the database functions, as replies do
  today. The dashboard replaces the card editor on the studio page for this design.
- **Front end.** React components under `components/club/`, styles in `app/styles/club.css` scoped to
  the experience. Art is drawn in code (SVG and canvas): poster-style shapes, halftone, stars, bulbs.
  GSAP runs the cinematic sequences; canvas draws fireworks, confetti and the games; the experience is
  loaded only on its own pages. Tailwind is left out (its reset would restyle the rest of Nimantran)
  and Framer Motion adds nothing on top of GSAP.
- **Sound.** Effects and the default music are synthesised in the browser: an original music-box
  arrangement of Auld Lang Syne (a traditional, public-domain tune), so nothing needs a licence. Hosts
  can upload their own.
- **Sharing.** Web Share with the souvenir image where the phone supports it, WhatsApp links, image
  downloads, and a link preview image for the invitation.
- **QR codes.** Drawn in the browser (the `qrcode` package) for the pass and the host's share panel.

## Calls made while writing this up (the owner can overturn any)

- **Price:** ₹999 by default, as a premium template; site admins can change it on the settings page like
  any other template's price.
- **Occasion:** a new "New Year" occasion under Party, so the template shows in that category.
- **Order:** the reply is offered after the letter but is not required to play; "Reply later" goes
  straight to the midway, and the reply booth stays on the map.
- **History:** the card editor's version history does not cover this template in this release; changes
  save as the host types.

## Testing

Playwright suites in the scratch folder against the local stand-ins, as for the rest of Nimantran:
the guest journey (gate to pass, both answers), each game to a win and a loss (with a fixed seed),
the wall (post, edit, remove, limits, photo approval), the dashboard (each section changes the preview,
saves, publishes, the QR), the database functions in SQL, then type checking and a production build.

## Stages

1. Design system and opening (gate, envelope), the template, routing and settings type.
2. Letter, programme, reply and the entry pass, with their database changes.
3. The four stalls and the midway clock.
4. The wall, with moderation and photos.
5. Midnight: countdown, fireworks, the souvenir strip and sharing.
6. The creator dashboard and live preview.
7. Publishing, link and QR, uploads for music and sounds, link preview image.
8. Full testing, performance and handover.

Before the live database changes and before publishing, the owner is asked.
