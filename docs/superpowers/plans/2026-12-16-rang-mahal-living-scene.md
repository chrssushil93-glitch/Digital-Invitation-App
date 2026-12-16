# Rang Mahal Living Scene Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rang Mahal's opened card becomes a hall the guest can tilt and touch, drawn with more
realistic detail, without moving the lettering or changing the card in the editor.

**Architecture:** The artwork is split into depth planes: one static SVG file per depth, each shown as
its own image layer. Flames and glints are grouped by plane so they move with it. A client hook in the
curtain reveal moves the planes with CSS custom properties (tilt or mouse) and handles taps: petal
burst, candle flare, chandelier swing. The curtain gets a pull gesture. The drawing upgrades stay in the
existing ornament files.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript, plain CSS (`app/styles/invite.css`),
SVG drawn in code, Playwright scratch suites, ImageMagick `compare` for pixel diffs.

**Spec:** `docs/superpowers/specs/2026-12-16-rang-mahal-interactive-design.md`

## Global Constraints

- No photos, video, WebGL or new libraries.
- The lettering never moves; only the art planes and lights do.
- Reduced motion: the still card as now. No curtain, no parallax, no tap effects.
- Editor: no interactions, Play mode unchanged. The wizard's Preview step gets everything.
- Motion access on iPhone is asked once, on the guest's first tap. A refusal only removes the tilt.
- Nearest plane moves at most about 1.5% of the card's width.
- The curtain opens when released past a fifth (0.2) of the pull. Below that it springs back.
- The chandelier's swing settles over about 3 s. Burst petals on screen are capped.
- Art files stay static and cached for good (`/art/<id>/<file>`, immutable).
- No first-load cost that delays the curtain: total art gzip at most 1.5× today's (measured in Task 1).
- Scratch suites live in the scratchpad (`$S`), as before. The type check is `npx tsc --noEmit -p .`.

## Review Focus

1. A vertical swipe that starts on the closed curtain on a phone: the page scrolls, and the curtain
   neither opens nor sticks half-pulled.
2. Taps on the music button, the replay button or any link near the card: no burst or flare, and the
   control still works.
3. "Open the curtain again" in the Preview step: no leftover pull, swing or burst petals. Listeners are
   not doubled, so one tap gives one burst.
4. Rapid taps (15 in a second): burst petals stay under the cap, and none are left once they finish.
5. The mouse leaving the card, or the phone held in landscape: the scene eases back to rest without a
   jump, and the tilt axes follow the screen's rotation.

---

### Task 1: Depth planes

**Files:**
- Modify: `lib/doc.ts` (types, `layerSvg`, `artFiles`, `artSvg`, `artOf`, `layersOf`, new `depthsOf`,
  `planeFile`)
- Modify: `components/DocCard.tsx` (plane images; lights grouped by plane; data attributes for the hook)
- Modify: `lib/templates.ts` (Rang Mahal depths, `swing`, light depths)
- Modify: `app/styles/invite.css` (`.fxz` light groups; `crsettle` also on the groups)
- Test: `$S/planes_check.cjs` (node, via `$S/art/tl.cjs`) and `$S/planes_diff.sh` (pixel diff)

**Interfaces:**
- Produces, in `lib/doc.ts`:
  - `OrnEl.depth?: 1 | 2 | 3` and `ShapeEl.depth?: 1 | 2 | 3`: how far in front of the back wall the
    element hangs. 0, the default, is the wall.
  - `OrnEl.swing?: boolean`: a tap swings its plane from the middle of the element's top edge.
  - `Spark = [x, y, size, depth?]`.
  - `DocFx.motes?: { n: number; box: [x: number, y: number, w: number, h: number] }`. Used in Task 5;
    typed here.
  - `depthsOf(page: Page): number[]`: sorted distinct non-zero depths of back elements.
  - `planeFile(depth: number): string`, which returns `depth-<d>.svg`.
  - `layerSvg(doc, page, which, depth = 0)`. For "back": the page colour only at depth 0, plus back
    elements whose `depth ?? 0` equals the depth. "front" ignores depth.
  - `artOf(doc, id?)` returns `{ back, planes: { z: number; src: string }[], front, item }`.
