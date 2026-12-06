"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * A sideways-scrolling row with ‹ › buttons for mouse users (touch scrolls as usual) and soft fades at
 * the edges that say there is more. The buttons turn off at either end. Its child is the scrolling row.
 */
export default function StripScroller({ label, children }: { label: string; children: React.ReactElement }) {
  const box = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });

  useEffect(() => {
    const row = box.current?.firstElementChild as HTMLElement | null;
    if (!row) return;
    const read = () => setEnds({ start: row.scrollLeft < 4, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4 });
    read();
    row.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(row);
    // The picked template may be far along the row: bring it into view, without moving the page.
    const on = row.querySelector<HTMLElement>("input:checked")?.closest<HTMLElement>("label");
    if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2;
    return () => {
      row.removeEventListener("scroll", read);
      ro.disconnect();
    };
  }, []);

  const go = (dir: 1 | -1) => {
    const row = box.current?.firstElementChild as HTMLElement | null;
    row?.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className="scroller" ref={box} data-start={ends.start || undefined} data-end={ends.end || undefined}>
      {children}
      <button type="button" className="scrollbtn prev" onClick={() => go(-1)} disabled={ends.start} aria-label={`Earlier ${label}`} tabIndex={-1}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <button type="button" className="scrollbtn next" onClick={() => go(1)} disabled={ends.end} aria-label={`More ${label}`} tabIndex={-1}>
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}
