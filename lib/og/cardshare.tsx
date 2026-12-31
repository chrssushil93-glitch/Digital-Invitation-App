import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { artSvg as classicArtSvg, catLabel, designBy, type Design } from "@/lib/designs";
import { artFiles, artSvg, classicTheme, colorOf, fitFactor, fontOf, mixHex, tr, type Item, type Theme } from "@/lib/doc";
import { scaleOf, type TFontId } from "@/lib/docfonts";
import { fontFor } from "@/lib/fonts";
import { paperOf } from "@/lib/cardart";
import { cleanLayout, type Layout } from "@/lib/layout";
import { shareWords, type ShareInvite } from "@/lib/share";

/**
 * The picture a chat app shows with a card invitation's link (1200 by 630): the card itself on the left,
 * as the guest will see it (the template's artwork with all its layers, or the host's own photo or paper),
 * and beside it the occasion, the names in the card's own lettering, when and where, in the template's
 * colours. Sent as a JPEG, so even a photograph stays well under the 300 KB WhatsApp keeps to.
 */

const W = 1200;
const H = 630;
/** The card's distance from the left edge, and the room between it and its lettering. */
const LEFT = 84;
const GAP = 60;
const RIGHT = 70;

/** The template faces by their Google Fonts family; the picture fetches just the letters it draws. */
const FAMILY: Record<TFontId, string> = {
  cormorant: "Cormorant Garamond", cinzel: "Cinzel", greatvibes: "Great Vibes", pinyon: "Pinyon Script", montserrat: "Montserrat",
  bodoni: "Bodoni Moda", fraunces: "Fraunces", playfair: "Playfair Display", dmsans: "DM Sans", yatra: "Yatra One", amita: "Amita",
  baloo: "Baloo 2", eczar: "Eczar", tiro: "Tiro Devanagari Hindi", rozha: "Rozha One", hind: "Hind",
};
/** Joined-up script faces: a label in their capitals would not read, so labels take the body face. */
const SCRIPTS = new Set<TFontId>(["greatvibes", "pinyon", "amita"]);
/** A host's own font for the names (lib/fonts.ts), by the template face nearest it in width, for fitting. */
const NEAREST: Record<string, TFontId> = {
  "great-vibes": "greatvibes", parisienne: "pinyon", dancing: "greatvibes", playfair: "playfair", cormorant: "cormorant",
  cinzel: "cinzel", montserrat: "montserrat", pacifico: "baloo", rozha: "rozha", amita: "amita", kalam: "amita", yatra: "yatra",
  "tiro-hi": "tiro", "tiro-mr": "tiro", eczar: "eczar", gotu: "hind", baloo: "baloo", mukta: "hind",
};

/**
 * A line the picture can letter. Its renderer draws each letter on its own, so it cannot join up the letters
 * of Devanagari: a line in that (or any other such) script is left out, and the link's title and text,
 * which the chat app writes itself, still carry it. Emoji are dropped; a long line ends in an ellipsis.
 */