- Produces, in the DocCard DOM, for Tasks 2 and 3:
  - each plane is `img.dlayer[data-z="<d>"]`; a swinging plane also has `data-swing` and
    `style="--ox:<%>;--oy:<%>"`, its pivot as a share of the card;
  - lights are `.dfx > .fxz[data-z="<d>"]` (the swinging group has the same `--ox`/`--oy`), after
    `.fxdim`;
  - `article.gcard` carries `data-swing-box="x y w h"` (percent of card) when a swing element exists;
  - the petal layer is `.dfx.front[data-pc="c1 c2 …"]`.

- [ ] **Step 1: Baseline.** With the current build served (`bash $S/gw/prod.sh`), save the Rang Mahal
  card (`node $S/art/rmcard.cjs $S/planes/before.png "" 420`) and the gzip sizes of today's art files.
  Stop that server.
- [ ] **Step 2: Write `$S/planes_check.cjs`.** Assertions on Rang Mahal:
  - `artFiles` lists `back.svg, depth-1.svg, depth-2.svg, depth-3.svg` and no `front.svg`;
  - `depthsOf` equals `[1,2,3]`;
  - `layerSvg(…, "back", 1)` contains the chandelier and none of the drapes, and has no page `<rect`
    fill at the start;
  - every other template's `artFiles` is unchanged from the baseline list in the script.

  Composite check: render old `back.svg` versus the stack `back.svg, depth-1, depth-2, depth-3` in one
  page. `compare -metric AE -fuzz 1%` must give 0 differing pixels.
- [ ] **Step 3: Run it and see it fail.** `artFiles` has no depth files yet.
- [ ] **Step 4: Implement the `lib/doc.ts` interfaces above,** then set Rang Mahal's depths:
  - chandelier: `depth: 1, swing: true`;
  - drapes and festoon: 2;
  - the three rose banks: 3;
  - chandelier flames and glints: depth 1 (via `on()` gaining a depth argument).
- [ ] **Step 5: DocCard.** Draw the plane images in depth order after `back`, with the same `loading`
  and `decoding`. FxBack draws `.fxdim`, then one `.fxz[data-z]` per depth that has lights. Add the
  data attributes listed in Interfaces.
- [ ] **Step 6: CSS.** `.fxz` is `position:absolute; inset:0`. Nothing else changes: the groups sit
  inside `.dfx`, which already settles with the planes.
- [ ] **Step 7: Check.** `node $S/planes_check.cjs` passes. With dev running, save
  `$S/planes/after.png`; `compare -metric AE -fuzz 1% before.png after.png` reports at most 0.1% of
  pixels. `npx tsc --noEmit -p .` is clean, and `curtain_e2e` and `tpl_e2e` pass.
- [ ] **Step 8: Commit** `lib/doc.ts components/DocCard.tsx lib/templates.ts app/styles/invite.css`:
  "Card art in depth planes, lights grouped by plane".

### Task 2: Live scene: parallax and taps

**Files:**
- Create: `lib/tilt.ts` (pure tilt mapping)
- Create: `components/useLiveScene.ts` (client hook: pointer, orientation, rAF loop, taps)
- Modify: `components/CurtainReveal.tsx` (turn the hook on when open; first-tap permission)
- Modify: `app/styles/invite.css` (parallax, live scale, flare, swing, burst petals)
- Test: `$S/tilt_check.cjs` (node) and `$S/live_e2e.cjs` (Playwright, server on :3100)

