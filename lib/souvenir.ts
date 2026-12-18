import { FORTUNE_LABEL, NO_NAME, STALL_IDS, fillName, type Exp, type Guest, type Palette, type Results } from "./club";
import { DIALS, resultLine } from "./clubgames";
import { formatDate } from "./details";

/**
 * The Midnight Club's souvenir: what a guest took home from the night, as a photo-booth strip. This
 * file decides what goes on it (souvenirFrom), the words that go with it when shared (haulText,
 * whatsappUrl), and draws it as a 1080 by 1920 picture, a phone story's size (drawSouvenir,
 * souvenirBlob). The finale (components/club/Midnight.tsx) shows the same strip on the page.
 */

/** One frame of the strip: a stall's result, or the guest's wish. */
export type Frame =
  | { kind: "oracle"; title: string; color: string; cat: string; text: string }
  | { kind: "balloons" | "rings"; title: string; color: string; items: string[]; none: string }
  | { kind: "mood"; title: string; color: string; no: string; rows: { label: string; value: string }[] }
  | { kind: "wish"; title: string; color: string; text: string };

export type SouvenirData = {
  brand: string;
  sub: string;
  year: string;
  /** "2027 IS YOUR YEAR, SUSHIL!" */
  headline: string;
  line: string;
  /** "YOUR MIDNIGHT CLUB HAUL" */
  haul: string;
  /** The event's title and date, printed at the foot of the strip. */
  title: string;
  date: string;
  /** Only what the guest has: stalls that are on and played, in the midway's order, then the wish. */
  frames: Frame[];
  /** Each stall's result in the stall's own share words, for haulText. */
  said: string[];
  palette: Palette;
};

/** The wish's colour on the strip (the wall's pink, a pin's colour). */
export const WISH_COLOR = "#e9719b";

/** What is wrong with a wish typed at the finale (the wall's checks, in the souvenir's words). */
export const WISH_ERROR = {
  empty: "Write a few words first.",
  long: "Keep it to 140 characters.",
  link: "Links cannot go on your souvenir. Take the address out and try again.",
  words: "That has a word the souvenir does not allow. Please change it.",
} as const;

/**
 * The finale's headline with the guest's name in it. The default is in capitals ("2027 IS YOUR YEAR,
 * {name}!"), so the name is too; a host's title in mixed case keeps the name as the guest typed it.
 */
export function headlineFor(exp: Exp, name: string): string {
  const t = exp.finale.title;
  const rest = t.replace(/\{name\}/g, "");
  const caps = /\p{L}/u.test(rest) && rest === rest.toUpperCase();
  const who = name || NO_NAME;
  return fillName(t, caps ? who.toLocaleUpperCase("en-IN") : who);
}

/** The event's date for the strip: the calendar date written out, else the host's own date words. */
function eventDate(g: Pick<Guest, "date" | "when">): string {
  return g.date ? formatDate(g.date, "en") : g.when;
}

/** What goes on a guest's strip, from the host's settings and the guest's results. */
export function souvenirFrom(exp: Exp, guest: Pick<Guest, "title" | "date" | "when">, r: Results, name: string): SouvenirData {
  const frames: Frame[] = [];
  const said: string[] = [];
  for (const id of STALL_IDS) {
    const s = exp.games[id];
    if (!s.on) continue;
    const line = resultLine(id, r, exp);
    if (id === "oracle" && r.oracle) frames.push({ kind: "oracle", title: s.title, color: s.color, cat: FORTUNE_LABEL[r.oracle.cat] ?? "", text: r.oracle.text });
    else if (id === "balloons" && r.balloons) frames.push({ kind: "balloons", title: s.title, color: s.color, items: r.balloons, none: "Your bad luck got away this time." });
    else if (id === "rings" && r.rings) frames.push({ kind: "rings", title: s.title, color: s.color, items: r.rings, none: "No ringers this time." });
    else if (id === "mood" && r.mood) {
      const t = r.mood;
      frames.push({ kind: "mood", title: s.title, color: s.color, no: `No. ${t.no}`, rows: DIALS.map((d) => ({ label: d.label, value: String(t[d.key]) })) });
    } else continue;
    if (line) said.push(line);
  }
  const year = exp.brand.year;
  if (r.wish) {
    frames.push({ kind: "wish", title: `My wish for ${year}`, color: WISH_COLOR, text: r.wish });
    said.push(`My wish for ${year}: “${r.wish}”`);
  }
  return {
    brand: exp.brand.name,
    sub: exp.brand.sub,
    year,
    headline: headlineFor(exp, name),
    line: exp.finale.line,
    haul: exp.finale.haul,
    title: guest.title,
    date: eventDate(guest),
    frames,
    said,
    palette: exp.look.colors,
  };
}