export function pictureLine(s: string, max = 64): string {
  const t = (s ?? "").normalize("NFC").replace(/[\p{Extended_Pictographic}\u{FE0E}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
  if (!/[\p{L}\p{N}]/u.test(t) || /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t)) return "";
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

// ---------------------------------------------------------------- colours

const hex6 = (c: string, or: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : or);
function luminance(hex: string): number {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** A colour that reads on the background, or the ink when it would not. */
const readable = (c: string, bg: string, ink: string) => (contrast(c, bg) >= 2.6 ? c : ink);
const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${a})`;

// ---------------------------------------------------------------- the card

type Panel = { w: number; h: number; src?: string; css?: string };
/** Each template's artwork, drawn once per release (it is the same for every invitation in it). */
const ART = new Map<string, Promise<string>>();

const jpegUri = (b: Buffer) => `data:image/jpeg;base64,${b.toString("base64")}`;

/** An SVG's own width, from its width or its viewBox. */
function svgWidth(svg: string): number {
  const head = svg.slice(0, 400);
  const w = /\bwidth="([\d.]+)"/.exec(head)?.[1] ?? /viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(head)?.[1];
  return Number(w) || 300;
}

/** The template's own artwork at the card's size: every layer of a drawn template, a scene, or an original design. */
async function templateArt(d: Design, t: Theme, w: number, h: number): Promise<string> {
  let layers: Buffer[];
  if (d.doc) {
    const doc = d.doc;
    // the back wall, each depth in front of it, the front: the scene the card stands in, without its lettering
    const files = artFiles(doc).filter((f) => f === "back.svg" || f === "front.svg" || /^depth-\d\.svg$/.test(f));
    layers = await Promise.all(files.map((f) => svgLayer(artSvg(doc, f), w, h)));
  } else if (d.s) {
    const thumb = await readFile(path.join(process.cwd(), "public/scenes", d.s, "thumb.webp"));
    layers = [await sharp(thumb).resize(w, h, { fit: "cover" }).png().toBuffer()];
  } else {
    layers = [await svgLayer(classicArtSvg(d, { noName: true }), w, h)];
  }
  const out = await sharp({ create: { width: w, height: h, channels: 3, background: hex6(t.bg, "#ffffff") } })
    .composite(layers.map((input) => ({ input })))
    .jpeg({ quality: 90 })
    .toBuffer();
  return jpegUri(out);
}

/** An SVG drawn at twice the size it is shown, then brought down to it (smooth edges, crisp lines). */
function svgLayer(svg: string, w: number, h: number): Promise<Buffer> {
  const density = Math.min(600, Math.max(24, (72 * w * 2) / svgWidth(svg)));
  return sharp(Buffer.from(svg), { density }).resize(w, h, { fit: "cover" }).png().toBuffer();
}

/** The host's own photo, filling the card as it does on the guest page, darkened by their dim. */
async function photoArt(url: string, dim: number, w: number, h: number): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!res.ok) throw new Error(`photo answered ${res.status}`);
  if (Number(res.headers.get("content-length") ?? 0) > 15_000_000) throw new Error("photo too large");
  const img = sharp(Buffer.from(await res.arrayBuffer()), { limitInputPixels: 50_000_000 }).rotate().resize(w, h, { fit: "cover" });
  const a = Math.min(0.9, Math.max(0, dim / 100));
  const out = await (a > 0 ? img.composite([{ input: { create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: a } } } }]) : img)
    .jpeg({ quality: 88 })
    .toBuffer();
  return jpegUri(out);
}

/** The card as the guest sees it: the host's photo or paper when they chose one, the template's artwork otherwise. */
async function cardPanel(d: Design, t: Theme, lay: Layout): Promise<Panel> {
  // the templates and the scenes are tall 9:16 cards (a scene's picture is its whole card); the original designs are drawn at 3:4
  const [w, h] = d.doc || d.s ? [315, 560] : [390, 520];
  if (lay.bg) {
    try {
      return { w, h, src: await photoArt(lay.bg, lay.dim, w, h) };
    } catch (e) {
      console.error("share picture: the host's photo could not be drawn", e instanceof Error ? e.message : e);
    }
  } else if (lay.paper) {
    const paper = paperOf(lay.paper);
    if (paper) return { w, h, css: paper.css };
  }
  const key = `${d.n}|${w}x${h}|${process.env.NEXT_PUBLIC_ART_V ?? ""}`;
  let art = ART.get(key);
  if (!art) {
    art = templateArt(d, t, w, h);
    ART.set(key, art);
    art.catch(() => ART.delete(key));
    if (ART.size > 64) ART.delete(ART.keys().next().value as string);
  }
  return { w, h, src: await art };
}

/** How far a card's soft shadow reaches past it on each side. */
const SHADOW_M = 64;
const SHADOWS = new Map<string, Promise<string>>();
/**
 * The soft shadow a card casts on the table, as a picture of its own (blurred by sharp): the renderer's own
 * large shadows break up where they run past the frame's edge.
 */
function shadowArt(w: number, h: number, colour: string, alpha: number): Promise<string> {
  const key = `${w}x${h}|${colour}|${alpha}`;
  let s = SHADOWS.get(key);
  if (!s) {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * SHADOW_M}" height="${h + 2 * SHADOW_M}">` +
      `<rect x="${SHADOW_M}" y="${SHADOW_M + 20}" width="${w}" height="${h}" rx="12" fill="${colour}" fill-opacity="${alpha}"/></svg>`;
    s = sharp(Buffer.from(svg)).blur(20).png().toBuffer().then((b) => `data:image/png;base64,${b.toString("base64")}`);
    SHADOWS.set(key, s);
    s.catch(() => SHADOWS.delete(key));
  }
  return s;
}