**Interfaces:**
- Consumes: the Task 1 DOM contract.
- Produces:
  - `tiltOffset(beta: number, gamma: number, angle: number, rest: { beta: number; gamma: number }): [number, number]`
    in `lib/tilt.ts`. Each value is in −1..1, a full swing is 18°, and the axes are rotated for a screen
    angle of 0, 90, 180, 270 or −90.
  - `askMotion(): void` in `components/useLiveScene.ts`. It must be called synchronously inside a tap
    handler. It asks iOS once per page load; elsewhere it does nothing.
  - `useLiveScene(wrap: RefObject<HTMLElement>, on: boolean): void`. While on:
    - sets `data-live` on the wrap;
    - writes `--px`/`--py` (−1..1, eased) on the wrap;
    - handles taps on `.crcard`.

    Turning it off removes all of that and its listeners.
- CSS contract: `.cr[data-live] [data-z]` uses
  `translate: calc(var(--px) * var(--zx) * 1cqw) calc(var(--py) * var(--zx) * .6cqw)`, with `--zx` of
  0 / .45 / 1 / 1.5 for depths 0–3. Near planes get `scale: 1.03` while live.

- [ ] **Step 1: `$S/tilt_check.cjs`.** Assertions:
  - `tiltOffset(rest.beta, rest.gamma, 0, rest)` is `[0,0]`;
  - gamma +18° at angle 0 gives `[1,0]`, and +36° clamps to `[1,0]`;
  - beta +18° gives `[0,1]`;
  - at angle 90, gamma +18° gives `[0,−1]` and beta +18° gives `[1,0]`;
  - at 180 the result is mirrored.
- [ ] **Step 2: `$S/live_e2e.cjs`.** Desktop 1280×900 on `/i/live01`, a published Rang Mahal row:
  - before open there is no `data-live`;
  - after open, moving the mouse to the card's right edge gives a non-zero translate on `[data-z="3"]`,
    zero on `[data-z="0"]` and zero on `.dbox`;
  - mouse out returns to 0 within 1.5 s (Focus 5);
  - a click on the card gives 8–12 `.fxbp`, and 0 after 3.5 s;
  - 15 rapid clicks keep `.fxbp` at or under 60 and leave none after 4 s (Focus 4);
  - a click on a flame gives that `.fxfl` the class `flare`;
  - a click in `data-swing-box` gives `swing` to both `[data-swing]` and `.fxz[data-z="1"]`, with a
    computed `rotate` that is not 0 at 400 ms.

  iPhone 13, with `DeviceOrientationEvent.requestPermission` stubbed to count calls:
  - the first tap asks once, and a second tap does not;
  - when granted, synthetic `deviceorientation` events move `[data-z="2"]`;
  - when denied, they move nothing, but bursts still work.

  The rest:
  - a click on the music button gives no `.fxbp` and music state toggles (Focus 2);
  - reduced motion: no `.crstage`, no `data-live`, a click gives no `.fxbp`;
  - the editor `/create?d=Rang%20Mahal`, customise step: no `data-live`, a click on the card gives no
    `.fxbp`;
  - the Preview step: after "Open the curtain again" and reopening, one click gives 8–12 `.fxbp`, never
    double (Focus 3);
  - no page errors.
- [ ] **Step 3: Run both and see them fail** (no `lib/tilt.ts`, no live scene).
- [ ] **Step 4: Implement `lib/tilt.ts`.**
- [ ] **Step 5: Implement `useLiveScene` and `askMotion`.**
  - Mouse: only `pointerType === "mouse"` sets the target, from the pointer's position over the card;
    `pointerleave` and window `blur` reset it to 0.
  - Orientation: the first event sets the rest pose, which drifts 1% per event towards the current
    pose; the angle comes from `screen.orientation.angle` (or `window.orientation`).
  - The rAF loop eases 12% per frame and stops when settled. It pauses while the wrap has `data-idle`.
  - Taps (`pointerdown` on `.crcard`, ignored inside `a, button, input, select, textarea, label, audio`
    or anything with a click handler role):
    - a burst of 8–12 `i.fxbp` into `.dfx.front`, coloured from `data-pc`, each removed on
      `animationend`; skipped when 60 or more are on screen;
    - every `.fxfl` within 4.5% of the card width of the tap gets `flare`, removed on `animationend`;
    - a tap inside `data-swing-box` restarts `swing` on `[data-swing]` and its `.fxz`, together with
      `.fxgl` getting `burst`.
