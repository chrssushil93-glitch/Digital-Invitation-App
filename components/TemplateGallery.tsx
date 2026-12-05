"use client";
import { useEffect, useMemo, useState } from "react";
import { Heart, History, X } from "lucide-react";
import Icon from "@/components/Icon";
import { EmptyArtwork } from "@/components/EmptyState";
import TemplateCard from "@/components/TemplateCard";
import TemplatePreview, { type TplEntry } from "@/components/TemplatePreview";
import { categories, categoryOf, cats, designs, type CategoryId, type Lang } from "@/lib/designs";
import { CATEGORY_ICON, occasionIcon } from "@/lib/icons";
import { SORTS, type GalleryState, type Sort } from "@/lib/gallery";
import { useRecent, useSaved } from "@/lib/saved";

const EVERY: Record<CategoryId, string> = {
  wedding: "All wedding functions", birthday: "All birthdays", anniversary: "All anniversaries", party: "All parties", festival: "All festivals",
};

const norm = (s: string) => s.toLocaleLowerCase("en-IN").normalize("NFC");

/** Every word typed must appear in the name, the occasion (in any language) or the category. */
function matches(e: TplEntry, q: string): boolean {
  const occ = cats.find((x) => x.id === e.d.c);
  const cat = categories.find((x) => x.id === categoryOf(e.d.c));
  const hay = norm([e.d.n, occ?.en, occ?.hi, occ?.mr, cat?.name].filter(Boolean).join(" "));
  return norm(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

/**
 * The full template gallery (/templates): search, occasion filters, sort, and the templates saved or
 * recently opened on this device. The address keeps the filters, so a filtered gallery can be shared.
 * A card opens the preview; the preview's "Use this design" opens the editor.
 */
export default function TemplateGallery({
  items, freeAll, dates, initial,
}: {
  items: { n: string; price: number }[]; freeAll: boolean; dates: Record<Lang, string>; initial: GalleryState;
}) {
  const all = useMemo<TplEntry[]>(
    () => items.flatMap((i) => {
      const d = designs.find((x) => x.n === i.n);
      return d ? [{ d, price: i.price }] : [];
    }),
    [items],
  );
  const [st, setSt] = useState<GalleryState>(initial);
  const { saved, toggle } = useSaved();
  const { recent, push, clear } = useRecent();
  const [pv, setPv] = useState<{ list: TplEntry[]; i: number } | null>(null);
  const set = (patch: Partial<GalleryState>) => setSt((s) => ({ ...s, ...patch }));

  // The address follows the filters (without adding history entries).
  useEffect(() => {
    const p = new URLSearchParams();
    if (st.c !== "all") p.set("c", st.c);
    if (st.o) p.set("o", st.o);
    if (st.q.trim()) p.set("q", st.q.trim());
    if (st.sort !== "featured") p.set("sort", st.sort);
    if (st.view !== "all") p.set("view", st.view);
    const qs = p.toString();
    const url = window.location.pathname + (qs ? `?${qs}` : "");
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, "", url);
  }, [st]);

  // Opening a preview counts as viewing that template.
  const viewing = pv ? pv.list[pv.i]?.d.n : undefined;
  useEffect(() => {
    if (viewing) push(viewing);
  }, [viewing, push]);

  const byName = useMemo(() => new Map(all.map((e) => [e.d.n, e])), [all]);
  const pool = useMemo(() => {
    if (st.view === "saved") return saved.flatMap((n) => byName.get(n) ?? []);
    if (st.view === "recent") return recent.flatMap((n) => byName.get(n) ?? []);
    return all;
  }, [st.view, saved, recent, all, byName]);
  const searched = useMemo(() => (st.q.trim() ? pool.filter((e) => matches(e, st.q)) : pool), [pool, st.q]);
  const countIn = (c: CategoryId) => searched.filter((e) => categoryOf(e.d.c) === c).length;
  const inCat = st.c === "all" ? searched : searched.filter((e) => categoryOf(e.d.c) === st.c);
  const occasions = st.c === "all" ? [] : cats.filter((o) => o.g === st.c && inCat.some((e) => e.d.c === o.id));
  const shown = useMemo(() => {
    const list = st.o ? inCat.filter((e) => e.d.c === st.o) : inCat;
    const sorted = [...list];
    if (st.sort === "low") sorted.sort((a, b) => a.price - b.price);
    if (st.sort === "high") sorted.sort((a, b) => b.price - a.price);
    if (st.sort === "name") sorted.sort((a, b) => a.d.n.localeCompare(b.d.n, "en"));
    return sorted;
  }, [inCat, st.o, st.sort]);

  const savedCount = saved.filter((n) => byName.has(n)).length;
  const recentCount = recent.filter((n) => byName.has(n)).length;
  const catName = st.c === "all" ? "" : categories.find((x) => x.id === st.c)?.name.toLowerCase() ?? "";
  const occName = st.o ? cats.find((x) => x.id === st.o)?.en ?? "" : "";
  const what = `${shown.length} ${occName ? occName.toLowerCase() + " " : catName ? catName + " " : ""}template${shown.length === 1 ? "" : "s"}`;

  return (
    <div className="gallery">
      <div className="gtools">
        <div className="gtoolrow">
          <label className="search gsearch">
            <span className="sr-only">Search templates</span>
            <input
              type="search"
              value={st.q}
              onChange={(e) => set({ q: e.target.value.slice(0, 60) })}
              placeholder="Search: Haldi, Diwali, Lotus…"
              enterKeyHint="search"
              autoComplete="off"
            />
          </label>
          <div className="gviews" role="group" aria-label="Show">
            <button type="button" className="chip" aria-pressed={st.view === "saved"} onClick={() => set({ view: st.view === "saved" ? "all" : "saved" })}>
              <Heart aria-hidden="true" /><span className="vlabel">Saved</span>{savedCount > 0 && <span className="chipcount tnum">{savedCount}</span>}
            </button>
            <button type="button" className="chip" aria-pressed={st.view === "recent"} onClick={() => set({ view: st.view === "recent" ? "all" : "recent" })}>
              <History aria-hidden="true" /><span className="vlabel">Recent</span>{recentCount > 0 && <span className="chipcount tnum">{recentCount}</span>}
            </button>
          </div>
        </div>

        <div className="chips" role="group" aria-label="Occasion">
          <button type="button" aria-pressed={st.c === "all"} onClick={() => set({ c: "all", o: "" })}>
            <Icon name="sparkle" />All<span className="chipcount tnum">{searched.length}</span>
          </button>
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={st.c === c.id} onClick={() => set({ c: st.c === c.id ? "all" : c.id, o: "" })}>
              <Icon name={CATEGORY_ICON[c.id]} />{c.name}<span className="chipcount tnum">{countIn(c.id)}</span>
            </button>
          ))}
        </div>

        {occasions.length > 1 && (
          <div className="chips sub" role="group" aria-label={`Kind of ${catName}`}>
            <button type="button" aria-pressed={!st.o} onClick={() => set({ o: "" })}>{EVERY[st.c as CategoryId]}</button>
            {occasions.map((o) => (
              <button key={o.id} type="button" aria-pressed={st.o === o.id} onClick={() => set({ o: st.o === o.id ? "" : o.id })}>
                <Icon name={occasionIcon(o.id)} />{o.en}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="gresult">
        <p className="gcount" aria-live="polite">
          <b>{what}</b>
          {st.view === "saved" && " saved on this device"}
          {st.view === "recent" && " you opened recently"}
          {st.q.trim() && <> for “{st.q.trim()}”</>}
        </p>
        <div className="gresultacts">
          {st.view === "recent" && recentCount > 0 && (
            <button type="button" className="linkbtn" onClick={() => { clear(); set({ view: "all" }); }}>Clear history</button>
          )}
          <label className="gsort">
            <span>Sort</span>
            <select value={st.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
              {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      {shown.length ? (
        <ul className="tgrid">
          {shown.map((e, i) => (
            <li key={e.d.n}>
              <TemplateCard d={e.d} price={e.price} freeAll={freeAll} saved={saved.includes(e.d.n)} onSave={toggle} onOpen={() => setPv({ list: shown, i })} />
            </li>
          ))}
        </ul>
      ) : (
        <GalleryEmpty st={st} onReset={() => setSt({ c: "all", o: "", q: "", sort: st.sort, view: "all" })} onClearSearch={() => set({ q: "" })} />
      )}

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
    </div>
  );
}

function GalleryEmpty({ st, onReset, onClearSearch }: { st: GalleryState; onReset: () => void; onClearSearch: () => void }) {
  const q = st.q.trim();
  let art: "heart" | "search" = "search";
  let title = "Nothing here for these filters";
  let body = "Try another occasion, or show every template.";
  if (st.view === "saved" && !q) {
    art = "heart";
    title = "Nothing saved yet";
    body = "Tap the heart on any template to keep it here while you decide. Saved templates stay on this device.";
  } else if (st.view === "recent" && !q) {
    title = "No templates opened yet";
    body = "Templates you preview show up here, so you can find your way back to them.";
  } else if (q) {
    title = `No templates match “${q}”`;
    body = "Try a template name like Lotus, or an occasion like Haldi, Birthday or Diwali.";
  }
  return (
    <div className="empty">
      <EmptyArtwork art={art} />
      <h2 className="h3">{title}</h2>
      <p className="note">{body}</p>
      <div className="row center">
        {q && <button type="button" className="btn" onClick={onClearSearch}><X aria-hidden="true" />Clear search</button>}
        <button type="button" className={q ? "btn ghost" : "btn"} onClick={onReset}>Show every template</button>
      </div>
    </div>
  );
}
