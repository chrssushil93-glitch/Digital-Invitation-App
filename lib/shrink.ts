/**
 * Shrinks a photo in the browser before it is uploaded: at most `max` pixels on its long side,
 * as WebP where the browser can write it (JPEG or PNG otherwise). Phone photos of 5–10 MB become
 * a few hundred KB, upload quickly on mobile data and load quickly for guests.
 * The browser applies the photo's own rotation (EXIF) when it draws it.
 */
export async function shrinkImage(file: File, max: number): Promise<Blob> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("Please choose a photo (JPG, PNG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new Error("This photo could not be opened. Please choose a JPG or PNG photo.");
    }
    const w0 = img.naturalWidth;
    const h0 = img.naturalHeight;
    if (!w0 || !h0) throw new Error("This photo could not be opened. Please choose a JPG or PNG photo.");
    const k = Math.min(1, max / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k));
    const h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Your browser could not prepare this photo. Please try another browser.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, w, h);

    const webp = await toBlob(c, "image/webp", 0.85);
    if (webp && webp.type === "image/webp") return webp;
    // Browsers that cannot write WebP (Safari): keep transparency as PNG while it stays small.
    if (/png|gif|webp/.test(file.type)) {
      const png = await toBlob(c, "image/png");
      if (png && png.size < 3.5 * 1024 * 1024) return png;
    }
    // JPEG has no transparency: paint white behind the photo.
    const flat = document.createElement("canvas");
    flat.width = w;
    flat.height = h;
    const fx = flat.getContext("2d");
    if (!fx) throw new Error("Your browser could not prepare this photo. Please try another browser.");
    fx.fillStyle = "#fff";
    fx.fillRect(0, 0, w, h);
    fx.drawImage(c, 0, 0);
    const jpg = await toBlob(flat, "image/jpeg", 0.86);
    if (!jpg) throw new Error("Your browser could not prepare this photo. Please try another browser.");
    return jpg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => c.toBlob(resolve, type, quality));
}