// ---------------------------------------------------------------- the lettering

type Face = { family: string; weight: number; measure: TFontId; scale: number };
type Names = { face: Face; caps: boolean; ls: number; color: string; amp: string; ampFace: Face; ampColor: string; stack: boolean };

const faceOf = (id: TFontId, weight = 400): Face => ({ family: FAMILY[id], weight, measure: id, scale: scaleOf(id) });

/** How the card letters the names: its face, capitals, colour, its word between them and whether they stack. */
function namesStyle(d: Design, t: Theme, hostFont: ReturnType<typeof fontFor>): Names {
  const item = d.doc?.pages[0].els
    .flatMap((e) => (e.t === "block" ? e.items : []))
    .find((it): it is Extract<Item, { k: "el" }> => it.k === "el" && it.el === "names");
  // the original designs letter the names in Rozha One, in their ink (app/styles/invite.css .gcard.mo .gn)
  let face = item ? faceOf(fontOf(item.f, t), item.wt ?? 400) : faceOf("rozha");
  if (hostFont) face = { family: hostFont.family, weight: hostFont.weight, measure: NEAREST[hostFont.id] ?? face.measure, scale: hostFont.scale };
  const amp = item?.names?.amp;
  const ampText = amp?.text ? pictureLine(tr(amp.text, "en"), 12) : "";
  return {
    face,
    caps: !!item?.caps && !hostFont,
    ls: item?.ls ?? 0,
    color: readable(hex6(colorOf(item?.c, t, false), t.ink), t.bg, t.ink),
    amp: ampText || "&",
    ampFace: amp?.f && !hostFont ? faceOf(fontOf(amp.f, t), amp.wt ?? 400) : face,
    ampColor: readable(hex6(colorOf(amp?.c ?? item?.c, t, false), t.ink), t.bg, t.ink),
    stack: item?.names?.layout === "stack",
  };
}

/** A face from Google Fonts with just the letters given (a few kilobytes), or null when it cannot be had. */
async function googleFont(family: string, weight: number, text: string): Promise<{ data: ArrayBuffer; weight: number } | null> {
  const ask = async (w?: number): Promise<ArrayBuffer | null> => {
    const q = `family=${family.replace(/ /g, "+")}${w ? `:wght@${w}` : ""}&text=${encodeURIComponent(text)}`;
    const css = await fetch(`https://fonts.googleapis.com/css2?${q}`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!css.ok) return null;
    const src = /src:\s*url\(([^)]+)\)/.exec(await css.text())?.[1];
    if (!src) return null;
    const font = await fetch(src, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    return font.ok ? font.arrayBuffer() : null;
  };
  try {
    const exact = await ask(weight);
    if (exact) return { data: exact, weight };
    // a face without that weight: its own regular weight
    const plain = weight === 400 ? null : await ask();
    return plain ? { data: plain, weight: 400 } : null;
  } catch (e) {
    console.error("share picture: font not loaded", family, e instanceof Error ? e.message : e);
    return null;
  }
}

let fallback: Promise<Buffer> | null = null;
/** The face every line falls back on (Josefin Sans, which ships with the site; SIL Open Font Licence). */
const fallbackFont = () => (fallback ??= readFile(path.join(process.cwd(), "lib/og/josefin-sans-600.woff")));

/** Fits text to a width in at most `lines` lines: the size to set it at, from the face's measured widths. */
const fitSize = (text: string, size: number, boxW: number, f: Face, caps: boolean, ls: number, lines = 1) =>
  Math.round(size * fitFactor(text, size, boxW, f.measure, { caps, ls, wt: f.weight, lines, lang: "en" }));

// ---------------------------------------------------------------- the picture

