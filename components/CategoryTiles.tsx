import Link from "next/link";
import { categories, categoryArt, categoryOf, type CategoryId, type Design } from "@/lib/designs";

/** One coloured tile per category, linking to its page. `offered` counts the designs shown in each. */
export default function CategoryTiles({
  offered, only, compact = false, headingLevel = 2,
}: {
  offered: Design[]; only?: CategoryId[]; compact?: boolean; headingLevel?: 2 | 3;
}) {
  const list = only ? categories.filter((c) => only.includes(c.id)) : categories;
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={compact ? "cattiles compact" : "cattiles"}>
      {list.map((c) => {
        const n = offered.filter((d) => categoryOf(d.c) === c.id).length;
        return (
          <Link key={c.id} className="cattile" href={`/categories/${c.id}`} style={{ "--ca": c.a, "--cb": c.b } as React.CSSProperties}>
            <span>
              <H>{c.name}</H>
              <p>{c.blurb}</p>
              <span className="count">{n} design{n === 1 ? "" : "s"}</span>
            </span>
            <span dangerouslySetInnerHTML={{ __html: categoryArt(c) }} />
          </Link>
        );
      })}
    </div>
  );
}
