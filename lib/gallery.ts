import { categories, cats, type CategoryId } from "@/lib/designs";

/** The template gallery's filters, kept in the address so a filtered gallery can be shared. */
export type Sort = "featured" | "low" | "high" | "name";
export type View = "all" | "saved" | "recent";
export type GalleryState = { c: "all" | CategoryId; o: string; q: string; sort: Sort; view: View };

export const SORTS: { id: Sort; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
  { id: "name", label: "Name: A to Z" },
];

/** Read the gallery's state from the address (?c=wedding&o=haldi&q=rose&sort=low&view=saved). */
export function galleryState(p: Record<string, string | string[] | undefined>): GalleryState {
  const one = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  const c = categories.some((x) => x.id === one("c")) ? (one("c") as CategoryId) : "all";
  const o = c !== "all" && cats.some((x) => x.id === one("o") && x.g === c) ? one("o") : "";
  const sort = SORTS.some((s) => s.id === one("sort")) ? (one("sort") as Sort) : "featured";
  const view = one("view") === "saved" || one("view") === "recent" ? (one("view") as View) : "all";
  return { c, o, q: one("q").slice(0, 60), sort, view };
}
