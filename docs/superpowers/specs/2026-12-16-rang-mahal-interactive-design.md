# Rang Mahal: a living scene

Date: 2026-12-16. Approved in conversation: the living scene plus more realism (option 1 of three).

## Intent

Rang Mahal opens behind a velvet curtain onto a palace hall. The host asked for it to become
interactive and more realistic. The guest opening the invitation on their phone should feel they are
standing in a real hall they can play with: the curtains and chandelier answer the tilt of the phone and
the touch of a finger. This is the premium template (₹499), so the delight is the point. The lettering
must stay as readable as it is now.

## Goals

- More realism, still drawn entirely in code (no photos):
  - velvet with a soft sheen on every fold, heavier gold fringe, tassels with visible threads;
  - a polished marble floor that reflects the candles; carved arches; pillars with capitals;
  - a chandelier with cut-crystal tiers that throw small rainbow sparkles;
  - light beams falling through a faint haze of drifting dust;
  - candles with wax drips and warm light spilling onto the steps;
  - a carpet runner with a gold border; fuller roses with buds and leaves.
- Interaction, once the curtain is open:
  - tilting the phone, or moving the mouse, moves the curtains, chandelier and hall slightly against
    each other, while the lettering stays still;
  - a finger can pull the curtain open (a plain tap still opens it);
  - a tap bursts petals from that spot, makes a nearby candle flare, or sets the chandelier swaying and
    sparkling.
- iPhones ask once for motion access, on the guest's first tap. If they say no, everything else works.

## Non-goals

- The palace-themed guest website around the card. It belongs to Phase 4, the guest website.
- Photos, video, WebGL or new libraries.
- Interactions for the other templates. The mechanism reads the template's own data, so others can
  opt in later.

## Anti-goals

- Lettering that moves, blurs or gets harder to read.
- A heavier first load that delays the curtain on a mid-range phone.
- Motion for guests whose phone asks for reduced motion.
- The card changing under the host while they edit it.

## Approaches considered

1. **A living scene inside the card (chosen).** The artwork is split into depth planes, each its own
   SVG image. CSS moves the planes and the curtain reveal handles the touches. It fits the existing
   pipeline: static art files cached for good, one image per layer. Moving image layers is cheap on
   phones, and there are no new dependencies.
2. **A palace-themed guest website:** a scrolling story around the card. Deferred to Phase 4.
3. **Both now:** twice the work and risk, and the website half belongs with Phase 4's RSVP work.

Ways of building option 1 that were set aside:

- **A canvas or WebGL scene.** three.js is already used for the door. It could look more real, but it
  means rewriting the art. It would load heavier, and the editor and gallery thumbnails would no longer
  show the same card.
- **Animating inside one big SVG.** The art uses heavy blur filters, so phones would redraw the whole
  image on every frame.

## Design

### Depth planes

- An element can carry `depth` from 1 to 3. The default, 0, is the back wall. Each depth in use becomes
  its own art file: `back.svg` for depth 0, with the page colour, then one file per nearer depth.
- Rang Mahal's planes:
  - 0: the wall, arcade, floor, candelabra and stairs;
  - 1: the chandelier, on a plane of its own so it can swing;
  - 2: the drapes and swags;
  - 3: the roses.
- Flames and glints carry an optional depth, so each light rides with its plane.
- DocCard draws the planes in order, then the dim, then the lights grouped by plane, then the lettering.
  At rest the card looks exactly like today's single-image card. A pixel diff checks this before any
  drawing changes.
- An element can be marked `swing`. Tapping it swings its plane from the middle of the element's top
  edge.

### Interaction

All of this lives in the curtain reveal and works only on the opened card.

- **Parallax.** The source is the mouse position over the card on desktop, or the tilt of the phone,
  smoothed. Near planes move the most, about 1.5% of the card's width. The back wall and the lettering
  stay still. While the scene is live, the near planes are scaled up slightly so no edge ever shows.
- **iPhone permission.** The guest's first tap on the curtain or the card asks for motion access
  (`DeviceOrientationEvent.requestPermission`). If they refuse, or the phone has no sensor, there is no
  tilt and nothing else changes.
- **Pull.** Dragging the closed curtain sideways parts the leaves under the finger. Let go past a fifth
  of the way and it opens; otherwise it springs back. Tap, Enter and Space still open it, and vertical
  swipes still scroll the page. The automatic opening waits while a finger is down. While closed, the
  leaves part a little every few seconds as a hint.
- **Taps on the open card.**
  - Anywhere: a burst of petals in the template's petal colours, starting at that spot. The number on
    screen is capped.
  - Near a flame: that candle flares.
  - On the chandelier: it swings, settling over about three seconds, and all its crystals sparkle.
  - Taps on links and buttons do nothing extra.
- **Reduced motion.** The still card, as now: no curtain, no parallax, no tap effects.
- **Editor.** No interactions, and Play mode is unchanged. The wizard's Preview step gets everything.
- **Off screen.** The existing idle pause also stops listening to the tilt.

### Realism

- `lib/curtain.ts`:
  - a sheen line along each velvet ridge;
  - heavier, two-tone fringe with beaded ends;
  - tassels with many fine threads and a wrapped neck.
- `lib/hall.ts`, plus new ornaments where a part is its own layer:
  - a marble floor with veining, inlaid tiles in perspective, and the candles' and candelabra's light
    reflected in it;
  - carved bands on the arches, rosettes in the spandrels, and fluted columns with fuller capitals;
  - cut-crystal tiers and bead swags on the chandelier, with rainbow-tinted sparkles among the glints;
  - soft light beams with drifting dust motes, added as a new living layer (`fx.motes`);
  - candles with more drips, a melted rim and a brighter wick, and more light on the steps;
  - a gold border and a woven pattern on the runner;
  - roses with more petals, buds with sepals, and veined leaves.

### Left to the builder

The exact amplitudes, timings and counts; the art file names; the drawing details; and whether the
back wall also moves a little against the lettering.

## Testing

- A new end-to-end suite for the interactions:
  - mouse parallax on desktop, and tilt on an emulated phone using synthetic orientation events;
  - pull open, and spring back;
  - petal burst, candle flare, chandelier swing;
  - reduced motion, and an editor card that stays still.
- A pixel diff of the still card before and after the plane split.
- All existing suites, the type check and the production build. Screenshots and a phone video for the
  host.
