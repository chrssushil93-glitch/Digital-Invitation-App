"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import TemplateCard from "@/components/TemplateCard";
import TemplatePreview, { type TplEntry } from "@/components/TemplatePreview";
import { categories, categoryOf, cats, designs, type Lang } from "@/lib/designs";
import { CATEGORY_ICON, occasionIcon } from "@/lib/icons";
import { useRecent, useSaved } from "@/lib/saved";

/**
 * A smaller gallery for the home and occasion pages: filter chips and the same cards and preview
 * as /templates (components/TemplateGallery.tsx). group "category" filters by Wedding, Birthday…;
 * "occasion" by the occasions inside one category. `limit` shows the first few, for a teaser.
 */
export default function DesignGallery({
  visible, prices, freeAll, dates, group = "category", limit,
}: {
  visible: string[]; prices: Record<string, number>; freeAll: boolean; dates: Record<Lang, string>; group?: "category" | "occasion"; limit?: number;
}) {
  const [pick, setPick] = useState("all");
  const [pv, setPv] = useState<{ list: TplEntry[]; i: number } | null>(null);
  const { saved, toggle } = useSaved();
  const { push } = useRecent();
  const offered: TplEntry[] = designs.filter((d) => visible.includes(d.n)).map((d) => ({ d, price: prices[d.n] ?? d.p }));
  const filters =
    group === "category"
      ? categories.filter((c) => offered.some((e) => categoryOf(e.d.c) === c.id)).map((c) => ({ id: c.id, label: c.name, icon: CATEGORY_ICON[c.id] }))
      : cats.filter((o) => offered.some((e) => e.d.c === o.id)).map((o) => ({ id: o.id, label: o.en, icon: occasionIcon(o.id) }));
  const picked = pick === "all" ? offered : offered.filter((e) => (group === "category" ? categoryOf(e.d.c) : e.d.c) === pick);
  const shown = limit ? picked.slice(0, limit) : picked;

  const viewing = pv ? pv.list[pv.i]?.d.n : undefined;
  useEffect(() => {
    if (viewing) push(viewing);
  }, [viewing, push]);

  return (
    <>
      {filters.length > 1 && (
        <div className="chips" role="group" aria-label={group === "category" ? "Filter by occasion" : "Filter by kind"}>
          <button type="button" aria-pressed={pick === "all"} onClick={() => setPick("all")}><Icon name="sparkle" />All</button>
          {filters.map((f) => (
            <button key={f.id} type="button" aria-pressed={pick === f.id} onClick={() => setPick(f.id)}><Icon name={f.icon} />{f.label}</button>
          ))}
        </div>
      )}
      <ul className={limit === 8 ? "tgrid four" : "tgrid"}>
        {shown.map((e, i) => (
          <li key={e.d.n}>
            <TemplateCard d={e.d} price={e.price} freeAll={freeAll} saved={saved.includes(e.d.n)} onSave={toggle} onOpen={() => setPv({ list: picked, i })} />
          </li>
        ))}
      </ul>
      <TemplatePreview
        list={pv?.list ?? []}
        index={pv ? pv.i : null}
        onIndex={(i) => setPv((p) => (p ? { ...p, i } : p))}
        onClose={() => setPv(null)}
        freeAll={freeAll}
        dates={dates}
        saved={saved}
        onSave={toggle}
      />
    </>
  );
}