/**
 * The words that go with the souvenir: each result in the stalls' own share words, the finale's line,
 * then the invitation's link (left off when the caller adds the link itself).
 */
export function haulText(d: SouvenirData, url = ""): string {
  return [`My haul from ${d.brand}`, ...d.said, d.line, url].filter(Boolean).join("\n");
}

/** A WhatsApp link that opens a chat with these words ready to send. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** The picture's file name: "midnight-club-2027-sushil-kumar.png" (Latin letters of the name only). */
export function souvenirFile(name: string, year: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const y = year.replace(/[^0-9]/g, "");
  return ["midnight-club", y, slug].filter(Boolean).join("-") + ".png";
}

// ---------------------------------------------------------------- the picture

/**
 * The picture's size, its side margins, and the rows the headline is always drawn within (the
 * finale's test checks that no ink reaches past the margins there, whatever the name).
 */
export const SOUVENIR = { w: 1080, h: 1920, margin: 72, title: { top: 250, bottom: 480 } } as const;

/** Font families as the page has them (next/font's generated names, then fallbacks for Devanagari). */
export type SouvenirFonts = { marquee: string; fell: string; sans: string };

const INK = "#2b1d14";

/** Two colours mixed: t of b into a (hex in, hex out). */
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => {
    const x = h.replace("#", "");
    const v = x.length === 3 ? x.split("").map((c) => c + c).join("") : x.padEnd(6, "0").slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
  };
  const [ra, ga, ba] = p(a);
  const [rb, gb, bb] = p(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${m(ra, rb)}${m(ga, gb)}${m(ba, bb)}`;
}

/** The same stars for the same guest every time (a small seeded generator). */
function stars(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** A rounded rectangle path (older phones' canvases cannot draw one themselves). */
function rounded(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/**
 * Lines of text that fit `max` pixels at the canvas's current font, at most `rows` of them (the last
 * one ends in an ellipsis when the text runs on). A word too long for a line on its own is broken
 * between its letters.
 */
export function wrapLines(g: Pick<CanvasRenderingContext2D, "measureText">, text: string, max: number, rows: number): string[] {
  const fits = (s: string) => g.measureText(s).width <= max;
  const out: string[] = [];
  let cur = "";
  const push = (s: string) => out.push(s);
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (fits(next)) {
      cur = next;
      continue;
    }
    if (cur) push(cur);
    cur = "";
    if (fits(word)) {
      cur = word;
      continue;
    }
    // Break the word between its letters (code points, so emoji and Devanagari stay whole).
    let part = "";
    for (const ch of Array.from(word)) {
      if (part && !fits(part + ch)) {
        push(part);
        part = ch;
      } else part += ch;
    }
    cur = part;
  }
  if (cur) push(cur);
  if (out.length > rows) {
    out.length = rows;
    let last = out[rows - 1];
    while (last && !fits(`${last}…`)) last = Array.from(last).slice(0, -1).join("");
    out[rows - 1] = `${last.trimEnd()}…`;
  }
  return out;
}

type Ctx = CanvasRenderingContext2D;

/** Sets the letter spacing where the canvas supports it (Chrome, Edge, Safari 18). */
function spacing(g: Ctx, px: number) {
  if ("letterSpacing" in g) (g as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`;
}

