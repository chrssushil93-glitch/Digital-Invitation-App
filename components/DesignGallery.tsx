"use client";
import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { artSvg, catLabel, categories, categoryOf, cats, designs } from "@/lib/designs";
import { CATEGORY_ICON, occasionIcon } from "@/lib/icons";

/**
 * Template cards with filter chips. Each card opens the editor with that design.
 * group "category" filters by Wedding, Birthday… (home page); "occasion" by the occasions inside one category.
 */
export default function DesignGallery({
  visible, prices, freeAll, group = "category",
}: {
  visible: string[]; prices: Record<string, number>; freeAll: boolean; group?: "category" | "occasion";
}) {
  const [pick, setPick] = useState("all");
  const offered = designs.filter((d) => visible.includes(d.n));
  const filters =
    group === "category"
      ? categories.filter((c) => offered.some((d) => categoryOf(d.c) === c.id)).map((c) => ({ id: c.id, label: c.name, icon: CATEGORY_ICON[c.id] }))
      : cats.filter((o) => offered.some((d) => d.c === o.id)).map((o) => ({ id: o.id, label: o.en, icon: occasionIcon(o.id) }));
  const shown = pick === "all" ? offered : offered.filter((d) => (group === "category" ? categoryOf(d.c) : d.c) === pick);
  const price = (n: string) => (freeAll || prices[n] === 0 ? "Free" : `₹${(prices[n] ?? 0).toLocaleString("en-IN")}`);
  return (
    <>
      {filters.length > 1 && (
        <div className="chips" role="group" aria-label={group === "category" ? "Filter by category" : "Filter by occasion"}>
          <button type="button" aria-pressed={pick === "all"} onClick={() => setPick("all")}><Icon name="sparkle" />All</button>
          {filters.map((f) => (
            <button key={f.id} type="button" aria-pressed={pick === f.id} onClick={() => setPick(f.id)}><Icon name={f.icon} />{f.label}</button>
          ))}
        </div>
      )}
      <div className="grid">
        {shown.map((d) => (
          <Link key={d.n} className="tcard" href={`/create?d=${encodeURIComponent(d.n)}`}>
            <span className="art" dangerouslySetInnerHTML={{ __html: artSvg(d) }} />
            <span className="tcardname">{d.n}</span>
            <span className="meta"><span>{catLabel(d.c)}</span><span className="price">{price(d.n)}</span></span>
            <span className="btn small tuse">Use this design</span>
          </Link>
        ))}
      </div>
    </>
  );
}
