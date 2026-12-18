"use client";
import "@/app/styles/club.css";
import { useEffect, useState, type CSSProperties } from "react";
import type { Exp, Guest } from "@/lib/club";
import { passPath } from "@/lib/clubreply";
import { PassActions, PassTicket, type PassProps } from "./PassTicket";

/**
 * An entry pass on its own page (/i/<slug>/pass/<code>): what the QR code opens at the door, and where a
 * guest finds their pass again on any phone. A pass whose guest has since said they cannot come says so.
 */
export default function PassView({
  exp, guest, pass, name, guests, coming,
}: {
  exp: Exp; guest: Guest; pass: string; name: string; guests: number; coming: boolean;
}) {
  const c = exp.look.colors;
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    const was = document.body.style.backgroundColor;
    document.body.style.backgroundColor = c.night;
    return () => {
      document.body.style.backgroundColor = was;
    };
  }, [c.night]);

  const style = {
    "--c-night": c.night, "--c-velvet": c.velvet, "--c-gold": c.gold, "--c-ivory": c.ivory, "--c-bulb": c.bulb,
  } as CSSProperties;
  const p: PassProps | null = origin ? { pass, name, guests, guest, exp, url: `${origin}${passPath(guest.slug, pass)}` } : null;

  return (
    <div className={`club btn-${exp.look.buttons}`} style={style}>
      <section className="cpv" aria-labelledby="cpv-h">
        <p className="cpv-brand">{guest.title || exp.brand.name}</p>
        <h1 id="cpv-h" className="cpv-h">{coming ? "Entry pass" : "This pass is not in use"}</h1>
        {coming ? (
          p && (
            <>
              <div className="rp-pass">
                <PassTicket {...p} />
              </div>
              <PassActions p={p} />
            </>
          )
        ) : (
          <p className="cpv-sub">
            {name} replied that they can’t make it. If plans change, replying yes from the invitation makes this pass work again.
          </p>
        )}
        <a className="club-btn ghost cpv-back" href={`/i/${guest.slug}`}>Open the invitation</a>
      </section>
    </div>
  );
}
