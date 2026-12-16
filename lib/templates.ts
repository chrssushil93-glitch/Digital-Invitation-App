/**
 * The built-in templates, each a document in the shared format (lib/doc.ts) with its own layout,
 * typefaces and ornaments. They join the original designs in lib/designs.ts; an invitation stores the
 * template's name, so names never change once a template is published.
 *
 * Positions are on the 900 × 1600 artboard. Text sits in blocks that grow with what the host types; the
 * six pieces of the invitation (gk, names, occ, when, venue, msg) are the ones the card editor can resize
 * and move. Every template reads well in English, Hindi and Marathi: wording a template adds of its own
 * is given in all three.
 */
import type { Design } from "./designs";
import type { Block, ColorRef, Doc, El, Item, L10n, NamesOpt, OrnEl, Paint, ShapeEl, Spark, TStyle, Theme } from "./doc";
import type { ElId } from "./layout";
import type { OrnId } from "./ornaments";
import { candelabraPlan, chandelierPlan, stairPlan, type Flame } from "./palace";

// ---------------------------------------------------------------- shorthand

const block = (x: number, y: number, w: number, h: number, items: Item[], o: Partial<Block> = {}): Block => ({ t: "block", x, y, w, h, items, ...o });
const orn = (k: OrnId, x: number, y: number, w: number, h: number, o: Partial<OrnEl> = {}): OrnEl => ({ t: "orn", orn: k, x, y, w, h, ...o });
const shape = (k: ShapeEl["shape"], x: number, y: number, w: number, h: number, o: Partial<ShapeEl> = {}): ShapeEl => ({ t: "shape", shape: k, x, y, w, h, ...o });
type ElOpts = TStyle & { text?: L10n; names?: NamesOpt; when?: "line" | "stack"; sep?: string };
const el = (id: ElId, o: ElOpts): Item => ({ k: "el", el: id, ...o });
const text = (t: L10n, o: TStyle): Item => ({ k: "text", text: t, ...o });
const io = (k: OrnId, w: number, h: number, o: { c?: ColorRef; c2?: ColorRef; c3?: ColorRef; cs?: ColorRef[]; p?: Record<string, number>; o?: number } = {}): Item => ({ k: "orn", orn: k, w, h, ...o });
const gap = (h: number): Item => ({ k: "gap", h });
const doc = (theme: Theme, bg: Paint | Paint[], els: El[], grain?: number): Doc => ({ v: 1, theme, pages: [{ bg, els }], ...(grain ? { grain } : {}) });

const GOLD = ["#9a6a1f", "#f3d68c", "#b9852e", "#fbe7a8", "#a87422", "#e9c46f"];
const ROSE_GOLD = ["#a8604f", "#f2c4b3", "#c98c7a", "#f8d9cc", "#a8604f", "#e3aa96"];
const SILVER = ["#7d8794", "#f4f6f8", "#a7b0bb", "#ffffff", "#8d96a3", "#d9dee4"];
// for pale cards: the same metals without the near-white highlights, which vanish on cream and blush
const GOLD_ON_PALE = ["#7a5214", "#c49440", "#8f6420", "#d9ae5c", "#7a5214", "#b8893a"];
const ROSE_ON_PALE = ["#8a4a3c", "#c98774", "#9c5a49", "#d99a87", "#8a4a3c", "#b9705e"];

const WEDS: L10n = { en: "weds", hi: "संग", mr: "आणि" };
const JOIN_US: L10n = { en: "Join us to celebrate", hi: "जश्न में शामिल हों", mr: "आनंदात सहभागी व्हा" };

// ---------------------------------------------------------------- weddings

