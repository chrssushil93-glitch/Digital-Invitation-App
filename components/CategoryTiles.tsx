import Link from "next/link";
import Icon, { CatMark } from "@/components/Icon";
import { categories, categoryOf, type CategoryId, type Design } from "@/lib/designs";

/**
 * One tile per category, with its seal, linking to the category's page. `offered` counts the designs shown in each.
 * Tablets and computers show coloured tiles. On phones, `phone="row"` turns them into one row of round icons
 * (like an app's category bar) and `phone="list"` into full-width rows with the description.
 */
export default function CategoryTiles({
  offered, only, compact = false, headingLevel = 2, phone = "list",
}: {
  offered: Design[]; only?: CategoryId[]; compact?: boolean; headingLevel?: 2 | 3 | "none"; phone?: "row" | "list";
}) {
  const list = only ? categories.filter((c) => only.includes(c.id)) : categories;
  // "none": the names are plain labels (a row of links under the page's title, not a section of its own).
  const H = headingLevel === 2 ? "h2" : headingLevel === 3 ? "h3" : "span";
  return (
    <div className={`cattiles ph-${phone}${compact ? " compact" : ""}`} data-n={list.length} style={{ "--n": list.length } as React.CSSProperties}>
      {list.map((c) => {
        const n = offered.filter((d) => categoryOf(d.c) === c.id).length;
        return (
          <Link key={c.id} className="cattile" href={`/categories/${c.id}`} style={{ "--ca": c.a, "--cb": c.b } as React.CSSProperties}>
            <CatMark id={c.id} a={c.a} b={c.b} />
            <span className="cattext">
              <H className="catname">{c.name}</H>
              <p>{c.blurb}</p>
              <span className="count">{n} design{n === 1 ? "" : "s"}</span>
            </span>
            <Icon name="chevron" className="chev" />
          </Link>
        );
      })}
    </div>
  );
}
