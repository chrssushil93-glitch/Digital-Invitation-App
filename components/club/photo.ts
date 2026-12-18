"use client";
import { WALL_PHOTO_BYTES, WALL_PHOTO_SIDE } from "@/lib/clubwall";

/** A picture file drawn as it should stand (phones store many photos sideways with a turn flag). */
async function picture(file: Blob): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { img: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      throw new Error("unreadable");
    }
    return { img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
  }
}

/**
 * A guest's photo made ready for the wall: at most WALL_PHOTO_SIDE pixels on its longest side, saved
 * again as a JPEG. Redrawing it leaves behind everything else the file carried, such as where it was
 * taken. Throws "unreadable" for a file the browser cannot open as a picture.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const p = await picture(file);
  try {
    if (!p.w || !p.h) throw new Error("unreadable");
    const k = Math.min(1, WALL_PHOTO_SIDE / Math.max(p.w, p.h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(p.w * k));
    c.height = Math.max(1, Math.round(p.h * k));
    const g = c.getContext("2d");
    if (!g) throw new Error("unreadable");
    // A see-through picture gets a white ground (JPEG has no transparency).
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(p.img, 0, 0, c.width, c.height);
    for (const q of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= WALL_PHOTO_BYTES) return blob;
    }
    throw new Error("unreadable");
  } finally {
    p.done();
  }
}
