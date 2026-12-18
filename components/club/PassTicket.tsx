"use client";
import { useEffect, useRef, useState } from "react";
import type { Exp, Guest } from "@/lib/club";
import { googleCalendarUrl, icsFor } from "@/lib/clubreply";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
/** "Admit two", like the ticket at the gate; figures past twenty. */
export const admit = (n: number) => `Admit ${WORDS[n] ?? n}`;
/** A pass code in two groups of five, easier to read out at the door. */
export const groupCode = (pass: string) => (pass.length === 10 ? `${pass.slice(0, 5)} ${pass.slice(5)}` : pass);

const INK = "#1d140c";
const PAPER = "#fffaf0";

/** Draws a QR code of `text` into a canvas (the qrcode package loads only when a pass is shown). */
async function drawQr(canvas: HTMLCanvasElement, text: string, px: number) {
  const QR = await import("qrcode");
  await QR.toCanvas(canvas, text, { width: px, margin: 1, errorCorrectionLevel: "M", color: { dark: INK, light: PAPER } });
}

export type PassProps = { pass: string; name: string; guests: number; guest: Guest; exp: Exp; url: string; preview?: boolean };

/**
 * The guest's entry pass: a gold admission ticket like the one printed at the gate, grown up. Who it
 * admits and how many, when and where, and a stub with a QR code of the pass's own page and its code.
 */