const shubhVivah = doc(
  { bg: "#5c0f1e", ink: "#f6e7c8", accent: "#d9a94e", soft: "#e8c992", foil: GOLD, display: "cinzel", body: "cormorant", script: "pinyon" },
  { rad: [0.5, 0.42, 0.78], stops: [["#83203a", 0], ["#5c0f1e", 0.62], ["#3e0812", 1]] },
  [
    orn("mandala", 110, 420, 680, 680, { c: "soft", c2: "soft", o: 0.09 }),
    orn("frame", 34, 34, 832, 1532, { c: "foil", p: { sw: 4, gap: 20, notch: 42, inner: 0.5 } }),
    orn("corners", 64, 64, 772, 1472, { c: "foil", c2: "accent", p: { s: 150, style: 0, top: 0 } }),
    orn("archsimple", 190, 470, 520, 760, { c: "foil", o: 0.32, p: { sw: 2, double: 1, gap: 14 } }),
    orn("toran", 0, 0, 900, 200, { c: "#e8892a", c2: "#3f7d3a", c3: "#f8c851", front: true, p: { n: 15, y: 14, sag: 18 } }),
    block(120, 222, 660, 170, [
      text("॥ श्री गणेशाय नमः ॥", { f: "tiro", s: 32, c: "soft" }),
      el("gk", { f: "display", s: 25, ls: 0.34, c: "soft" }),
    ], { v: "top", gap: 22 }),
    block(150, 440, 600, 640, [
      el("names", { f: "script", s: 150, lh: 1.08, c: "foil", lines: 2, names: { layout: "stack", amp: { text: WEDS, f: "cormorant", s: 46, it: true, c: "soft" } } }),
      io("divider", 360, 56, { c: "foil", c2: "accent", p: { style: 0 } }),
      el("occ", { f: "display", s: 32, ls: 0.3, c: "soft" }),
    ], { gap: 16 }),
    block(150, 1110, 600, 330, [
      el("when", { f: "body", s: 34, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 34, it: true, c: "ink" }),
      gap(4),
      el("msg", { f: "body", s: 30, lh: 1.42, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.18,
);

const ivoryEdition = doc(
  { bg: "#f6f0e5", ink: "#1f1b16", accent: "#8c6a3f", soft: "#6f665a", foil: ["#8c6a3f", "#d9b98a", "#9a7647", "#e8cfa5", "#8c6a3f"], display: "bodoni", body: "cormorant", script: "bodoni" },
  { lin: 180, stops: [["#f8f3ea", 0], ["#efe7d8", 1]] },
  [
    orn("archsimple", 150, 130, 600, 1190, { c: "accent", o: 0.85, p: { sw: 2.2, double: 1, gap: 16 } }),
    orn("sparkles", 300, 180, 300, 110, { c: "accent", o: 0.55, p: { n: 3, seed: 4, min: 8, max: 14 } }),
    block(190, 330, 520, 100, [
      el("gk", { f: "body", s: 27, ls: 0.24, caps: true, c: "soft", text: { en: "Together with their families", hi: "परिवारों के आशीर्वाद से", mr: "कुटुंबीयांच्या आशीर्वादाने" } }),
    ], { v: "bottom" }),
    block(165, 450, 570, 560, [
      el("names", { f: "display", s: 124, wt: 400, lh: 1.0, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "bodoni", it: true, s: 170, c: "accent", lh: 0.9 } } }),
    ]),
    block(190, 1020, 520, 280, [
      io("divider", 180, 28, { c: "accent", p: { style: 3 } }),
      el("occ", { f: "body", s: 30, ls: 0.3, caps: true, c: "soft" }),
      el("msg", { f: "body", s: 30, it: true, lh: 1.4, c: "soft" }),
    ], { v: "top", gap: 16 }),
    block(100, 1350, 700, 220, [
      el("when", { f: "display", s: 32, ls: 0.06, c: "ink", sep: "  ·  " }),
      el("venue", { f: "body", s: 33, it: true, c: "soft" }),
    ], { v: "top", gap: 8 }),
  ],
  0.14,
);

const sheeshMahal = doc(
  { bg: "#0e3b2e", ink: "#f4e8c8", accent: "#d4af61", soft: "#a9c9b6", foil: GOLD, display: "playfair", body: "cormorant", script: "playfair" },
  { rad: [0.5, 0.45, 0.8], stops: [["#17573f", 0], ["#0e3b2e", 0.6], ["#082519", 1]] },
  [
    orn("jali", 0, 1462, 900, 138, { c: "accent", o: 0.4, p: { s: 46 } }),
    orn("arch", 105, 110, 690, 1352, { c: "foil", c2: "accent", p: { sw: 4, gap: 26, cusps: 7, top: 70 } }),
    orn("sparkles", 170, 380, 560, 900, { c: "accent", o: 0.55, p: { n: 9, hole: 0.72, min: 6, max: 13, seed: 12 } }),
    orn("fanoos", 18, 0, 72, 400, { c: "foil", c2: "#f6d27a" }),
    orn("fanoos", 810, 0, 72, 330, { c: "foil", c2: "#f6d27a" }),
    block(210, 420, 480, 110, [el("gk", { f: "body", s: 25, ls: 0.3, caps: true, c: "soft" })], { v: "bottom" }),
    block(185, 545, 530, 470, [
      el("names", { f: "display", s: 108, it: true, wt: 500, lh: 1.08, c: "foil", lines: 2, names: { layout: "stack", amp: { text: "&", f: "cormorant", s: 56, it: true, c: "ink" } } }),
      io("divider", 300, 40, { c: "accent", p: { style: 1 } }),
      el("occ", { f: "body", s: 30, ls: 0.32, caps: true, wt: 600, c: "soft" }),
    ], { gap: 14 }),
    block(170, 1050, 560, 360, [
      el("when", { f: "body", s: 30, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 29, lh: 1.4, c: "soft" }),
    ], { v: "top", gap: 12 }),
  ],
  0.16,
);

const gendaPhool = doc(
  { bg: "#fbf3e2", ink: "#6e2412", accent: "#e8891c", soft: "#f5b83d", display: "fraunces", body: "fraunces", script: "greatvibes" },
  { rad: [0.5, 0.55, 0.8], stops: [["#fffaf0", 0], ["#f8ecd4", 1]] },
  [
    orn("mandala", 210, 560, 480, 480, { c: "soft", c2: "soft", o: 0.16 }),
    orn("leaves", 0, 1290, 300, 310, { c: "#3f7a3a", c2: "#5d9a4a", flip: "y" }),
    orn("leaves", 600, 1290, 300, 310, { c: "#3f7a3a", c2: "#5d9a4a", flip: "xy" }),
    orn("dots", 300, 1505, 300, 34, { c: "accent", c2: "soft", c3: "#c43d1c", p: { n: 11 } }),
    orn("swag", 0, 0, 900, 380, { c: "accent", c2: "#a8400c", c3: "soft", front: true, p: { n: 3, r: 21, depth: 120 } }),
    block(150, 390, 600, 90, [el("gk", { f: "body", s: 26, ls: 0.26, caps: true, wt: 500, c: "ink", o: 0.8 })], { v: "bottom" }),
    block(110, 545, 680, 490, [
      el("names", { f: "script", s: 140, lh: 1.02, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "fraunces", s: 56, it: true, c: "accent" } } }),
      io("divider", 340, 54, { c: "accent", c2: "soft", p: { style: 0 } }),
      el("occ", { f: "body", s: 42, it: true, c: "accent" }),
    ], { gap: 12 }),
    block(150, 1050, 600, 330, [
      el("when", { f: "body", s: 30, wt: 600, caps: true, ls: 0.08, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 31, c: "ink" }),
      gap(2),
      el("msg", { f: "body", s: 28, it: true, lh: 1.42, c: "ink", o: 0.82 }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

const roseQuartz = doc(
  { bg: "#f7e4e0", ink: "#6b2f3a", accent: "#c07a6b", soft: "#e9b8ae", foil: ROSE_ON_PALE, display: "cormorant", body: "cormorant", script: "pinyon" },
  { lin: 165, stops: [["#fbefec", 0], ["#f3d7d2", 1]] },
  [
    orn("frame", 52, 52, 796, 1496, { c: "accent", o: 0.55, p: { sw: 2, double: 0 } }),
    orn("florals", 0, 0, 430, 430, { c: "#6b2f3a", c2: "#9fb39a", c3: "#e7a69c", p: { seed: 4 } }),
    orn("florals", 470, 1170, 430, 430, { c: "#6b2f3a", c2: "#9fb39a", c3: "#e7a69c", flip: "xy", p: { seed: 9 } }),
    orn("rings", 340, 300, 220, 170, { c: "foil", c2: "#ffffff" }),
    block(150, 480, 600, 80, [el("gk", { f: "body", s: 26, ls: 0.3, caps: true, c: "ink", o: 0.75 })], { v: "bottom" }),
    block(120, 590, 660, 500, [
      el("occ", { f: "body", s: 34, ls: 0.34, caps: true, wt: 600, c: "foil" }),
      gap(6),
      el("names", { f: "body", s: 122, it: true, wt: 500, lh: 1.02, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "cormorant", it: true, s: 76, c: "foil", lh: 0.9 } } }),
      io("divider", 240, 34, { c: "accent", p: { style: 1 } }),
    ], { gap: 14 }),
    block(150, 1110, 600, 300, [
      el("when", { f: "body", s: 34, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 29, lh: 1.4, c: "ink", o: 0.8 }),
    ], { v: "top", gap: 10 }),
  ],
  0.12,
);

const haldiSunshine = doc(
  { bg: "#f4b414", ink: "#4a2a05", accent: "#fff7e0", soft: "#e9a20b", display: "fraunces", body: "montserrat", script: "fraunces" },
  { rad: [0.5, 0.3, 0.85], stops: [["#fbd451", 0], ["#f5b51c", 0.55], ["#eb9c0a", 1]] },
  [
    orn("mandala", -160, 760, 1220, 1220, { c: "ink", c2: "ink", o: 0.06 }),
    orn("sparkles", 40, 60, 820, 760, { c: "accent", o: 0.8, p: { n: 9, hole: 0.5, seed: 21, min: 8, max: 18 } }),
    orn("sunflower", 270, 90, 360, 360, { c: "accent", c2: "#e39b06", p: { n: 18 } }),
    orn("leaves", 0, 1300, 300, 300, { c: "#2f6b2f", c2: "#4f8f3a", flip: "y" }),
    orn("leaves", 600, 1300, 300, 300, { c: "#2f6b2f", c2: "#4f8f3a", flip: "xy" }),
    block(90, 490, 720, 330, [
      el("gk", { f: "body", s: 26, ls: 0.32, caps: true, wt: 600, c: "ink" }),
      el("occ", { f: "display", s: 210, wt: 800, it: true, lh: 1.0, c: "#b03a0a", lines: 1, dvs: 0.85 }),
    ], { gap: 4 }),
    block(90, 830, 720, 200, [
      el("names", { f: "body", s: 54, wt: 700, caps: true, ls: 0.1, lh: 1.2, c: "ink", lines: 2, names: { layout: "inline", amp: { text: "&", f: "fraunces", s: 62, it: true, wt: 600, c: "accent" } } }),
    ]),
    block(130, 1050, 640, 300, [
      io("divider", 150, 22, { c: "ink", p: { style: 3 } }),
      el("when", { f: "body", s: 28, wt: 600, caps: true, ls: 0.1, c: "ink" }),
      el("venue", { f: "body", s: 28, wt: 500, c: "ink" }),
      el("msg", { f: "display", s: 30, it: true, lh: 1.4, c: "ink" }),
    ], { v: "top", gap: 12 }),
  ],
  0.2,
);

const mehendiRaat = doc(
  { bg: "#3d4a1c", ink: "#f4e9cf", accent: "#d1ad5f", soft: "#a9bd76", foil: GOLD, display: "amita", body: "cormorant", script: "amita" },
  { rad: [0.5, 0.45, 0.8], stops: [["#536224", 0], ["#3d4a1c", 0.6], ["#2a3412", 1]] },
  [
    orn("henna", 26, 0, 118, 1600, { c: "accent", p: { sw: 2.2, step: 150 } }),
    orn("henna", 756, 0, 118, 1600, { c: "accent", flip: "x", p: { sw: 2.2, step: 150 } }),
    orn("mandala", 340, 120, 220, 220, { c: "accent", c2: "accent" }),
    orn("dots", 330, 1490, 240, 30, { c: "accent", c2: "soft", c3: "#e07a3a", p: { n: 9 } }),
    block(170, 380, 560, 100, [el("gk", { f: "body", s: 25, ls: 0.3, caps: true, wt: 600, c: "soft" })], { v: "bottom" }),
    block(170, 490, 560, 520, [
      el("occ", { f: "display", s: 96, wt: 700, lh: 1.1, c: "foil", lines: 1 }),
      el("names", { f: "display", s: 100, wt: 700, lh: 1.15, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "cormorant", s: 52, it: true, c: "accent" } } }),
      io("divider", 260, 38, { c: "accent", p: { style: 2 } }),
    ], { gap: 10 }),
    block(180, 1040, 540, 380, [
      el("when", { f: "body", s: 32, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 29, lh: 1.42, c: "soft" }),
    ], { v: "top", gap: 12 }),
  ],
  0.16,
);

const sangeetNight = doc(
  { bg: "#14153a", ink: "#f5f0ff", accent: "#f2b84b", soft: "#a3a8ee", display: "montserrat", body: "montserrat", script: "greatvibes" },
  { rad: [0.5, 0.38, 0.85], stops: [["#2a2c6e", 0], ["#191a48", 0.55], ["#0c0c26", 1]] },
  [
    orn("spotlights", 0, 0, 900, 980, { c: "#0a0b22", c2: "accent", o: 0.95, p: { n: 4 } }),
    orn("music", 30, 300, 840, 1060, { c: "soft", o: 0.5, p: { n: 8, band: 0.13, min: 30, max: 52, seed: 9 } }),
    shape("ellipse", 60, 1420, 780, 260, { fill: { rad: [0.5, 0.5, 0.5], stops: [["#f2b84b", 0, 0.32], ["#f2b84b", 1, 0]] } }),
    orn("lights", 0, 1400, 900, 150, { c: "#3a3d7a", c2: "accent", cs: ["#f2b84b", "#ff8fb1", "#8fd3ff", "#b6ff9e"], p: { n: 16, sag: 70 } }),
    block(100, 520, 700, 400, [
      el("gk", { f: "body", s: 25, ls: 0.38, caps: true, wt: 600, c: "soft" }),
      el("occ", { f: "script", s: 190, lh: 1.05, c: "accent", lines: 1 }),
      text({ en: "An evening of music and dance", hi: "संगीत और नृत्य की एक शाम", mr: "संगीत आणि नृत्याची एक संध्याकाळ" }, { f: "body", s: 24, ls: 0.22, caps: true, wt: 500, c: "soft" }),
    ], { gap: 8 }),
    block(90, 930, 720, 200, [
      el("names", { f: "body", s: 62, wt: 800, caps: true, ls: 0.05, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline", amp: { text: "&", f: "greatvibes", s: 84, c: "accent" } } }),
    ]),
    block(130, 1140, 640, 250, [
      el("when", { f: "body", s: 27, wt: 600, caps: true, ls: 0.14, c: "ink" }),
      el("venue", { f: "body", s: 27, wt: 500, c: "ink", o: 0.88 }),
      el("msg", { f: "body", s: 25, lh: 1.45, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.12,
);

const gildedNoir = doc(
  { bg: "#0d0b09", ink: "#efe3c8", accent: "#c9a35b", soft: "#9a8a6a", foil: GOLD, display: "bodoni", body: "montserrat", script: "bodoni" },
  { rad: [0.5, 0.42, 0.8], stops: [["#241d16", 0], ["#14100c", 0.6], ["#070605", 1]] },
  [
    orn("decoframe", 40, 40, 820, 1520, { c: "foil", p: { sw: 2.4, gap: 22, step: 34 } }),
    orn("corners", 70, 70, 760, 1460, { c: "accent", c2: "accent", p: { s: 110, style: 2 } }),
    orn("decofan", 210, 170, 480, 240, { c: "foil", p: { n: 17, sw: 2 } }),
    orn("decofan", 270, 1340, 360, 180, { c: "foil", o: 0.75, flip: "y", p: { n: 13, sw: 2 } }),
    block(160, 440, 580, 90, [el("gk", { f: "body", s: 25, wt: 500, caps: true, ls: 0.4, c: "soft" })], { v: "top" }),
    block(120, 530, 660, 540, [
      el("names", { f: "display", s: 118, wt: 400, lh: 1.02, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "bodoni", s: 120, it: true, c: "foil", lh: 0.95 } } }),
      io("divider", 300, 44, { c: "foil", p: { style: 2 } }),
      el("occ", { f: "display", s: 46, it: true, c: "accent" }),
    ], { gap: 16 }),
    block(150, 1090, 600, 250, [
      el("when", { f: "body", s: 25, wt: 500, caps: true, ls: 0.2, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 25, caps: true, ls: 0.12, c: "ink", o: 0.85 }),
      el("msg", { f: "display", s: 28, it: true, lh: 1.45, c: "soft" }),
    ], { v: "top", gap: 12 }),
  ],
  0.2,
);

// ---------------------------------------------------------------- birthdays

const PARTY_CS = ["#ff5a5f", "#3ec1d3", "#ffd23f", "#7b61ff", "#2ec27e"];

const partyPop = doc(
  { bg: "#fff4e0", ink: "#23205a", accent: "#ff5a5f", soft: "#ffd23f", display: "baloo", body: "baloo", script: "baloo" },
  "#fff4e0",
  [
    orn("confetti", 0, 0, 900, 1600, { cs: PARTY_CS, p: { n: 44, hole: 0.62, size: 18, seed: 5 } }),
    orn("balloons", 540, 30, 340, 520, { c: "ink", cs: ["#ff5a5f", "#3ec1d3", "#ffd23f", "#7b61ff", "#2ec27e"] }),
    shape("rect", 92, 612, 760, 880, { rx: 64, fill: "accent" }),
    shape("rect", 72, 592, 760, 880, { rx: 64, fill: "#ffffff", stroke: "ink", sw: 5 }),
    block(80, 180, 480, 380, [
      el("gk", { f: "display", s: 104, wt: 800, lh: 0.95, c: "ink", lines: 2, text: { en: "Let's party!", hi: "चलो पार्टी करें!", mr: "चला पार्टी करूया!" } }),
    ], { v: "bottom", align: "start" }),
    block(112, 640, 680, 440, [
      el("occ", { f: "body", s: 30, wt: 700, caps: true, ls: 0.2, c: "accent" }),
      el("names", { f: "display", s: 130, wt: 800, lh: 1.0, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", s: 64, c: "accent" } } }),
    ], { gap: 6 }),
    block(112, 1090, 680, 360, [
      io("divider", 140, 22, { c: "accent", p: { style: 3 } }),
      el("when", { f: "body", s: 32, wt: 700, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 30, wt: 500, c: "ink", o: 0.8 }),
      el("msg", { f: "body", s: 28, wt: 500, lh: 1.35, c: "ink", o: 0.75 }),
    ], { v: "top", gap: 10 }),
  ],
);

const goldenHour = doc(
  { bg: "#f3e7d3", ink: "#3b2a1a", accent: "#a8823f", soft: "#7a6450", foil: GOLD_ON_PALE, display: "cinzel", body: "cormorant", script: "pinyon" },
  { lin: 180, stops: [["#f7eddb", 0], ["#e9d5b4", 1]] },
  [
    orn("glitter", 0, 0, 900, 430, { c: "foil", p: { n: 170, seed: 3, edge: 1 } }),
    orn("glitter", 0, 1370, 900, 230, { c: "foil", p: { n: 120, seed: 9, edge: 2 } }),
    shape("ellipse", 120, 380, 660, 660, { stroke: "foil", sw: 3 }),
    shape("ellipse", 140, 400, 620, 620, { stroke: "accent", sw: 1.2, o: 0.6 }),
    block(170, 450, 560, 520, [
      el("gk", { f: "script", s: 136, lh: 1.05, c: "foil", lines: 1, text: { en: "Celebrate", hi: "जश्न", mr: "सोहळा" } }),
      el("names", { f: "display", s: 66, wt: 500, lh: 1.15, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "pinyon", s: 60, c: "accent" } } }),
      el("occ", { f: "display", s: 26, ls: 0.34, c: "accent" }),
    ], { gap: 10 }),
    block(150, 1080, 600, 300, [
      io("divider", 220, 30, { c: "foil", p: { style: 1 } }),
      el("when", { f: "body", s: 34, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 29, lh: 1.4, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.14,
);

const twinkle = doc(
  { bg: "#d9eaf6", ink: "#2a3f66", accent: "#f6c445", soft: "#ffffff", display: "fraunces", body: "dmsans", script: "fraunces" },
  { lin: 180, stops: [["#cfe4f4", 0], ["#e6f1f9", 0.7], ["#f2f7fb", 1]] },
  [
    orn("stars", 0, 0, 900, 1300, { c: "accent", o: 0.9, p: { n: 14, band: 0.15, min: 7, max: 15, seed: 11 } }),
    orn("mobile", 110, 0, 680, 520, { c: "ink", c2: "accent", c3: "soft" }),
    orn("clouds", 0, 1320, 900, 280, { c: "soft", c2: "#bcd8ee" }),
    block(150, 560, 600, 90, [el("gk", { f: "body", s: 26, wt: 600, caps: true, ls: 0.3, c: "ink", o: 0.7 })], { v: "bottom" }),
    block(110, 660, 680, 420, [
      el("occ", { f: "display", s: 42, it: true, wt: 500, c: "ink", o: 0.8 }),
      el("names", { f: "display", s: 124, wt: 600, lh: 1.02, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", s: 60, it: true, c: "ink" } } }),
      io("stars", 160, 40, { c: "accent", p: { n: 3, seed: 2, min: 8, max: 14 } }),
    ], { gap: 8 }),
    block(140, 1090, 620, 240, [
      el("when", { f: "body", s: 29, wt: 700, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 27, c: "ink" }),
      el("msg", { f: "body", s: 26, lh: 1.42, c: "ink", o: 0.8 }),
    ], { v: "top", gap: 10 }),
  ],
);

// ---------------------------------------------------------------- anniversaries

const silverLaurels = doc(
  { bg: "#eef1f4", ink: "#2d3748", accent: "#8a94a6", soft: "#5a6577", foil: SILVER, display: "cinzel", body: "cormorant", script: "cormorant" },
  { rad: [0.5, 0.35, 0.85], stops: [["#ffffff", 0], ["#eef1f4", 0.55], ["#dfe4ea", 1]] },
  [
    orn("frame", 56, 56, 788, 1488, { c: "foil", p: { sw: 2.4, gap: 12, inner: 0.6 } }),
    orn("laurel", 140, 250, 620, 620, { c: "foil", c2: "accent" }),
    block(240, 380, 420, 360, [
      el("gk", { f: "body", s: 34, it: true, c: "soft", text: { en: "Celebrating love", hi: "प्यार का जश्न", mr: "प्रेमाचा सोहळा" } }),
      el("names", { f: "display", s: 62, wt: 500, lh: 1.12, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", f: "cormorant", s: 46, it: true, c: "accent" } } }),
    ], { gap: 10 }),
    block(150, 905, 600, 150, [
      io("divider", 240, 30, { c: "foil", p: { style: 1 } }),
      el("occ", { f: "display", s: 30, ls: 0.3, c: "ink" }),
    ], { gap: 14 }),
    block(150, 1090, 600, 340, [
      el("when", { f: "body", s: 34, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 30, lh: 1.4, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.1,
);

const eucalyptus = doc(
  { bg: "#edf1e9", ink: "#2f3d33", accent: "#6f8f76", soft: "#a9bba9", display: "playfair", body: "dmsans", script: "playfair" },
  { lin: 180, stops: [["#f1f4ee", 0], ["#e1e8dc", 1]] },
  [
    orn("eucalyptus", 0, 0, 520, 560, { c: "#5b7a63", c2: "#9db5a0" }),
    orn("eucalyptus", 610, 1320, 290, 280, { c: "#5b7a63", c2: "#9db5a0", flip: "xy" }),
    block(170, 560, 560, 90, [el("gk", { f: "body", s: 25, wt: 500, caps: true, ls: 0.36, c: "accent" })], { v: "bottom" }),
    block(120, 655, 660, 400, [
      el("names", { f: "display", s: 108, wt: 500, lh: 1.06, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", s: 58, it: true, c: "accent" } } }),
      io("divider", 140, 20, { c: "accent", p: { style: 3 } }),
    ], { gap: 12 }),
    block(160, 1085, 580, 270, [
      el("occ", { f: "display", s: 40, it: true, c: "accent" }),
      el("when", { f: "body", s: 25, wt: 600, caps: true, ls: 0.16, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 26, c: "ink" }),
      el("msg", { f: "display", s: 28, it: true, lh: 1.42, c: "ink", o: 0.75 }),
    ], { v: "top", gap: 10 }),
  ],
  0.1,
);

// ---------------------------------------------------------------- parties

const midnightToast = doc(
  { bg: "#0f3b40", ink: "#f4ead8", accent: "#e7c46a", soft: "#86bdb8", foil: GOLD, display: "greatvibes", body: "montserrat", script: "greatvibes" },
  { rad: [0.5, 0.4, 0.85], stops: [["#1a5a60", 0], ["#0f3b40", 0.55], ["#08262a", 1]] },
  [
    orn("lights", 0, 0, 900, 170, { c: "#0a2a2e", c2: "accent", cs: ["#e7c46a", "#fff3c4"], p: { n: 14, sag: 80 } }),
    orn("glasses", 250, 200, 400, 300, { c: "foil", c2: "accent" }),
    orn("bubbles", 90, 1395, 720, 190, { c: "accent", o: 0.55, p: { n: 22, max: 16, seed: 31 } }),
    orn("frame", 48, 48, 804, 1504, { c: "accent", o: 0.5, p: { sw: 2, double: 1, gap: 10 } }),
    block(120, 520, 660, 100, [el("gk", { f: "body", s: 25, ls: 0.32, caps: true, wt: 600, c: "soft", text: JOIN_US })], { v: "bottom" }),
    block(100, 640, 700, 400, [
      el("names", { f: "script", s: 150, lh: 1.05, c: "foil", lines: 2, names: { layout: "stack", amp: { text: "&", f: "montserrat", s: 40, wt: 600, c: "ink" } } }),
      el("occ", { f: "body", s: 25, caps: true, ls: 0.4, wt: 600, c: "accent" }),
    ], { gap: 10 }),
    block(140, 1060, 620, 300, [
      io("divider", 240, 36, { c: "foil", p: { style: 2 } }),
      el("when", { f: "body", s: 27, wt: 600, caps: true, ls: 0.14, c: "ink" }),
      el("venue", { f: "body", s: 26, c: "ink", o: 0.88 }),
      el("msg", { f: "body", s: 25, lh: 1.45, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.14,
);

const ohBaby = doc(
  { bg: "#fbe8de", ink: "#6b3e2e", accent: "#e08a72", soft: "#f4c2a8", display: "fraunces", body: "dmsans", script: "greatvibes" },
  { lin: 180, stops: [["#fdf0e8", 0], ["#f7dccd", 1]] },
  [
    orn("wreath", 140, 320, 620, 620, { c: "#8fa883", c2: "#a9c19c", c3: "accent", p: { seed: 8, from: 300, to: 600 } }),
    orn("sparkles", 60, 60, 780, 1100, { c: "accent", o: 0.55, p: { n: 8, hole: 0.7, min: 7, max: 14, seed: 6 } }),
    block(160, 100, 580, 250, [
      el("gk", { f: "script", s: 124, lh: 1.05, c: "accent", lines: 1, text: { en: "Oh baby!", hi: "नन्हा मेहमान", mr: "बाळाचे स्वागत" } }),
      el("occ", { f: "body", s: 25, wt: 600, caps: true, ls: 0.3, c: "ink", o: 0.7 }),
    ], { v: "bottom", gap: 6 }),
    block(235, 470, 430, 320, [
      el("names", { f: "display", s: 76, it: true, wt: 500, lh: 1.08, c: "ink", lines: 2, names: { layout: "stack", amp: { text: "&", s: 42, c: "accent" } } }),
    ], { gap: 10 }),
    block(140, 990, 620, 380, [
      el("when", { f: "body", s: 27, wt: 600, caps: true, ls: 0.12, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 27, c: "ink" }),
      gap(2),
      el("msg", { f: "display", s: 30, it: true, lh: 1.42, c: "ink", o: 0.85 }),
    ], { v: "top", gap: 10 }),
  ],
  0.1,
);

const nayaAangan = doc(
  { bg: "#f8efe0", ink: "#6a2c1c", accent: "#c4572e", soft: "#e7a33c", display: "yatra", body: "eczar", script: "yatra" },
  { rad: [0.5, 0.3, 0.9], stops: [["#fdf7ec", 0], ["#f3e4cb", 1]] },
  [
    orn("house", 170, 120, 560, 470, { c: "ink", c2: "#4f7a3a", c3: "soft" }),
    orn("dots", 270, 625, 360, 28, { c: "accent", c2: "soft", c3: "#4f7a3a", p: { n: 13 } }),
    orn("mandala", 230, 1380, 440, 440, { c: "accent", c2: "soft", o: 0.5 }),
    block(110, 680, 680, 110, [
      el("gk", { f: "display", s: 66, lh: 1.15, c: "accent", lines: 1, text: { en: "Welcome home", hi: "नए घर में स्वागत", mr: "नव्या घरी स्वागत" } }),
    ]),
    block(110, 800, 680, 250, [
      el("occ", { f: "body", s: 25, wt: 600, caps: true, ls: 0.26, c: "ink", o: 0.8 }),
      el("names", { f: "display", s: 72, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline" } }),
    ], { gap: 10 }),
    block(130, 1060, 640, 320, [
      io("divider", 200, 28, { c: "accent", p: { style: 1 } }),
      el("when", { f: "body", s: 29, wt: 600, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 28, c: "ink" }),
      el("msg", { f: "body", s: 27, lh: 1.45, c: "ink", o: 0.82 }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

// ---------------------------------------------------------------- festivals

const deepavali = doc(
  { bg: "#1b1446", ink: "#fbeed2", accent: "#f5b942", soft: "#e8772f", foil: GOLD, display: "greatvibes", body: "cormorant", script: "greatvibes" },
  { rad: [0.5, 0.4, 0.85], stops: [["#30226d", 0], ["#1d1550", 0.55], ["#0e0a2b", 1]] },
  [
    orn("stars", 0, 0, 900, 1340, { c: "accent", o: 0.6, p: { n: 12, band: 0.16, min: 5, max: 11, seed: 23 } }),
    shape("ellipse", -60, 1260, 1020, 560, { fill: { rad: [0.5, 0.5, 0.5], stops: [["#f5b942", 0, 0.3], ["#f5b942", 1, 0]] } }),
    orn("kandil", 80, 0, 130, 440, { c: "soft", c2: "accent", c3: "#ffd27a" }),
    orn("kandil", 700, 0, 116, 330, { c: "#d94f6b", c2: "accent", c3: "#ffd27a" }),
    orn("diyas", 110, 1390, 680, 170, { c: "#b5542a", c2: "soft", c3: "accent", p: { n: 5 } }),
    block(140, 430, 620, 250, [
      el("gk", { f: "script", s: 140, lh: 1.1, c: "foil", lines: 1, dvs: 0.9, text: { en: "Happy Diwali", hi: "शुभ दीपावली", mr: "शुभ दीपावली" } }),
    ]),
    block(120, 690, 660, 300, [
      el("names", { f: "body", s: 60, wt: 600, caps: true, ls: 0.08, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline" } }),
      el("occ", { f: "body", s: 28, ls: 0.34, caps: true, wt: 600, c: "accent" }),
    ], { gap: 10 }),
    block(140, 1000, 620, 360, [
      io("divider", 300, 44, { c: "foil", c2: "accent", p: { style: 0 } }),
      el("when", { f: "body", s: 33, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, c: "ink" }),
      el("msg", { f: "body", s: 30, it: true, lh: 1.4, c: "ink", o: 0.85 }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

const HOLI_CS = ["#ff4081", "#00bcd4", "#ffc107", "#8bc34a", "#7c4dff", "#ff7043"];

const rangBarse = doc(
  { bg: "#fffaf3", ink: "#2b1d3a", accent: "#e91e63", soft: "#7b1fa2", display: "baloo", body: "baloo", script: "baloo" },
  "#fffaf3",
  [
    orn("gulal", -120, -140, 1140, 720, { cs: HOLI_CS, p: { n: 7, seed: 17, drops: 30 } }),
    orn("gulal", -120, 1290, 1140, 520, { cs: HOLI_CS, p: { n: 6, seed: 23, drops: 22 } }),
    block(90, 470, 720, 330, [
      el("gk", { f: "display", s: 140, wt: 800, lh: 1.0, c: "accent", lines: 1, text: { en: "Happy Holi!", hi: "होली है!", mr: "होळी आहे!" } }),
      text({ en: "Bura na mano, Holi hai", hi: "बुरा न मानो, होली है", mr: "बुरा न मानो, होली है" }, { f: "body", s: 34, wt: 600, c: "soft" }),
    ], { gap: 4 }),
    block(90, 810, 720, 220, [
      el("names", { f: "display", s: 66, wt: 700, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline", amp: { text: "&", c: "accent" } } }),
      el("occ", { f: "body", s: 26, wt: 700, caps: true, ls: 0.24, c: "accent" }),
    ], { gap: 8 }),
    block(130, 1040, 640, 260, [
      el("when", { f: "body", s: 30, wt: 700, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 28, wt: 500, c: "ink", o: 0.82 }),
      el("msg", { f: "body", s: 27, wt: 500, lh: 1.38, c: "ink", o: 0.75 }),
    ], { v: "top", gap: 10 }),
  ],
);

const bappaMorya = doc(
  { bg: "#f6a21c", ink: "#5a1a05", accent: "#b8270f", soft: "#fff3d6", display: "yatra", body: "eczar", script: "yatra" },
  { rad: [0.5, 0.42, 0.85], stops: [["#fcc544", 0], ["#f6a21c", 0.55], ["#e8860c", 1]] },
  [
    orn("mandala", 120, 400, 660, 660, { c: "accent", c2: "soft", o: 0.22 }),
    orn("bells", 46, 110, 90, 420, { c: "#7a4a0c", p: { n: 1 } }),
    orn("bells", 764, 110, 90, 340, { c: "#7a4a0c", p: { n: 1 } }),
    orn("lotus", 300, 1380, 300, 200, { c: "accent", c2: "#d9481f" }),
    orn("toran", 0, 0, 900, 190, { c: "#c0301a", c2: "#2f6b2a", c3: "#fff1c1", front: true, p: { n: 15, y: 12, sag: 16 } }),
    block(120, 230, 660, 110, [
      text({ en: "॥ गणपती बाप्पा मोरया ॥", hi: "॥ गणपति बप्पा मोरया ॥" }, { f: "yatra", s: 44, c: "accent" }),
    ]),
    block(130, 440, 640, 480, [
      el("gk", { f: "body", s: 26, wt: 600, caps: true, ls: 0.3, c: "ink", o: 0.8 }),
      el("occ", { f: "display", s: 92, lh: 1.05, c: "accent", lines: 2 }),
      el("names", { f: "body", s: 54, wt: 600, lh: 1.2, c: "ink", lines: 2, names: { layout: "inline" } }),
    ], { gap: 10 }),
    block(140, 960, 620, 400, [
      io("divider", 200, 30, { c: "accent", p: { style: 1 } }),
      el("when", { f: "body", s: 30, wt: 600, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 28, c: "ink" }),
      el("msg", { f: "body", s: 27, lh: 1.45, c: "ink", o: 0.85 }),
    ], { v: "top", gap: 10 }),
  ],
  0.18,
);

const garbaRaas = doc(
  { bg: "#b3121f", ink: "#fff3dc", accent: "#ffcf4a", soft: "#ff9a4d", display: "rozha", body: "hind", script: "rozha" },
  { rad: [0.5, 0.45, 0.85], stops: [["#d42536", 0], ["#b3121f", 0.55], ["#7d0a14", 1]] },
  [
    orn("bandhani", 0, 0, 900, 1600, { c: "#ffffff", c2: "accent", o: 0.14, p: { s: 56 } }),
    orn("mirrors", 0, 0, 900, 260, { c: "#e9eef2", c2: "accent", p: { n: 8, min: 10, max: 17, seed: 13 } }),
    orn("mirrors", 0, 1360, 900, 240, { c: "#e9eef2", c2: "accent", p: { n: 8, min: 10, max: 17, seed: 29 } }),
    orn("dandiya", 320, 190, 260, 260, { c: "accent", c2: "soft", c3: "#2bb673" }),
    block(90, 480, 720, 330, [
      el("gk", { f: "body", s: 28, wt: 600, caps: true, ls: 0.2, c: "accent", text: { en: "Garba & Dandiya night", hi: "गरबा और डांडिया की रात", mr: "गरबा आणि दांडियाची रात्र" } }),
      el("occ", { f: "display", s: 124, lh: 1.05, c: "ink", lines: 2 }),
    ], { gap: 6 }),
    block(90, 820, 720, 200, [
      el("names", { f: "display", s: 58, lh: 1.2, c: "accent", lines: 2, names: { layout: "inline" } }),
    ]),
    block(130, 1030, 640, 320, [
      io("divider", 220, 32, { c: "accent", p: { style: 2 } }),
      el("when", { f: "body", s: 30, wt: 600, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 28, c: "ink" }),
      el("msg", { f: "body", s: 26, lh: 1.45, c: "ink", o: 0.85 }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

const chandRaat = doc(
  { bg: "#0c3a3f", ink: "#f3ead3", accent: "#d8b25c", soft: "#8fc1bb", foil: GOLD, display: "playfair", body: "cormorant", script: "playfair" },
  { rad: [0.5, 0.35, 0.85], stops: [["#16575d", 0], ["#0c3a3f", 0.55], ["#062226", 1]] },
  [
    orn("stars", 0, 0, 900, 1400, { c: "accent", o: 0.7, p: { n: 13, band: 0.16, min: 5, max: 12, seed: 7 } }),
    orn("fanoos", 76, 0, 120, 540, { c: "foil", c2: "#f6d27a" }),
    orn("fanoos", 704, 0, 110, 410, { c: "foil", c2: "#f6d27a" }),
    orn("crescent", 345, 200, 210, 210, { c: "foil" }),
    orn("starband", 60, 1430, 780, 64, { c: "accent", o: 0.85 }),
    block(110, 450, 680, 230, [
      el("gk", { f: "display", s: 112, it: true, wt: 500, lh: 1.1, c: "foil", lines: 1, text: { en: "Eid Mubarak", hi: "ईद मुबारक", mr: "ईद मुबारक" } }),
    ]),
    block(120, 690, 660, 290, [
      el("names", { f: "body", s: 62, wt: 600, caps: true, ls: 0.06, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline" } }),
      el("occ", { f: "body", s: 28, ls: 0.34, caps: true, wt: 600, c: "accent" }),
    ], { gap: 10 }),
    block(140, 1000, 620, 400, [
      io("divider", 240, 32, { c: "accent", p: { style: 1 } }),
      el("when", { f: "body", s: 33, wt: 600, caps: true, ls: 0.1, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 32, it: true, c: "ink" }),
      el("msg", { f: "body", s: 30, lh: 1.4, c: "soft" }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

const winterWreath = doc(
  { bg: "#f7f2e8", ink: "#1f3d2b", accent: "#b3262e", soft: "#6b8f71", display: "playfair", body: "dmsans", script: "greatvibes" },
  { lin: 180, stops: [["#faf6ee", 0], ["#eee4d0", 1]] },
  [
    orn("snow", 0, 0, 900, 1600, { c: "#b9cbd3", o: 0.75, p: { n: 22, hole: 0.55, min: 8, max: 20, seed: 21 } }),
    orn("wreath", 160, 140, 580, 580, { c: "#1f4d2e", c2: "#3c7a4a", c3: "accent", p: { style: 1, seed: 8 } }),
    orn("leaves", 0, 1320, 260, 280, { c: "#1f4d2e", c2: "#3c7a4a", flip: "y" }),
    orn("leaves", 640, 1320, 260, 280, { c: "#1f4d2e", c2: "#3c7a4a", flip: "xy" }),
    block(250, 300, 400, 260, [
      el("gk", { f: "script", s: 98, lh: 1.0, c: "accent", lines: 2, text: { en: "Merry Christmas", hi: "मेरी क्रिसमस", mr: "मेरी ख्रिसमस" } }),
    ]),
    block(110, 790, 680, 260, [
      el("names", { f: "display", s: 62, wt: 500, lh: 1.15, c: "ink", lines: 2, names: { layout: "inline" } }),
      el("occ", { f: "body", s: 24, wt: 600, caps: true, ls: 0.3, c: "accent" }),
    ], { gap: 10 }),
    block(140, 1060, 620, 300, [
      io("divider", 140, 20, { c: "accent", p: { style: 3 } }),
      el("when", { f: "body", s: 27, wt: 600, caps: true, ls: 0.14, when: "stack", c: "ink" }),
      el("venue", { f: "body", s: 27, c: "ink" }),
      el("msg", { f: "display", s: 29, it: true, lh: 1.42, c: "ink", o: 0.8 }),
    ], { v: "top", gap: 10 }),
  ],
  0.12,
);

const shubhPooja = doc(
  { bg: "#fbf1dc", ink: "#6b1d0f", accent: "#c8501a", soft: "#d9a43a", display: "tiro", body: "hind", script: "tiro" },
  { rad: [0.5, 0.35, 0.9], stops: [["#fffaee", 0], ["#f6e6c4", 1]] },
  [
    orn("mandala", 100, 430, 700, 700, { c: "accent", c2: "accent", o: 0.07 }),
    orn("frame", 38, 38, 824, 1524, { c: "soft", o: 0.85, p: { sw: 3, gap: 14, inner: 0.5 } }),
    orn("bells", 70, 46, 96, 330, { c: "soft", p: { n: 1 } }),
    orn("bells", 734, 46, 96, 270, { c: "soft", p: { n: 1 } }),
    orn("kalash", 330, 110, 240, 360, { c: "soft", c2: "#4e7d32", c3: "#b3261e" }),
    orn("lotus", 110, 1405, 200, 140, { c: "accent", c2: "#e8925a" }),
    orn("lotus", 340, 1385, 220, 160, { c: "accent", c2: "#e8925a" }),
    orn("lotus", 590, 1405, 200, 140, { c: "accent", c2: "#e8925a" }),
    block(120, 500, 660, 380, [
      text("॥ श्री ॥", { f: "tiro", s: 40, c: "accent" }),
      el("gk", { f: "body", s: 26, wt: 600, caps: true, ls: 0.3, c: "ink", o: 0.8 }),
      el("occ", { f: "display", s: 116, lh: 1.1, c: "accent", lines: 1 }),
    ], { gap: 8 }),
    block(120, 880, 660, 190, [
      el("names", { f: "display", s: 60, lh: 1.2, c: "ink", lines: 2, names: { layout: "inline" } }),
    ]),
    block(140, 1080, 620, 300, [
      io("divider", 300, 44, { c: "soft", c2: "accent", p: { style: 0 } }),
      el("when", { f: "body", s: 29, wt: 600, c: "ink", when: "stack" }),
      el("venue", { f: "body", s: 28, c: "ink" }),
      el("msg", { f: "body", s: 27, lh: 1.45, c: "ink", o: 0.85 }),
    ], { v: "top", gap: 10 }),
  ],
  0.16,
);

// ---------------------------------------------------------------- the palace hall

/**
 * Rang Mahal: a red palace hall seen from the foot of its staircase, framed by velvet drapes, with a
 * crystal chandelier, a marble arcade, candles on every step and banks of roses. The card opens behind a
 * stage curtain (intro), and once open its candles flicker, the chandelier glints and petals fall (fx).
 */
const PALACE_GOLD = ["#b8862f", "#fbe3a0", "#d6a94f", "#fff0c4", "#c2913a", "#f0d084"];
const CORD = { c: "#f8de8e", c2: "#cf9c3c", c3: "#7f5614" };
const ROSE = { c: "#a50f25", c2: "#3a020a", c3: "#e8475b" };
type Box = [x: number, y: number, w: number, h: number];
const CHANDELIER: Box = [250, 160, 400, 320];
const CANDELABRA_L: Box = [92, 770, 150, 230];
const CANDELABRA_R: Box = [658, 770, 150, 230];
const STAIRS: Box = [110, 1010, 680, 470];
/** The lights of a plan (lib/palace.ts), worked out in an ornament's box, moved onto the artboard with it. */
const on = ([x, y]: Box, list: Flame[]): Spark[] => list.map(([fx, fy, s]): Spark => [x + fx, y + fy, s]);

const rangMahal: Doc = {
  ...doc(
    { bg: "#3d050c", ink: "#f8e7bd", accent: "#e6bd63", soft: "#f1d48f", foil: PALACE_GOLD, display: "cinzel", body: "cormorant", script: "pinyon" },
    { rad: [0.5, 0.45, 0.85], stops: [["#5a0a14", 0], ["#33040a", 0.6], ["#1c0205", 1]] },
    [
      // the hall, back to front: velvet on the far wall, the arcade, the floor, candelabra, the staircase
      orn("velvet", 0, 0, 900, 900, { p: { n: 16, deep: 1, seed: 2, hem: 0, gather: 0.2 } }),
      orn("arcade", 0, 640, 900, 430),
      // the marble takes the hall's red light
      shape("rect", 0, 640, 900, 430, { fill: { lin: 180, stops: [["#5e0716", 0, 0.5], ["#7a0a1c", 0.55, 0.26], ["#3a0309", 1, 0.55]] } }),
      shape("rect", 0, 1050, 900, 560, { fill: { lin: 180, stops: [["#2c050b", 0], ["#170103", 1]] } }),
      orn("candelabra", ...CANDELABRA_L, CORD),
      orn("candelabra", ...CANDELABRA_R, CORD),
      orn("stairs", ...STAIRS),
      orn("roses", -40, 1250, 230, 370, { ...ROSE, p: { lean: 1, seed: 5, min: 26, max: 42 } }),
      orn("roses", 710, 1250, 230, 370, { ...ROSE, flip: "x", p: { lean: 1, seed: 8, min: 26, max: 42 } }),
      orn("chandelier", ...CHANDELIER, CORD),
      // the drapes held back on either side, swags across the top, roses along the foot
      orn("drape", -10, 0, 470, 1090, { ...CORD, p: { tx: 0.18, ty: 0.68, flare: 0.5, hang: 0.08, n: 9, seed: 5 } }),
      orn("drape", 440, 0, 470, 1090, { ...CORD, flip: "x", p: { tx: 0.18, ty: 0.68, flare: 0.5, hang: 0.08, n: 9, seed: 6 } }),
      orn("festoon", -40, 0, 980, 300, { ...CORD, p: { n: 3, depth: 0.78, rolls: 4, fringe: 30, tassel: 120, rosette: 26, seed: 9 } }),
      orn("roses", -40, 1462, 980, 170, { ...ROSE, p: { seed: 3, min: 30, max: 48 } }),
      block(140, 440, 620, 140, [
        el("gk", { f: "display", s: 21, ls: 0.32, c: "soft", text: { en: "You are invited to", hi: "सादर आमंत्रण", mr: "सस्नेह निमंत्रण" } }),
        el("occ", { f: "body", s: 46, wt: 500, c: "foil", lines: 1, text: { en: "The {occ} of", hi: "शुभ {occ}", mr: "शुभ {occ}" } }),
      ], { v: "bottom", gap: 6 }),
      block(100, 590, 700, 470, [
        el("names", { f: "script", s: 150, lh: 1.02, c: "foil", lines: 2, names: { layout: "stack", amp: { text: "&", f: "cormorant", it: true, wt: 500, s: 60, c: "foil", ring: "foil" } } }),
      ]),
      block(150, 1075, 600, 330, [
        el("when", { f: "body", s: 36, wt: 600, c: "foil", when: "stack" }),
        el("venue", { f: "body", s: 34, wt: 500, c: "foil" }),
        gap(6),
        el("msg", { f: "body", s: 27, it: true, lh: 1.4, c: "soft" }),
      ], { v: "top", gap: 4 }),
    ],
  ),
  intro: "curtain",
  fx: {
    dim: { c: "#22020a", o: 0.55 },
    halo: "rgba(34,2,8,.8)",
    flames: [
      ...on(STAIRS, stairPlan(STAIRS[2], STAIRS[3]).flames),
      ...on(CHANDELIER, chandelierPlan(CHANDELIER[2], CHANDELIER[3]).flames),
      ...on(CANDELABRA_L, candelabraPlan(CANDELABRA_L[2], CANDELABRA_L[3]).flames),
      ...on(CANDELABRA_R, candelabraPlan(CANDELABRA_R[2], CANDELABRA_R[3]).flames),
    ],
    glints: on(CHANDELIER, chandelierPlan(CHANDELIER[2], CHANDELIER[3]).drops),
    petals: { n: 14, cs: ["#b3122a", "#d0283f", "#8f0c20", "#e04a5c"] },
  },
};

// ---------------------------------------------------------------- the velvet envelope

/**
 * Velvet Noel: a Christmas party told as a short story. The card arrives in a burgundy envelope embossed
 * with pine and holly and sealed in gold wax (intro). Its cover is a painted room with a lit tree; then a
 * mantel scene carries the date, the place, the dress code and what to bring on rose-gold cards, the
 * reply with a QR code, and a goodbye under the tree (story, components/StoryCard.tsx). The pictures are
 * rendered in code at full phone size (public/scenes/noel); the tree's lights twinkle and gold dust drifts.
 */
const CHAMPAGNE_GOLD = ["#b58a4c", "#f7e3bf", "#d4a96a", "#fff3dc", "#c0915a", "#ecd0a0"];
const NOEL = "/scenes/noel/";
const velvetNoel: Doc = {
  ...doc(
    { bg: "#2a0509", ink: "#fbefdc", accent: "#e7c08a", soft: "#f2dcc0", foil: CHAMPAGNE_GOLD, display: "cormorant", body: "montserrat", script: "pinyon" },
    "#2a0509",
    [
      block(80, 66, 740, 440, [
        el("gk", { f: "body", s: 22, wt: 500, caps: true, ls: 0.34, c: "soft", text: { en: "You're invited to", hi: "आप आमंत्रित हैं", mr: "आपणास आमंत्रण" } }),
        el("occ", { f: "script", s: 128, lh: 0.98, c: "foil", lines: 2, text: { en: "{occ} Party", hi: "{occ} पार्टी", mr: "{occ} पार्टी" } }),
        text({ en: "Hosted by", hi: "निमंत्रक", mr: "निमंत्रक" }, { f: "body", s: 19, wt: 500, caps: true, ls: 0.3, c: "soft" }),
        el("names", { f: "script", s: 72, lh: 1.05, c: "ink", lines: 1, names: { layout: "inline", amp: { text: "&", f: "script", s: 60, c: "foil" } } }),
      ], { v: "top", gap: 12 }),
    ],
  ),
  art: { back: `${NOEL}cover.webp` },
  intro: "envelope",
  // "We Wish You a Merry Christmas" (traditional) as a music box with strings and sleigh bells, synthesised for the template
  music: "/audio/christmas-carol.mp3",
  fx: {
    halo: "rgba(24,2,6,.75)",
    // the star, then the lights at the front of the tree
    glints: [[450, 607, 30],
    [264, 1226, 15], [214, 1407, 12], [575, 1040, 12], [466, 1468, 15], [255, 1504, 12], [383, 958, 12],
    [165, 1637, 15], [376, 1515, 12], [307, 1658, 12], [168, 1590, 15], [150, 1641, 12], [699, 1591, 12],
    [434, 893, 15], [774, 1606, 12], [244, 1354, 12], [598, 1391, 15], [639, 1475, 12], [405, 858, 12],
    [132, 1651, 15], [523, 1515, 12], [791, 1642, 12], [409, 1590, 15], [458, 791, 12], [242, 1411, 12],
    [696, 1631, 15], [523, 1005, 12], [499, 1319, 12], [632, 1242, 15], [659, 1300, 12], [644, 1689, 12],
    [412, 1291, 15], [459, 962, 12], [648, 1294, 12], [222, 1611, 15], [264, 1688, 12], [365, 927, 12],
    [348, 1439, 15], [665, 1579, 12], [464, 1306, 12], [269, 1332, 15], [450, 946, 12], [344, 994, 12],
    [552, 1288, 15], [239, 1688, 12]],
    dust: { n: 18, cs: ["#ffe7a8", "#f3c66b", "#fff4d6"] },
  },
  story: {
    envelope: { back: `${NOEL}env-back.webp`, flap: `${NOEL}env-flap.webp`, flapIn: `${NOEL}env-flap-in.webp` },
    scenes: { room: `${NOEL}mantel.webp`, farewell: `${NOEL}cover.webp` },
    thumbs: { date: `${NOEL}th-tree.webp`, place: `${NOEL}th-hearth.webp`, dress: `${NOEL}th-bow.webp`, bring: `${NOEL}th-gifts.webp` },
  },
};

/**
 * The templates as designs, in the order the gallery features them. a and b (background and ink) give
 * the template's colours to places that show a swatch; m is the nearest motif of the original designs.
 */
export const TEMPLATE_DESIGNS: Design[] = [
  { n: "Shubh Vivah", c: "wedding", p: 499, a: "#5c0f1e", b: "#e8c992", m: "arch", doc: shubhVivah },
  { n: "Rang Mahal", c: "wedding", p: 499, a: "#3d050c", b: "#e6bd63", m: "arch", doc: rangMahal },
  { n: "Velvet Noel", c: "christmas", p: 299, a: "#2a0509", b: "#e7c08a", m: "tree", doc: velvetNoel },
  { n: "Ivory Edition", c: "wedding", p: 399, a: "#f6f0e5", b: "#1f1b16", m: "arch", doc: ivoryEdition },
  { n: "Party Pop", c: "birthday", p: 199, a: "#fff4e0", b: "#23205a", m: "balloons", doc: partyPop },
  { n: "Sheesh Mahal", c: "wedding", p: 499, a: "#0e3b2e", b: "#d4af61", m: "arch", doc: sheeshMahal },
  { n: "Deepavali", c: "diwali", p: 199, a: "#1b1446", b: "#f5b942", m: "diya", doc: deepavali },
  { n: "Haldi Sunshine", c: "haldi", p: 299, a: "#f4b414", b: "#4a2a05", m: "sun", doc: haldiSunshine },
  { n: "Silver Laurels", c: "anniversary", p: 299, a: "#eef1f4", b: "#2d3748", m: "rings", doc: silverLaurels },
  { n: "Gilded Noir", c: "reception", p: 499, a: "#0d0b09", b: "#c9a35b", m: "arch", doc: gildedNoir },
  { n: "Genda Phool", c: "wedding", p: 399, a: "#fbf3e2", b: "#6e2412", m: "sun", doc: gendaPhool },
  { n: "Golden Hour", c: "birthday", p: 299, a: "#f3e7d3", b: "#3b2a1a", m: "moon", doc: goldenHour },
  { n: "Bappa Morya", c: "ganesh", p: 199, a: "#f6a21c", b: "#5a1a05", m: "toran", doc: bappaMorya },
  { n: "Rose Quartz", c: "engagement", p: 299, a: "#f7e4e0", b: "#6b2f3a", m: "rings", doc: roseQuartz },
  { n: "Sangeet Night", c: "sangeet", p: 399, a: "#14153a", b: "#f2b84b", m: "moon", doc: sangeetNight },
  { n: "Midnight Toast", c: "party", p: 199, a: "#0f3b40", b: "#e7c46a", m: "confetti", doc: midnightToast },
  { n: "Mehendi Raat", c: "mehendi", p: 299, a: "#3d4a1c", b: "#d1ad5f", m: "lotus", doc: mehendiRaat },
  { n: "Twinkle Twinkle", c: "birthday", p: 199, a: "#d9eaf6", b: "#2a3f66", m: "moon", doc: twinkle },
  { n: "Rang Barse", c: "holi", p: 199, a: "#fffaf3", b: "#e91e63", m: "splash", doc: rangBarse },
  { n: "Eucalyptus", c: "anniversary", p: 299, a: "#edf1e9", b: "#2f3d33", m: "heart", doc: eucalyptus },
  { n: "Garba Raas", c: "navratri", p: 199, a: "#b3121f", b: "#ffcf4a", m: "dandiya", doc: garbaRaas },
  { n: "Oh Baby", c: "baby", p: 199, a: "#fbe8de", b: "#6b3e2e", m: "moon", doc: ohBaby },
  { n: "Chand Raat", c: "eid", p: 199, a: "#0c3a3f", b: "#d8b25c", m: "moon", doc: chandRaat },
  { n: "Naya Aangan", c: "home", p: 199, a: "#f8efe0", b: "#6a2c1c", m: "arch", doc: nayaAangan },
  { n: "Winter Wreath", c: "christmas", p: 199, a: "#f7f2e8", b: "#1f3d2b", m: "tree", doc: winterWreath },
  { n: "Shubh Pooja", c: "puja", p: 199, a: "#fbf1dc", b: "#6b1d0f", m: "lotus", doc: shubhPooja },
];
