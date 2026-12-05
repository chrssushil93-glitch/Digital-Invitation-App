import { categories, cats } from "@/lib/designs";

/** The occasion <option>s of a <select>, grouped by category. */
export default function OccasionOptions() {
  return (
    <>
      {categories.map((c) => (
        <optgroup key={c.id} label={c.name}>
          {cats.filter((o) => o.g === c.id).map((o) => <option key={o.id} value={o.id}>{o.en}</option>)}
        </optgroup>
      ))}
    </>
  );
}