export function PassTicket({ pass, name, guests, guest, exp, url, preview = false }: PassProps) {
  const qr = useRef<HTMLCanvasElement>(null);
  const [qrFailed, setQrFailed] = useState(false);

  useEffect(() => {
    const c = qr.current;
    if (!c || !url) return;
    let live = true;
    drawQr(c, url, 352)
      .then(() => {
        if (!live) return;
        // Drawn at twice the size for sharp screens; the stylesheet sets the size it shows at.
        c.style.width = "";
        c.style.height = "";
      })
      .catch(() => live && setQrFailed(true));
    return () => {
      live = false;
    };
  }, [url]);

  return (
    <figure className="pt" aria-labelledby="pt-name" data-pass={pass}>
      <div className="pt-main">
        <p className="pt-brand">{exp.brand.name}</p>
        <p className="pt-admit">{admit(guests)}</p>
        <p className="pt-name" id="pt-name">{name}</p>
        {guest.when && <p className="pt-line">{guest.when}</p>}
        {guest.venue && <p className="pt-line">{guest.venue}</p>}
      </div>
      <div className="pt-stub">
        <div className="pt-qrbox">
          {qrFailed ? (
            <p className="pt-noqr">Show the code below at the door.</p>
          ) : (
            <canvas ref={qr} className="pt-qr" width={352} height={352} role="img" aria-label="QR code of this entry pass" />
          )}
        </div>
        <p className="pt-code" aria-label={`Pass code ${pass.split("").join(" ")}`}>{groupCode(pass)}</p>
        <p className="pt-door">{preview ? "A sample pass: nothing was sent" : "Show this at the door"}</p>
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------- downloads

function save(blob: Blob, file: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = file;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

/** The font a CSS variable names (next/font's generated family), with a fallback while it is missing. */
function family(el: Element, v: string, fallback: string) {
  return getComputedStyle(el).getPropertyValue(v).trim() || fallback;
}

/** Lines of text that fit `max` pixels at the canvas's current font, at most `rows` of them. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number, rows: number): string[] {
  const out: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (g.measureText(next).width <= max || !cur) cur = next;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur) out.push(cur);
  if (out.length > rows) {
    out.length = rows;
    out[rows - 1] = `${out[rows - 1].replace(/\s+\S*$/, "")}…`;
  }
  return out;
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

/** The pass as a PNG, drawn the way it looks on screen (fonts from the page, QR from the same link). */
async function passImage(el: Element, p: PassProps): Promise<Blob | null> {
  const marquee = family(el, "--club-marquee", "Georgia, serif");
  const fell = family(el, "--club-fell", "Georgia, serif");
  const sans = family(el, "--club-sans", "system-ui, sans-serif");
  await Promise.all([
    document.fonts?.load(`64px ${marquee}`),
    document.fonts?.load(`italic 56px ${fell}`),
    document.fonts?.load(`600 28px ${sans}`),
  ]).catch(() => undefined);

  const W = 720, H = 1240, R = 22;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return null;
  const cs = getComputedStyle(el);
  const gold = cs.getPropertyValue("--c-gold").trim() || "#c9a45c";
  const goldLt = cs.getPropertyValue("--c-gold-lt").trim() || "#ddc493";
  const deep = cs.getPropertyValue("--c-deep").trim() || "#080e21";
  const night = cs.getPropertyValue("--c-night").trim() || "#0c1533";

  // The night behind the ticket.
  g.fillStyle = night;
  g.fillRect(0, 0, W, H);

  // The ticket: gold, rounded, with a notch either side of the tear line.
  const x0 = 40, y0 = 40, w = W - 80, h = H - 80, tear = 700;
  g.save();
  rounded(g, x0, y0, w, h, R);
  g.clip();
  const grad = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  grad.addColorStop(0, goldLt);
  grad.addColorStop(1, gold);
  g.fillStyle = grad;
  g.fillRect(x0, y0, w, h);
  g.fillStyle = "rgba(0,0,0,0.035)";
  for (let y = y0; y < y0 + h; y += 6) g.fillRect(x0, y + 5, w, 1);
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(x0, tear, 22, 0, Math.PI * 2);
  g.arc(x0 + w, tear, 22, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.fillStyle = deep;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const mid = W / 2;
  g.font = `30px ${marquee}`;
  g.fillText(p.exp.brand.name.toUpperCase(), mid, 132, w - 80);
  g.font = `76px ${marquee}`;
  g.fillText(admit(p.guests).toUpperCase(), mid, 242, w - 60);
  g.font = `italic 58px ${fell}`;
  const names = wrap(g, p.name, w - 90, 2);
  names.forEach((t, i) => g.fillText(t, mid, 340 + i * 64));
  g.font = `600 28px ${sans}`;
  let y = 340 + names.length * 64 + 30;
  for (const line of [p.guest.when, p.guest.venue].filter(Boolean)) {
    for (const t of wrap(g, line, w - 100, 2)) {
      g.fillText(t, mid, y);
      y += 40;
    }
  }

  // The tear line.
  g.strokeStyle = "rgba(8,14,33,0.45)";
  g.lineWidth = 3;
  g.setLineDash([14, 12]);
  g.beginPath();
  g.moveTo(x0 + 34, tear);
  g.lineTo(x0 + w - 34, tear);
  g.stroke();
  g.setLineDash([]);

  // The QR code on paper.
  const q = document.createElement("canvas");
  await drawQr(q, p.url, 340);
  g.fillStyle = PAPER;
  rounded(g, mid - 190, tear + 40, 380, 380, 18);
  g.fill();
  g.drawImage(q, mid - 170, tear + 60, 340, 340);
  g.fillStyle = deep;
  g.font = `40px ${marquee}`;
  g.fillText(groupCode(p.pass), mid, tear + 474);
  g.font = `600 24px ${sans}`;
  g.fillText(p.preview ? "A sample pass: nothing was sent" : "Show this at the door", mid, tear + 514);

  return new Promise((resolve) => c.toBlob(resolve, "image/png"));
}

/**
 * What a guest can do with their pass: download it as a picture, put the party in their calendar
 * (a calendar file, or Google Calendar on an Android phone), and open the pass's own page.
 */
export function PassActions({ p, openHref, children }: { p: PassProps; openHref?: string; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const ics = icsFor(p.guest, p.exp, p.url.replace(/\/pass\/[^/]+$/, ""));
  const gcal = googleCalendarUrl(p.guest, p.exp, p.url.replace(/\/pass\/[^/]+$/, ""));

  const download = async () => {
    if (!box.current || saving) return;
    setSaving(true);
    setNote("");
    try {
      const blob = await passImage(box.current, p);
      if (!blob) throw new Error("no image");
      save(blob, `midnight-club-pass-${p.pass}.png`);
    } catch {
      setNote("Could not make the picture. Take a screenshot of the pass instead.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pa" ref={box}>
      <div className="pa-row">
        <button type="button" className="club-btn pa-main" onClick={download} disabled={saving}>
          {saving ? "Making the picture…" : "Download"}
        </button>
        {ics && (
          <button type="button" className="club-btn ghost" onClick={() => save(new Blob([ics], { type: "text/calendar;charset=utf-8" }), "midnight-club.ics")}>
            Add to calendar
          </button>
        )}
      </div>
      {(gcal || openHref) && (
        <p className="pa-links">
          {gcal && <a href={gcal} target="_blank" rel="noopener noreferrer">Google Calendar</a>}
          {openHref && <a href={openHref}>Open my pass</a>}
        </p>
      )}
      {note && <p className="pa-note" role="alert">{note}</p>}
      {children}
    </div>
  );
}
