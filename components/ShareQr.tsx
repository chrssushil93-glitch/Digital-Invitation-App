"use client";
import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

const COLORS = { dark: "#161616", light: "#ffffff" };

/**
 * A QR code of the guest link, to print on a card or show on a screen, and the same code as a PNG to
 * download. The qrcode package loads only when this is shown.
 */
export default function ShareQr({ url, file }: { url: string; file: string }) {
  const box = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let live = true;
    import("qrcode")
      .then(async (QR) => {
        const c = box.current;
        if (!c || !live) return;
        await QR.toCanvas(c, url, { width: 320, margin: 2, errorCorrectionLevel: "M", color: COLORS });
        // Drawn at twice the size for sharp screens; the stylesheet sets the size it shows at.
        c.style.width = "";
        c.style.height = "";
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [url]);

  const download = async () => {
    setMsg("");
    try {
      const QR = await import("qrcode");
      const href = await QR.toDataURL(url, { width: 1200, margin: 4, errorCorrectionLevel: "M", color: COLORS });
      const a = document.createElement("a");
      a.href = href;
      a.download = `${file}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setMsg("The QR code could not be saved. Please try again.");
    }
  };

  if (failed) return null;
  return (
    <div className="shareqr">
      <canvas ref={box} className="shareqr-code" width={320} height={320} role="img" aria-label="QR code of the guest link" />
      <div className="shareqr-text">
        <p className="note">Guests can scan this to open the invitation. Print it on a card, or show it on a screen at the door.</p>
        <button type="button" className="btn ghost small" onClick={download}>
          <Download aria-hidden="true" />Download QR code
        </button>
        {msg && <p className="note err" role="alert">{msg}</p>}
      </div>
    </div>
  );
}