- [ ] **Step 6: CurtainReveal.** Call `askMotion()` in the stage's click and in a one-time
  `pointerdown` on the card, then `useLiveScene(wrapRef, phase === "open" || phase === "opening")`.
  The replay resets with the phase.
- [ ] **Step 7: CSS.**
  - Parallax rule as in Interfaces, with `will-change: translate` only under `[data-live]`.
  - `.fxfl.flare`: 1.2 s, 1.7× scale and full opacity, then back.
  - `.swing` keyframes on `rotate` about `var(--ox) var(--oy)`: 2.4° → −1.7° → 1.1° → −.6° → .25° → 0
    over 3 s.
  - `.fxgl.burst`: a staggered flash.
  - `.fxbp`: a petal like `.fxpt` with `--dx`/`--dy`/`--r` set per petal; a 2.6–3.2 s fling then
    fall-and-fade.
  - All of it inside `prefers-reduced-motion: no-preference`.
- [ ] **Step 8: Run both checks and see them pass.** `npx tsc --noEmit -p .` is clean.
- [ ] **Step 9: Commit** the four files: "Rang Mahal comes alive: tilt, petal bursts, candle flare,
  chandelier swing".

### Task 3: Pull the curtain open

**Files:**
- Modify: `components/CurtainReveal.tsx`, `app/styles/invite.css`
- Test: extend `$S/live_e2e.cjs`; `curtain_e2e` must still pass

**Interfaces:**
- Consumes: the phases of `CurtainReveal`.
- Produces:
  - `--pull` (0..1) on `.crset`;
  - `data-pulling` on `.cr` while a finger or mouse drags;
  - `data-pulled` once the curtain opened from a pull, which selects the `to`-only opening keyframes.

- [ ] **Step 1: Tests.** On a phone:
  - dragging 30% of the stage's width and releasing gives phase `opening` within 300 ms;
  - dragging 10% gives `--pull` back to 0 within 800 ms, the phase still `closed`, and no open from the
    click that follows;
  - during a drag past 3 s the auto-open does not fire;
  - a vertical touch swipe of 300 px on the curtain (CDP touch events) scrolls the page by more than
    100 px and the phase stays `closed` (Focus 1);
  - a plain tap still opens, and so do Enter and Space (`curtain_e2e`);
  - the closed leaves move by a few percent within 7 s without input (peek).
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** pointer handlers on `.crstage`:
  - capture the pointer; pull = |dx| ÷ (half the stage width), clamped;
  - a click that follows a drag of more than 6 px is ignored;
  - `touch-action: pan-y` on the stage; `pointercancel` springs back;
  - the auto-open timer is cleared on `pointerdown` and re-armed at the full `autoOpenMs` after a
    spring-back.
- [ ] **Step 4: CSS.**
  - Leaves: `transform: translateX(calc(var(--pull,0) * ∓62%)) scaleX(calc(1 - var(--pull,0) * .3))`.
  - `data-pulled` opening keyframes have only `to` (`translateX(∓104%) scaleX(.5)`), 1.3 s ease-out.
  - Spring-back is a transition on `transform` when not pulling.
  - Peek is `crpeek`, an 8 s loop that starts after 1.6 s, `translateX(∓3%)` for about 0.8 s. It is off
    under `data-pulling` and reduced motion.
- [ ] **Step 5: Run `live_e2e`, `curtain_e2e` and `wizcurtain_e2e`; see them pass.**
- [ ] **Step 6: Commit:** "Pull the Rang Mahal curtain open with a finger".

### Task 4: Velvet, fringe and tassels

**Files:**
- Modify: `lib/curtain.ts` (`cloth`, `fringe`, `tassel`)
- Test: `$S/art/orns.cjs drape festoon` sheets, the curtain sheet `$S/art/curtain.cjs`, size budget