/**
 * The strip's frames, drawn from (x, y) across w pixels at scale s, or only measured when dry. Returns
 * the height they take. Lists longer than their room end with "and N more".
 */
function frames(g: Ctx, d: SouvenirData, f: SouvenirFonts, x: number, y: number, w: number, s: number, dry: boolean): number {
  const pad = Math.round(30 * s);
  const band = 12;
  const tx = x + band + Math.round(30 * s);
  const tw = w - (tx - x) - Math.round(26 * s);
  let at = y;
  d.frames.forEach((fr, i) => {
    const top = at;
    let yy = top + pad;
    // The frame's title, small and spaced; the mood ticket's number on the same line.
    const tSize = Math.round(22 * s);
    g.font = `700 ${tSize}px ${f.sans}`;
    spacing(g, 3 * s);
    // Frame titles in capitals, like the stalls' own signs (the wish's title included).
    const title = wrapLines(g, fr.title.toLocaleUpperCase("en-IN"), tw - (fr.kind === "mood" ? Math.round(150 * s) : 0), 2);
    if (!dry) {
      g.fillStyle = mix(INK, "#ffffff", 0.25);
      g.textAlign = "left";
      title.forEach((t, k) => g.fillText(t, tx, yy + tSize + k * tSize * 1.25));
      if (fr.kind === "mood") {
        g.textAlign = "right";
        g.fillText(fr.no, x + w - Math.round(26 * s), yy + tSize);
        g.textAlign = "left";
      }
    }
    spacing(g, 0);
    yy += tSize * 1.25 * title.length + Math.round(12 * s);

    const text = (font: string, str: string, size: number, rows: number, lh: number, color = INK) => {
      g.font = font;
      const ls = wrapLines(g, str, tw, rows);
      if (!dry) {
        g.fillStyle = color;
        ls.forEach((t, k) => g.fillText(t, tx, yy + size + k * size * lh));
      }
      yy += size * lh * ls.length;
    };

    if (fr.kind === "oracle") {
      const cs = Math.round(38 * s);
      text(`${cs}px ${f.marquee}`, fr.cat, cs, 1, 1.15, mix(INK, d.palette.velvet, 0.55));
      yy += Math.round(6 * s);
      const fs = Math.round(37 * s);
      text(`italic ${fs}px ${f.fell}`, fr.text, fs, 5, 1.28);
    } else if (fr.kind === "balloons" || fr.kind === "rings") {
      const is = Math.round(31 * s);
      if (!fr.items.length) text(`italic ${Math.round(32 * s)}px ${f.fell}`, fr.none, Math.round(32 * s), 2, 1.3);
      const max = s < 0.8 ? 5 : 7;
      const shown = fr.items.length > max ? fr.items.slice(0, max - 1) : fr.items;
      g.font = `600 ${is}px ${f.sans}`;
      for (const item of shown) {
        const ls = wrapLines(g, item, tw - Math.round(34 * s), 2);
        if (!dry) {
          g.fillStyle = fr.color;
          g.beginPath();
          g.arc(tx + Math.round(9 * s), yy + is * 0.62, Math.round(7 * s), 0, Math.PI * 2);
          g.fill();
          g.fillStyle = INK;
          ls.forEach((t, k) => g.fillText(t, tx + Math.round(34 * s), yy + is + k * is * 1.25));
        }
        yy += is * 1.25 * ls.length + Math.round(10 * s);
      }
      if (shown.length < fr.items.length) {
        text(`italic ${is}px ${f.fell}`, `and ${fr.items.length - shown.length} more`, is, 1, 1.25, mix(INK, "#ffffff", 0.3));
      }
    } else if (fr.kind === "mood") {
      const ls = Math.round(19 * s);
      const vs = Math.round(29 * s);
      const colW = (tw - Math.round(24 * s)) / 2;
      for (let k = 0; k < fr.rows.length; k += 2) {
        let rowH = 0;
        for (let c = 0; c < 2; c++) {
          const r = fr.rows[k + c];
          if (!r) continue;
          const cx = tx + c * (colW + Math.round(24 * s));
          g.font = `700 ${ls}px ${f.sans}`;
          spacing(g, 2 * s);
          const lab = r.label.toUpperCase();
          if (!dry) {
            g.fillStyle = mix(INK, "#ffffff", 0.38);
            g.fillText(wrapLines(g, lab, colW, 1)[0] ?? "", cx, yy + ls);
          }
          spacing(g, 0);
          g.font = `700 ${vs}px ${f.sans}`;
          const v = wrapLines(g, r.value, colW, 2);
          if (!dry) {
            g.fillStyle = INK;
            v.forEach((t, j) => g.fillText(t, cx, yy + ls + Math.round(8 * s) + vs + j * vs * 1.2));
          }
          rowH = Math.max(rowH, ls + Math.round(8 * s) + vs * 1.2 * v.length);
        }
        yy += rowH + Math.round(16 * s);
      }
    } else if (fr.kind === "wish") {
      const ws = Math.round(39 * s);
      text(`italic ${ws}px ${f.fell}`, `“${fr.text}”`, ws, 4, 1.28);
    }
    yy += pad - Math.round(6 * s);
    if (!dry) {
      // The stall's colour down the left, and a perforation between frames.
      g.fillStyle = fr.color;
      rounded(g, x + Math.round(24 * s), top + pad - 4, band, Math.max(20, yy - top - pad * 2 + 8), 5);
      g.fill();
      if (i > 0) {
        g.strokeStyle = mix(INK, d.palette.ivory, 0.7);
        g.lineWidth = 2;
        g.setLineDash([10, 9]);
        g.beginPath();
        g.moveTo(x + 18, top);
        g.lineTo(x + w - 18, top);
        g.stroke();
        g.setLineDash([]);
      }
    }
    at = yy;
  });
  return at - y;
}

