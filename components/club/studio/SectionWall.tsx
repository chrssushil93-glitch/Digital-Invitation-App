"use client";
import { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, RotateCw, Trash2 } from "lucide-react";
import { LIM, type Exp } from "@/lib/club";
import { postText, type Post } from "@/lib/clubwall";
import { moderate, wallPosts, type ModPost } from "@/app/studio/club-actions";
import { Choice, Group, Switch, Text } from "./fields";
import { part, type Edit } from "./edit";

type Filter = ModPost["status"];
const FILTERS: { v: Filter; label: string; empty: string }[] = [
  { v: "pending", label: "Waiting", empty: "Nothing is waiting for you." },
  { v: "live", label: "On the wall", empty: "Nothing is on the wall yet." },
  { v: "hidden", label: "Hidden", empty: "Nothing is hidden." },
];

const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

/** The Midnight Wall: on or off, its words, who may pin and what waits for the host, and the pins themselves. */
export default function SectionWall({ edit, id, live }: { edit: Edit; id: string; live: boolean }) {
  const w = part(edit, "wall");
  const wall = edit.exp.wall;
  const showWall = () => edit.show({ scene: "wall" });
  return (
    <>
      <Group title="The wall" onEnter={showWall}>
        <Switch label="Show the wall" checked={wall.on} onChange={(v) => { w("on", v); edit.show({ scene: v ? "wall" : "midway" }); }}
          hint="Guests pin their fortunes, prizes and wishes to it, and see everyone else’s." />
        <Text label="Wall title" value={wall.title} max={LIM.title} def="The Midnight Wall" onChange={(v) => w("title", v)} />
        <Text label="Line under the title" value={wall.sub} max={LIM.short} def="Everyone’s 2027 vibe" onChange={(v) => w("sub", v)} />
        <Switch label="Guests can add photos" checked={wall.photos} onChange={(v) => w("photos", v)} hint="A photo can go with each pin." />
        <Choice label="What waits for you" value={wall.approve} onChange={(v) => w("approve", v)}
          options={[{ v: "photos", label: "Photos only" }, { v: "all", label: "Everything" }]}
          hint={wall.approve === "all"
            ? "Every pin waits below until you approve it. Its poster sees it meanwhile."
            : "Words go up at once (the wall filters rude words and links). Pins with photos wait below for you."} />
        <Choice label="Who can see it" value={wall.who} onChange={(v) => w("who", v)}
          options={[{ v: "all", label: "Everyone with the link" }, { v: "guests", label: "Guests who said yes" }]}
          hint={wall.who === "guests" ? "Others see that the wall is for guests, and can reply to join." : undefined} />
      </Group>
      <Moderation id={id} live={live} exp={edit.exp} />
    </>
  );
}

/** The pins, by where they stand: waiting for the host, on the wall, or hidden. */
function Moderation({ id, live, exp }: { id: string; live: boolean; exp: Exp }) {
  const [posts, setPosts] = useState<ModPost[] | null>(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState<Filter>("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await wallPosts(id);
      if (r.ok) {
        setPosts(r.posts);
        setErr("");
      } else setErr(r.error);
    } catch {
      setErr("Could not load the wall. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (p: ModPost, action: "live" | "hidden" | "delete") => {
    if (action === "delete" && !window.confirm(`Delete ${p.name}’s pin${p.photo ? " and its photo" : ""}? This cannot be undone.`)) return;
    setBusy(p.id);
    setErr("");
    try {
      const r = await moderate(id, p.id, action);
      if (!r.ok) setErr(r.error ?? "Could not change that pin.");
      else setPosts((cur) => (cur ?? []).flatMap((x) => (x.id !== p.id ? [x] : action === "delete" ? [] : [{ ...x, status: action }])));
    } catch {
      setErr("Could not change that pin. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const count = (f: Filter) => (posts ?? []).filter((p) => p.status === f).length;
  const shown = (posts ?? []).filter((p) => p.status === filter);
  const empty = FILTERS.find((f) => f.v === filter)!.empty;

  return (
    <section className="cs-group cs-mod" aria-labelledby="cs-mod-t">
      <div className="cs-modhead">
        <h3 className="cs-gtitle" id="cs-mod-t">Pins</h3>
        <button type="button" className="btn quiet small" onClick={() => void load()} disabled={loading}>
          <RotateCw aria-hidden="true" />{loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      {!live && <p className="cs-glead">Guests can pin once the invitation is published.</p>}
      <div className="cs-filters">
        {FILTERS.map((f) => (
          <button key={f.v} type="button" className="cs-filter" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)}>
            {f.label} <span className="cs-n">({posts ? count(f.v) : "…"})</span>
          </button>
        ))}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {posts && !shown.length && <p className="cs-empty">{empty}</p>}
      {shown.length > 0 && (
        <ul className="cs-posts">
          {shown.map((p) => (
            <li key={p.id} className="cs-post" data-id={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.photo && <img src={p.photo} alt={`Photo from ${p.name}`} loading="lazy" />}
              <div className="cs-pbody">
                <p className="cs-who"><b>{p.name}</b> <span className="cs-pwhen">{when(p.at)}</span></p>
                <p className="cs-ptext">{postText({ ...p, status: "live", mine: false } as Post, exp)}</p>
                <div className="cs-pact">
                  {p.status !== "live" && (
                    <button type="button" className="btn small" disabled={busy === p.id} onClick={() => void act(p, "live")}>
                      <Check aria-hidden="true" />Approve
                    </button>
                  )}
                  {p.status !== "hidden" && (
                    <button type="button" className="btn ghost small" disabled={busy === p.id} onClick={() => void act(p, "hidden")}>
                      <EyeOff aria-hidden="true" />Hide
                    </button>
                  )}
                  <button type="button" className="btn quiet small cs-del" disabled={busy === p.id} onClick={() => void act(p, "delete")}>
                    <Trash2 aria-hidden="true" />Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