- [ ] **Step 1:** Record the current sheet images and the sizes of `back.svg`, `depth-2.svg` and the
  curtain files.
- [ ] **Step 2: `cloth`.** A narrow sheen stroke (the `sheen` colour, soft blur, about 0.35 opacity)
  along each ridge, inside the existing clip.
- [ ] **Step 3: `fringe`.** Longer threads in two tones with a slight wave, a small bead at each end,
  and a shadow under the braid.
- [ ] **Step 4: `tassel`.** About 30 fine threads, a wrapped neck with diagonal bands, and a lit ball
  head.
- [ ] **Step 5: Check.** Render and inspect the sheets and the card at 2× (the velvet should read as a
  rounded pile). Art gzip stays within the budget. `npx tsc --noEmit -p .` is clean.
- [ ] **Step 6: Commit:** "Velvet sheen, heavier fringe, threaded tassels".

### Task 5: The hall in more detail

**Files:**
- Modify: `lib/hall.ts`:
  - `arcade`: carved bands on the archivolts, spandrel rosettes, fluted shafts, fuller capitals;
  - `chandelier`: cut-crystal tiers, bead swags, prism drops;
  - `candle` / `stairs`: more drips, a melted rim, a wick, brighter light pools, a gold border and a
    woven pattern on the runner;
  - `roses`: more petal rings, buds with sepals, veined leaves.
- Create: ornaments `floor` (marble veining, perspective tiles, candle and candelabra reflections) and
  `beams` (soft light shafts) in `lib/hall.ts`, registered in the ornament table.
- Modify: `lib/palace.ts` (reflection positions from the existing plans, if needed)
- Modify: `lib/templates.ts` (floor and beams replace the plain floor rect; `fx.motes`; some glints
  marked rainbow)
- Modify: `components/DocCard.tsx` and `app/styles/invite.css`:
  - motes are `i.fxmt` in the depth-0 lights, drifting slowly inside `motes.box` and twinkling;
  - rainbow glints use the `.fxgl.rb` hue-shifted star. A spark becomes rainbow when its size is
    negative, so `Spark` keeps its shape.
- Test: `$S/art/orns.cjs` sheets, `$S/art/rmcard.cjs`, `planes_check.cjs`, size budget

- [ ] **Step 1: Floor and reflections.** Render the floor alone, then the card. The reflections sit
  under each candelabra and at the stair candles' foot.
- [ ] **Step 2: Arcade carving and capitals.** Render and inspect at 2×.
- [ ] **Step 3: Chandelier crystals; rainbow glints.** Render; check the glints still land on the drops
  (the e2e flare and swing still pass).
- [ ] **Step 4: Candles, runner border, roses.** Render and inspect.
- [ ] **Step 5: Beams and motes.** Motes count 18 and are hidden under reduced motion and on a closed
  curtain, like the other lights.
- [ ] **Step 6: Check.**
  - `planes_check` still passes for the file list;
  - total art gzip is at most 1.5× the Task 1 baseline;
  - on an iPhone 13 with 4× CPU throttling, the curtain image paints within 1.5 s of navigation;
  - `npx tsc --noEmit -p .` is clean.
- [ ] **Step 7: Commit:** "Rang Mahal: marble floor, carved arcade, crystal chandelier, light and dust".

### Task 6: Verify, show and hand over

- [ ] **Step 1:** `bash $S/runall.sh` passes, as do `live_e2e`, `wizcurtain_e2e`, `planes_check` and
  `tilt_check`.
- [ ] **Step 2:** `next build` passes, and `live_e2e` passes against `next start`.
- [ ] **Step 3:** Phone screenshots (closed, open, mid-swing) and a phone video of: pull open, tilt,
  tap bursts, the chandelier swing. Send them to the host.
- [ ] **Step 4:** Update the Rang Mahal paragraph in `docs/ROADMAP.md`. Commit, then push
  `claude/gallant-babbage-lpt7ed`.
- [ ] **Step 5:** Ask before publishing to the live site or `main`.