export async function cardSharePicture(inv: ShareInvite): Promise<Response> {
  const d = designBy(inv.design);
  const t: Theme = d.doc?.theme ?? classicTheme(d.a, d.b);
  const bg = hex6(t.bg, "#ffffff");
  const ink = hex6(t.ink, "#222222");
  const lay = cleanLayout(inv.layout);
  const w = shareWords(inv);

  const panel = await cardPanel(d, t, lay);
  const textX = LEFT + panel.w + GAP;
  const boxW = W - RIGHT - textX;
  const dark = luminance(bg) < 0.2;
  const shadow = await shadowArt(panel.w, panel.h, dark ? "#000000" : ink, dark ? 0.75 : 0.4);

  // the words, in Latin letters only (pictureLine)
  const nm = namesStyle(d, t, fontFor(w.lang, inv.font));
  const capsOf = (s: string) => (nm.caps ? s.toUpperCase() : s);
  const n1 = pictureLine(inv.n1 ?? "", 40);
  const n2 = pictureLine(inv.n2 ?? "", 40);
  const twoNames = !!(inv.n1?.trim() && inv.n2?.trim());
  const namesOk = !!n1 && (!twoNames || !!n2);
  const occasion = pictureLine(w.occasion, 30) || pictureLine(catLabel(inv.occ, "en"), 30);
  const when = [pictureLine(w.date, 48), pictureLine(w.time, 32)].filter(Boolean).join("  ·  ");
  const venue = pictureLine(w.venue, 60);

  const labelId = SCRIPTS.has(t.display) ? t.body : t.display;
  const label = namesOk ? occasion.toUpperCase() : "";
  // without names in Latin letters, the occasion itself is the headline
  const head = namesOk ? "" : occasion;

  // how big the names stand: the card's own face at its own scale, brought down to fit the column
  const base = 100 * nm.face.scale;
  let stack = nm.stack && twoNames;
  let nameSize = 0;
  let ampSize = 0;
  if (namesOk) {
    const inline = twoNames ? `${n1} ${nm.amp} ${n2}` : n1;
    if (!stack) {
      nameSize = fitSize(capsOf(inline), base, boxW, nm.face, nm.caps, nm.ls, twoNames ? 1 : 2);
      // two names that only fit small stand one above the other instead
      if (twoNames && nameSize < base * 0.78) stack = true;
    }
    if (stack) nameSize = Math.min(fitSize(capsOf(n1), base, boxW, nm.face, nm.caps, nm.ls), fitSize(capsOf(n2), base, boxW, nm.face, nm.caps, nm.ls));
    ampSize = Math.round(nameSize * (stack ? 0.5 : 1));
  }
  const headSize = head ? fitSize(head, base, boxW, nm.face, false, 0, 2) : 0;

  // the faces, with only the letters each one draws
  const fonts = await Promise.all([
    googleFont(nm.face.family, nm.face.weight, capsOf(` ${n1}${n2}${nm.amp}${head}`)),
    nm.ampFace.family === nm.face.family && nm.ampFace.weight === nm.face.weight
      ? Promise.resolve(null)
      : googleFont(nm.ampFace.family, nm.ampFace.weight, capsOf(` ${nm.amp}`)),
    label ? googleFont(FAMILY[labelId], 600, ` ${label}`) : Promise.resolve(null),
    when || venue ? googleFont(FAMILY[t.body], 500, ` ${when}${venue}`) : Promise.resolve(null),
    fallbackFont(),
  ]);
  const [namesF, ampF, labelF, bodyF, fb] = fonts;
  const family = (f: { weight: number } | null, name: string) => (f ? name : "Fallback");
  const weightOf = (f: { weight: number } | null) => (f ? f.weight : 600);

  const accent = readable(hex6(t.accent, ink), bg, ink);
  const details = mixHex(ink, bg, 0.14);
  const glow = dark ? mixHex(bg, ink, 0.13) : mixHex(bg, "#ffffff", 0.6);
  const edge = dark ? mixHex(bg, "#000000", 0.5) : mixHex(bg, ink, 0.12);
  const cardTop = Math.round((H - panel.h) / 2);
  const cx = LEFT + panel.w / 2;

  const nameStyle = {
    fontFamily: family(namesF, "Names"), fontWeight: weightOf(namesF), fontSize: nameSize, lineHeight: 1.16, color: nm.color,
    letterSpacing: nm.ls ? nm.ls * nameSize : 0, textAlign: "center" as const, justifyContent: "center", maxWidth: boxW,
  };
  const ampStyle = {
    fontFamily: ampF ? "Amp" : family(namesF, "Names"), fontWeight: ampF ? ampF.weight : weightOf(namesF),
    fontSize: ampSize, lineHeight: 1.1, color: nm.ampColor, margin: stack ? "2px 0 6px" : 0,
  };

  const picture = (
    <div
      style={{
        width: "100%", height: "100%", display: "flex", position: "relative",
        background: `radial-gradient(circle at ${Math.round(cx + 120)}px ${H / 2}px, ${glow} 0%, ${bg} 52%, ${edge} 100%)`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={shadow} alt="" width={panel.w + 2 * SHADOW_M} height={panel.h + 2 * SHADOW_M}
        style={{ position: "absolute", left: LEFT - SHADOW_M, top: cardTop - SHADOW_M, width: panel.w + 2 * SHADOW_M, height: panel.h + 2 * SHADOW_M }}
      />
      <div
        style={{
          position: "absolute", left: LEFT, top: cardTop, width: panel.w, height: panel.h, display: "flex", borderRadius: 10, overflow: "hidden",
          background: panel.css ?? bg,
          boxShadow: dark ? "0 3px 10px rgba(0,0,0,0.45)" : `0 3px 8px ${rgba(ink, 0.18)}`,
          border: `1px solid ${dark ? "rgba(255,255,255,0.14)" : rgba(ink, 0.12)}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {panel.src && <img src={panel.src} alt="" width={panel.w} height={panel.h} style={{ width: panel.w, height: panel.h }} />}
      </div>
      <div
        style={{
          position: "absolute", left: textX, top: 0, width: boxW, height: H, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", textAlign: "center",
        }}
      >
        {label && (
          <div style={{ display: "flex", fontFamily: family(labelF, "Label"), fontWeight: weightOf(labelF), fontSize: 22, letterSpacing: 5, color: accent, marginBottom: 18 }}>
            {label}
          </div>
        )}
        {namesOk && !stack && <div style={{ display: "flex", ...nameStyle }}>{capsOf(twoNames ? `${n1} ${nm.amp} ${n2}` : n1)}</div>}
        {namesOk && stack && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ display: "flex", ...nameStyle }}>{capsOf(n1)}</div>
            <div style={{ display: "flex", ...ampStyle }}>{capsOf(nm.amp)}</div>
            <div style={{ display: "flex", ...nameStyle }}>{capsOf(n2)}</div>
          </div>
        )}
        {head && (
          <div style={{ display: "flex", fontFamily: family(namesF, "Names"), fontWeight: weightOf(namesF), fontSize: headSize, lineHeight: 1.16, color: nm.color, maxWidth: boxW, justifyContent: "center" }}>
            {head}
          </div>
        )}
        {(when || venue) && (
          <div style={{ display: "flex", alignItems: "center", margin: "24px 0 20px" }}>
            <div style={{ width: 64, height: 2, background: accent, opacity: 0.75 }} />
            <div style={{ width: 9, height: 9, background: accent, transform: "rotate(45deg)", margin: "0 14px" }} />
            <div style={{ width: 64, height: 2, background: accent, opacity: 0.75 }} />
          </div>
        )}
        {when && (
          <div style={{ display: "flex", fontFamily: family(bodyF, "Body"), fontWeight: weightOf(bodyF), fontSize: 28, lineHeight: 1.3, color: details, maxWidth: boxW, justifyContent: "center" }}>
            {when}
          </div>
        )}
        {venue && (
          <div style={{ display: "flex", fontFamily: family(bodyF, "Body"), fontWeight: weightOf(bodyF), fontSize: 25, lineHeight: 1.3, color: details, opacity: 0.86, marginTop: 6, maxWidth: boxW, justifyContent: "center" }}>
            {venue}
          </div>
        )}
      </div>
    </div>
  );

  const loaded: { name: string; data: ArrayBuffer | Buffer; weight: number }[] = [{ name: "Fallback", data: fb, weight: 600 }];
  if (namesF) loaded.push({ name: "Names", ...namesF });
  if (ampF) loaded.push({ name: "Amp", ...ampF });
  if (labelF) loaded.push({ name: "Label", ...labelF });
  if (bodyF) loaded.push({ name: "Body", ...bodyF });
  const png = await new ImageResponse(picture, {
    width: W,
    height: H,
    fonts: loaded.map((f) => ({ name: f.name, data: f.data, weight: f.weight as 400, style: "normal" as const })),
  }).arrayBuffer();
  const jpeg = await sharp(Buffer.from(png)).flatten({ background: bg }).jpeg({ quality: 84, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "content-type": "image/jpeg",
      // the address carries a version of what is drawn (lib/share.ts), so a long cache is safe
      "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
