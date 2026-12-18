"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CalendarClock, Hourglass, MapPin, Phone, Shirt, Sparkles } from "lucide-react";
import { formatDate } from "@/lib/details";
import { startsAt, type Guest } from "@/lib/club";
import { timeLeft } from "@/lib/clubreply";

/** Whether the host has given any detail worth a programme. */
export const hasProgramme = (g: Guest) =>
  Boolean(g.when || g.venue || g.address || g.dress || g.hosts || g.contactPhone || g.rsvpBy);

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const two = (n: number) => String(n).padStart(2, "0");

/** Days, hours and minutes until the party, ticking once a minute (counted on the guest's phone). */
function Countdown({ guest }: { guest: Guest }) {
  const at = startsAt(guest)?.getTime() ?? null;
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (at === null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [at]);

  if (at === null) return null;
  if (now === null) {
    // Until the phone's clock is read (just after the letter appears), blank tiles hold the countdown's
    // place, so nothing below it moves when the numbers come in.
    return (
      <div className="cp-count" aria-hidden="true">
        <div className="cp-cells">
          {["days", "hours", "minutes"].map((unit) => (
            <span key={unit} className="cp-cell">
              <b>{"\u00a0"}</b>
              <small>{unit}</small>
            </span>
          ))}
        </div>
        <p className="cp-togo">to go</p>
      </div>
    );
  }
  const left = timeLeft(new Date(at), new Date(now));
  if (!left) {
    // On the night itself, say so; afterwards there is nothing to count.
    return now - at < 12 * 3600_000 ? <p className="cp-on">It’s happening now. See you there!</p> : null;
  }
  const cells: [number, string][] = [[left.days, "day"], [left.hours, "hour"], [left.minutes, "minute"]];
  return (
    <div className="cp-count" role="timer" aria-label={`${plural(left.days, "day")}, ${plural(left.hours, "hour")} and ${plural(left.minutes, "minute")} to go`}>
      <div className="cp-cells" aria-hidden="true">
        {cells.map(([n, unit], i) => (
          <span key={unit} className="cp-cell">
            <b>{i === 0 ? n : two(n)}</b>
            <small>{n === 1 ? unit : `${unit}s`}</small>
          </span>
        ))}
      </div>
      <p className="cp-togo" aria-hidden="true">to go</p>
    </div>
  );
}

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="cp-row">
      <dt>
        {icon}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * The lower half of the host's letter: when (with the countdown), where (with the map), what to wear,
 * who is hosting, whom to call and when to reply by. It is folded under the letter and opens as it
 * scrolls into view (at once when the guest prefers less motion).
 */
export default function Programme({ guest, paper, reduced }: { guest: Guest; paper: string; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (reduced || !el || typeof IntersectionObserver === "undefined") {
      setOpen(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setOpen(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  const tel = guest.contactPhone.replace(/[^\d+]/g, "");
  return (
    <div className="cp-wrap" ref={ref} id="cl-details">
      <section className={`cp paper-${paper}${open ? " open" : ""}`} aria-labelledby="cp-h">
        <h3 id="cp-h" className="cp-h">On the night</h3>
        <Countdown guest={guest} />
        <dl className="cp-list">
          {guest.when && <Row icon={<CalendarClock aria-hidden="true" />} label="When">{guest.when}</Row>}
          {(guest.venue || guest.address) && (
            <Row icon={<MapPin aria-hidden="true" />} label="Where">
              {guest.venue && <span className="cp-venue">{guest.venue}</span>}
              {guest.address && <span className="cp-addr">{guest.address}</span>}
              {guest.map && (
                <a className="cp-map" href={guest.map} target="_blank" rel="noopener noreferrer">Open in Maps</a>
              )}
            </Row>
          )}
          {guest.dress && <Row icon={<Shirt aria-hidden="true" />} label="Dress code">{guest.dress}</Row>}
          {guest.hosts && <Row icon={<Sparkles aria-hidden="true" />} label="Hosted by">{guest.hosts}</Row>}
          {tel && (
            <Row icon={<Phone aria-hidden="true" />} label="Questions">
              {guest.contactName ? `Call ${guest.contactName} on ` : "Call "}
              <a className="cp-tel" href={`tel:${tel}`}>{guest.contactPhone}</a>
            </Row>
          )}
          {guest.rsvpBy && <Row icon={<Hourglass aria-hidden="true" />} label="Reply by">{formatDate(guest.rsvpBy, "en")}</Row>}
        </dl>
      </section>
    </div>
  );
}