/** Font size at which every line of `text` fits `max` wide in at most `rows` lines and `height` tall. */
function fitLines(g: Ctx, text: string, font: (px: number) => string, max: number, rows: number, height: number, from: number, to: number) {
  for (let px = from; px >= to; px -= 2) {
    g.font = font(px);
    const ls = wrapLines(g, text, max, 99);
    if (ls.length <= rows && ls.length * px * 1.08 <= height && ls.every((l) => g.measureText(l).width <= max)) return { px, lines: ls };
  }
  g.font = font(to);
  return { px: to, lines: wrapLines(g, text, max, rows) };
}

/** Draws the souvenir on a 1080 by 1920 canvas. */
export function drawSouvenir(g: Ctx, d: SouvenirData, f: SouvenirFonts): void {
  const { w: W, h: H, margin: M, title: T } = SOUVENIR;
  const c = d.palette;
  const deep = mix(c.night, "#000000", 0.35);
  const night2 = mix(c.night, "#4a63b8", 0.18);
  g.save();
  g.textBaseline = "alphabetic";

  // The night: lighter at the top, a velvet glow rising from the bottom (kept away from the headline).
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, night2);
  sky.addColorStop(0.45, c.night);
  sky.addColorStop(1, deep);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H + 120, 40, W / 2, H + 120, 820);
  glow.addColorStop(0, mix(c.velvet, c.night, 0.15));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = glow;
  g.fillRect(0, H - 760, W, 760);

  // Stars, the same for the same guest; none behind the headline.
  const rnd = stars(d.headline + d.title);
  g.fillStyle = c.gold;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 0.8 + rnd() * 2.4;
    if (y > T.top - 24 && y < T.bottom + 24) continue;
    g.globalAlpha = 0.35 + rnd() * 0.6;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // The marquee sign: velvet board, gold edge, bulbs all round.
  const sx = 110, sy = 56, sw = W - 220, sh = 150;
  g.fillStyle = c.velvet;
  rounded(g, sx, sy, sw, sh, 26);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = c.gold;
  g.stroke();
  g.lineWidth = 2;
  g.strokeStyle = mix(c.gold, c.velvet, 0.45);
  rounded(g, sx + 14, sy + 14, sw - 28, sh - 28, 18);
  g.stroke();
  const bulbs: [number, number][] = [];
  for (let x = sx + 34; x <= sx + sw - 34; x += 46) bulbs.push([x, sy], [x, sy + sh]);
  for (let y = sy + 37; y <= sy + sh - 37; y += 38) bulbs.push([sx, y], [sx + sw, y]);
  g.save();
  g.shadowColor = c.bulb;
  g.shadowBlur = 16;
  g.fillStyle = c.bulb;
  for (const [x, y] of bulbs) {
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.textAlign = "center";
  g.fillStyle = c.gold;
  const brand = fitLines(g, d.brand, (px) => `${px}px ${f.marquee}`, sw - 120, 1, 70, 62, 30);
  g.font = `${brand.px}px ${f.marquee}`;
  g.fillText(brand.lines[0] ?? "", W / 2, sy + 84);
  g.font = `700 22px ${f.sans}`;
  spacing(g, 5);
  g.fillStyle = mix(c.ivory, c.velvet, 0.15);
  g.fillText(wrapLines(g, d.sub.toUpperCase(), sw - 120, 1)[0] ?? "", W / 2, sy + 122);
  spacing(g, 0);

  // The headline, as big as it will go inside its band and the margins (room left for its glow).
  const room = W - 2 * (M + 30);
  const head = fitLines(g, d.headline, (px) => `${px}px ${f.marquee}`, room, 2, T.bottom - T.top - 16, 100, 40);
  g.font = `${head.px}px ${f.marquee}`;
  const lh = head.px * 1.08;
  const y0 = T.top + (T.bottom - T.top - lh * head.lines.length) / 2 + head.px * 0.86;
  g.save();
  g.shadowColor = mix(c.bulb, c.night, 0.2);
  g.shadowBlur = 18;
  g.fillStyle = c.ivory;
  head.lines.forEach((t, i) => g.fillText(t, W / 2, y0 + i * lh, room));
  g.restore();

  // The line under it.
  const ln = fitLines(g, d.line, (px) => `italic ${px}px ${f.fell}`, W - 2 * M, 2, 110, 44, 26);
  g.font = `italic ${ln.px}px ${f.fell}`;
  g.fillStyle = mix(c.ivory, c.night, 0.12);
  ln.lines.forEach((t, i) => g.fillText(t, W / 2, T.bottom + 62 + i * ln.px * 1.25));
  const lineEnd = T.bottom + 62 + (ln.lines.length - 1) * ln.px * 1.25;

  // The strip, printed out of a brass slot.
  const px0 = 150, pw = W - 300;
  const slotY = Math.round(lineEnd + 52);
  const top = slotY + 26;
  const bottomMax = H - 64;
  const headH = 118;
  const footH = (d.title ? 54 : 0) + (d.date ? 40 : 0) + (d.title || d.date ? 50 : 20);
  let s = 1;
  const avail = bottomMax - top - headH - footH;
  const empty = d.frames.length === 0;
  while (!empty && s > 0.62 && frames(g, d, f, px0, 0, pw, s, true) > avail) s -= 0.04;
  const body = empty ? 150 : Math.min(avail, frames(g, d, f, px0, 0, pw, s, true));
  const paperH = headH + body + footH;

  g.fillStyle = mix(c.gold, "#000000", 0.38);
  rounded(g, px0 - 40, slotY - 4, pw + 80, 34, 12);
  g.fill();
  g.fillStyle = c.gold;
  rounded(g, px0 - 40, slotY - 8, pw + 80, 22, 10);
  g.fill();
  g.fillStyle = deep;
  g.fillRect(px0 - 6, slotY + 18, pw + 12, 7);

  // Paper: ivory, a fine gold rule inside, a zigzag tear at the bottom.
  g.save();
  g.shadowColor = "rgba(0,0,0,0.45)";
  g.shadowBlur = 30;
  g.shadowOffsetY = 12;
  g.fillStyle = c.ivory;
  g.beginPath();
  g.moveTo(px0, top);
  g.lineTo(px0 + pw, top);
  g.lineTo(px0 + pw, top + paperH);
  const teeth = 26;
  for (let k = 1; k <= teeth; k++) g.lineTo(px0 + pw - (pw / teeth) * (k - 0.5), top + paperH + (k % 2 ? 14 : 0));
  g.lineTo(px0, top + paperH);
  g.closePath();
  g.fill();
  g.restore();
  g.strokeStyle = mix(c.gold, c.ivory, 0.25);
  g.lineWidth = 2;
  g.strokeRect(px0 + 12, top + 12, pw - 24, paperH - 24);

  g.textAlign = "center";
  g.fillStyle = mix(INK, c.velvet, 0.5);
  const hh = fitLines(g, d.haul, (px) => `${px}px ${f.marquee}`, pw - 80, 1, 60, 44, 26);
  g.font = `${hh.px}px ${f.marquee}`;
  g.fillText(hh.lines[0] ?? "", W / 2, top + 78);
  g.fillStyle = c.gold;
  g.fillRect(W / 2 - 60, top + 98, 120, 3);

  g.save();
  g.beginPath();
  g.rect(px0, top + headH, pw, body);
  g.clip();
  g.textAlign = "left";
  if (empty) {
    g.textAlign = "center";
    g.font = `italic 34px ${f.fell}`;
    g.fillStyle = INK;
    wrapLines(g, "The night is young: play the stalls to fill this strip.", pw - 120, 3).forEach((t, i) => g.fillText(t, W / 2, top + headH + 60 + i * 44));
  } else frames(g, d, f, px0, top + headH, pw, s, false);
  g.restore();

  // The foot of the strip: the event's title and date.
  g.textAlign = "center";
  let fy = top + headH + body + 34;
  if (d.title || d.date) {
    g.strokeStyle = mix(INK, c.ivory, 0.7);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(px0 + 60, fy - 14);
    g.lineTo(px0 + pw - 60, fy - 14);
    g.stroke();
  }
  if (d.title) {
    g.font = `italic 34px ${f.fell}`;
    g.fillStyle = INK;
    g.fillText(wrapLines(g, d.title, pw - 100, 1)[0] ?? "", W / 2, fy + 34);
    fy += 54;
  }
  if (d.date) {
    g.font = `600 24px ${f.sans}`;
    g.fillStyle = mix(INK, "#ffffff", 0.3);
    g.fillText(wrapLines(g, d.date, pw - 100, 1)[0] ?? "", W / 2, fy + 30);
  }
  g.restore();
}

/** The souvenir as a PNG (in the browser: waits for the page's fonts, the name's script included). */
export async function souvenirBlob(d: SouvenirData, f: SouvenirFonts): Promise<Blob | null> {
  const c = document.createElement("canvas");
  c.width = SOUVENIR.w;
  c.height = SOUVENIR.h;
  const g = c.getContext("2d");
  if (!g) return null;
  const sample = [d.headline, d.brand, d.haul, ...d.frames.map((x) => x.title)].join(" ");
  await Promise.all([
    document.fonts?.load(`64px ${f.marquee}`, sample),
    document.fonts?.load(`italic 34px ${f.fell}`, `${d.line} ${d.title} ${sample}`),
    document.fonts?.load(`700 26px ${f.sans}`, sample),
    document.fonts?.load(`600 26px ${f.sans}`, sample),
  ]).catch(() => undefined);
  drawSouvenir(g, d, f);
  return new Promise((resolve) => c.toBlob(resolve, "image/png"));
}
