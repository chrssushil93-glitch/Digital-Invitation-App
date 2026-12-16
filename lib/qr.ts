import qrcode from "qrcode-generator";

/**
 * A QR code as a small SVG image address: dark squares on a light ground with a quiet zone around them,
 * crisp at any size. Used on story cards (the reply scene) to carry the invitation's own link.
 */
export function qrUrl(text: string, fg = "#2a0509", bg = "#fff8ee"): string {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const m = 2;
  const s = n + m * 2;
  let d = "";
  for (let r = 0; r < n; r++) {
    // runs of dark squares on a row become one rectangle, which keeps the image small
    for (let c = 0; c < n; c++) {
      if (!q.isDark(r, c)) continue;
      let w = 1;
      while (c + w < n && q.isDark(r, c + w)) w++;
      d += `M${c + m} ${r + m}h${w}v1h-${w}z`;
      c += w - 1;
    }
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges">` +
    `<rect width="${s}" height="${s}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
