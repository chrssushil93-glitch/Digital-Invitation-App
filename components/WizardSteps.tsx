"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, ExternalLink, Lock, Palette } from "lucide-react";
import Icon, { CatMark } from "@/components/Icon";
import DesignArt from "@/components/DesignArt";
import InviteReveal from "@/components/InviteReveal";
import EventsEditor from "@/components/EventsEditor";
import FontPicker from "@/components/FontPicker";
import InviteCard from "@/components/InviteCard";
import PayButton from "@/components/PayButton";
import { useCardEditor } from "@/components/CardEditor";
import { useEditState } from "@/components/EditorDock";
import { useWizard } from "@/components/Wizard";
import { STEPS, type StepId } from "@/lib/steps";
import { G } from "@/lib/i18n";
import { occasionIcon } from "@/lib/icons";
import { LANGS as ALL_LANGS } from "@/lib/langs";
import { categories, categoryOf, catLabel, cats, sampleDates, sampleFor, type CategoryId, type Design, type Lang } from "@/lib/designs";
import {
  LIMITS, cleanEvents, formatDate, formatShortDate, formatTime, isMapUrl, isPhone, type Details, type EventItem,
} from "@/lib/details";

/** A field's current value in the editor's form. */
function fieldValue(formId: string, name: string): string {
  const form = document.getElementById(formId) as HTMLFormElement | null;
  return form ? String(new FormData(form).get(name) ?? "") : "";
}

// ================================================================ 1. occasion and language

/** English, Hindi and Marathi keep the words their tiles always had; the others come from the registry. */
const FIRST: Partial<Record<Lang, { name: string; line: string }>> = {
  en: { name: "English", line: "You are invited" },
  hi: { name: "हिन्दी", line: "सादर आमंत्रण" },
  mr: { name: "मराठी", line: "सस्नेह निमंत्रण" },
};
/** Each language as a tile: its name in itself, in English (for English itself, nothing), and a line in it. */
const LANG_OPTS = ALL_LANGS.map((l) => ({
  id: l.id, group: l.group, name: FIRST[l.id]?.name ?? l.own, en: l.id === "en" ? "" : l.name, line: FIRST[l.id]?.line ?? G[l.id].inv,
}));
const LANG_GROUPS = [{ id: "indian", name: "Indian languages" }, { id: "intl", name: "International" }] as const;

/**
 * What is being celebrated, as tiles under their category, and the invitation's language. Both are radio
 * groups in the form (occ, lang); the card editor follows them, switching the sample wording and the
 * template when the occasion moves to another category.
 */
export function OccasionStep({ occ, lang }: { occ: string; lang: Lang }) {
  const ed = useCardEditor();
  return (
    <div className="occstep">
      <fieldset className="occpick">
        <legend className="sr-only">Occasion</legend>
        {categories.map((c) => (
          <div key={c.id} className="occgroup" style={{ "--ca": c.a, "--cb": c.b } as CSSProperties}>
            <h3 className="occgh"><CatMark id={c.id} a={c.a} b={c.b} />{c.name}</h3>
            <div className="occgrid">
              {cats.filter((o) => o.g === c.id).map((o) => (
                <label key={o.id} className="occopt">
                  <input type="radio" name="occ" value={o.id} defaultChecked={o.id === occ} />
                  <span className="occico"><Icon name={occasionIcon(o.id)} /></span>
                  <span className="occtext">
                    <span className="occname">{o.en}</span>
                    {ed.lang !== "en" && <span className="occlocal" lang={ed.lang}>{catLabel(o.id, ed.lang)}</span>}
                  </span>
                  <Check className="occtick" aria-hidden="true" />
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <fieldset className="langpick">
        <legend><span className="h4">Language of the invitation</span></legend>
        <p className="note">The card&apos;s wording and the page your guests open follow this language. You can mix in English names.</p>
        {LANG_GROUPS.map((g) => (
          <div key={g.id} className="langgroup" role="group" aria-labelledby={`langg-${g.id}`}>
            <h3 className="langgh" id={`langg-${g.id}`}>{g.name}</h3>
            <div className="langgrid">
              {LANG_OPTS.filter((l) => l.group === g.id).map((l) => (
                <label key={l.id} className="langopt">
                  <input type="radio" name="lang" value={l.id} defaultChecked={l.id === lang} />
                  <span className="langname" lang={l.id}>{l.name}</span>
                  {l.en && <span className="langen">{l.en}</span>}
                  <span className="langline" lang={l.id}>{l.line}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
    </div>
  );
}

// ================================================================ 2. template

/**
 * The templates as a grid of real cards, with the host's own wording on them where it fits: on every
 * card once they have written their own, otherwise only on the templates of their occasion (the others
 * show their own sample, as picking one switches the occasion and its sample wording). Filter chips
 * narrow the grid to a category; the invitation's own comes first. A live invitation cannot move to a
 * template that costs more than was paid.
 */
export function TemplateStep({
  offered, prices, freeAll, paidAmount, published,
}: {
  offered: Design[]; prices: Record<string, number>; freeAll: boolean; paidAmount: number | null; published: boolean;
}) {
  const ed = useCardEditor();
  const cat = categoryOf(ed.inv.occ);
  const [filter, setFilter] = useState<CategoryId | "all">(cat);
  useEffect(() => setFilter(cat), [cat]);

  const sample = sampleFor(ed.inv.occ, ed.lang);
  const own = (["n1", "n2", "venue", "msg"] as const).some((k) => ed.inv[k] !== sample[k]);
  const list = offered.filter((d) => filter === "all" || categoryOf(d.c) === filter);
  const count = (c: CategoryId | "all") => (c === "all" ? offered.length : offered.filter((d) => categoryOf(d.c) === c).length);
  const label = (n: string) => (freeAll || prices[n] === 0 ? "Free" : `₹${(prices[n] ?? 0).toLocaleString("en-IN")}`);

  const pick = (n: string) => {
    ed.setField("design", n);
    // The occasion follows a template of another category, unless the host picked it (CardEditor listens for the change).
    const el = (document.getElementById(ed.formId) as HTMLFormElement | null)?.elements.namedItem("design");
    if (el instanceof HTMLInputElement) el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  return (
    <div className="tpstep">
      <div className="chips" role="group" aria-label="Show templates for">
        {[{ id: "all" as const, name: "All" }, ...categories].filter((c) => count(c.id) > 0).map((c) => (
          <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.name}<span className="count">{count(c.id)}</span>
          </button>
        ))}
      </div>
      <ul className="tpgrid">
        {list.map((d) => {
          const on = d.n === ed.inv.design;
          const locked = published && paidAmount != null && (prices[d.n] ?? 0) > paidAmount;
          const same = categoryOf(d.c) === cat;
          // The Midnight Club is an experience with its own dashboard: it starts from its own form.
          if (d.x === "club") {
            return (
              <li key={d.n}>
                <a className="tpcard tplink" href="/create/club" style={{ "--wa": d.a } as CSSProperties}>
                  <span className="tplwell"><DesignArt d={d} full lang={ed.lang} /></span>
                  <span className="tpinfo">
                    <span className="tpname">{d.n}</span>
                    <span className="tpmeta">
                      <span>Interactive experience</span>
                      <span className={label(d.n) === "Free" ? "tpprice free" : "tpprice"}>{label(d.n)}</span>
                    </span>
                  </span>
                </a>
              </li>
            );
          }
          return (
            <li key={d.n}>
              <button
                type="button" className="tpcard" aria-pressed={on} disabled={locked} onClick={() => pick(d.n)}
                title={locked ? "Costs more than you paid for this invitation" : undefined}
                style={{ "--wa": d.a } as CSSProperties}
              >
                <span className="tplwell">
                  <DesignArt d={d} full lang={ed.lang} inv={own || same ? { ...ed.inv, occ: same ? ed.inv.occ : d.c } : undefined} />
                  {on && <span className="tpon" aria-hidden="true"><Check /></span>}
                </span>
                <span className="tpinfo">
                  <span className="tpname">{d.n}</span>
                  <span className="tpmeta">
                    <span>{catLabel(d.c)}</span>
                    <span className={label(d.n) === "Free" ? "tpprice free" : "tpprice"}>
                      {locked && <Lock aria-label="Locked" />}{label(d.n)}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {published && paidAmount != null && (
        <p className="note tpnote"><Lock aria-hidden="true" /> Templates that cost more than you paid ({`₹${paidAmount.toLocaleString("en-IN")}`}) are locked for this invitation.</p>
      )}
    </div>
  );
}

// ================================================================ 3. details

/** Whether a line on the card is still what the editor wrote (empty, a sample, or the last automatic text). */
function replaceable(cur: string, auto: string, samples: string[]): boolean {
  return !cur.trim() || cur === auto || samples.includes(cur);
}

/**
 * Everything guests need to know, in the order they ask it: who, when, where, a few words, the functions,
 * and how to reply. The date and time are picked once; the card's own lines (date_text, time_text) are
 * written from them in the invitation's language, and stay the host's to reword. The card beside the form
 * (on wide screens) follows every keystroke.
 */
export function DetailsStep({ formId, values, details, events }: {
  formId: string;
  values: { n1: string; n2: string; date_text: string; time_text: string; venue: string; msg: string; font: string };
  details: Details;
  events: EventItem[];
}) {
  const ed = useCardEditor();
  const { go } = useWizard();
  const { nameMissing, clearName } = useEditState();
  const lang0 = useRef(ed.lang);
  const auto = useRef({ date: formatDate(details.date, ed.lang), time: formatTime(details.time, ed.lang) });
  const [offer, setOffer] = useState<{ date?: string; time?: string }>({});
  const [errs, setErrs] = useState<{ map?: string; phone?: string }>({});
  const setFieldRef = useRef(ed.setField);
  setFieldRef.current = ed.setField;

  // The automatic lines follow the language when it changes.
  useEffect(() => {
    const prev = lang0.current;
    lang0.current = ed.lang;
    if (prev === ed.lang) return;
    const d = fieldValue(formId, "d_date");
    const t = fieldValue(formId, "d_time");
    if (d && fieldValue(formId, "date_text") === formatDate(d, prev)) setFieldRef.current("date_text", formatDate(d, ed.lang));
    if (t && fieldValue(formId, "time_text") === formatTime(t, prev)) setFieldRef.current("time_text", formatTime(t, ed.lang));
    auto.current = { date: formatDate(d, ed.lang), time: formatTime(t, ed.lang) };
    setOffer({});
  }, [ed.lang, formId]);

  const onDate = (iso: string) => {
    const want = formatDate(iso, ed.lang);
    if (replaceable(fieldValue(formId, "date_text"), auto.current.date, Object.values(sampleDates()))) {
      ed.setField("date_text", want);
      setOffer((o) => ({ ...o, date: undefined }));
    } else setOffer((o) => ({ ...o, date: want || undefined }));
    auto.current.date = want;
  };
  const onTime = (hhmm: string) => {
    const want = formatTime(hhmm, ed.lang);
    const samples = ALL_LANGS.map((l) => sampleFor(ed.inv.occ, l.id).time_text);
    if (replaceable(fieldValue(formId, "time_text"), auto.current.time, samples)) {
      ed.setField("time_text", want);
      setOffer((o) => ({ ...o, time: undefined }));
    } else setOffer((o) => ({ ...o, time: want || undefined }));
    auto.current.time = want;
  };
  const checkMap = (v: string) => setErrs((e) => ({ ...e, map: v.trim() && !isMapUrl(v.trim()) ? "Paste a link from Google Maps, Apple Maps or another maps site." : undefined }));
  const checkPhone = (v: string) => setErrs((e) => ({ ...e, phone: v.trim() && !isPhone(v) ? "Use digits, with + and spaces if you like." : undefined }));

  return (
    <div className="dtstep">
      <div className="dtform">
        <section className="dtsec" aria-labelledby="dt-who">
          <h3 className="h4" id="dt-who">Who is celebrating</h3>
          <div className="fgrid">
            <div className="field">
              <label htmlFor="n1">Name</label>
              <input
                id="n1" name="n1" type="text" required maxLength={80} autoCapitalize="words" autoComplete="off" placeholder="e.g. Meera" defaultValue={values.n1}
                aria-invalid={nameMissing || undefined} aria-describedby={nameMissing ? "n1-err" : "n1-hint"} onInput={() => nameMissing && clearName()}
              />
              {nameMissing && <p className="fielderr" id="n1-err" role="alert">Add a name: it is the one thing every invitation needs.</p>}
            </div>
            <div className="field">
              <label htmlFor="n2">Second name <span className="opt">optional</span></label>
              <input id="n2" name="n2" type="text" maxLength={80} autoCapitalize="words" autoComplete="off" placeholder="e.g. Kabir" defaultValue={values.n2} />
            </div>
          </div>
          <p className="hint dthint" id="n1-hint">For a couple, both names. For a birthday or a family celebration, one is enough.</p>
          <FontPicker formId={formId} initialFont={values.font} initialLang={ed.lang} initialNames={values.n1 ? (values.n2 ? `${values.n1} & ${values.n2}` : values.n1) : ""} />
          <div className="field">
            <label htmlFor="d_hosts">Hosted by <span className="opt">optional</span></label>
            <input id="d_hosts" name="d_hosts" type="text" maxLength={LIMITS.hosts} placeholder="e.g. The Sharma and Kapoor families" defaultValue={details.hosts} />
          </div>
        </section>

        <section className="dtsec" aria-labelledby="dt-when">
          <h3 className="h4" id="dt-when">When</h3>
          <div className="fgrid">
            <div className="field">
              <label htmlFor="d_date">Date</label>
              <input id="d_date" name="d_date" type="date" min="2000-01-01" max="2100-12-31" defaultValue={details.date} onChange={(e) => onDate(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="d_time">Starts at</label>
              <input id="d_time" name="d_time" type="time" defaultValue={details.time} onChange={(e) => onTime(e.target.value)} />
            </div>
          </div>
          <div className="dtcardlines">
            <p className="dtlbl">On the card</p>
            <div className="fgrid">
              <div className="field">
                <label htmlFor="date_text" className="sr-only">Date, as written on the card</label>
                <input id="date_text" name="date_text" type="text" maxLength={60} placeholder="e.g. Sunday, 14 February 2027" defaultValue={values.date_text} />
                {offer.date && (
                  <button type="button" className="linkbtn" onClick={() => { ed.setField("date_text", offer.date!); setOffer((o) => ({ ...o, date: undefined })); }}>
                    Use “{offer.date}”
                  </button>
                )}
              </div>
              <div className="field">
                <label htmlFor="time_text" className="sr-only">Time, as written on the card</label>
                <input id="time_text" name="time_text" type="text" maxLength={40} placeholder="e.g. 7:30 PM onwards" defaultValue={values.time_text} />
                {offer.time && (
                  <button type="button" className="linkbtn" onClick={() => { ed.setField("time_text", offer.time!); setOffer((o) => ({ ...o, time: undefined })); }}>
                    Use “{offer.time}”
                  </button>
                )}
              </div>
            </div>
            <p className="hint">Written from the date and time you pick, in the invitation&apos;s language. Reword them as you like.</p>
          </div>
        </section>

        <section className="dtsec" aria-labelledby="dt-where">
          <h3 className="h4" id="dt-where">Where</h3>
          <div className="field">
            <label htmlFor="venue">Venue</label>
            <input id="venue" name="venue" type="text" maxLength={160} placeholder="Hall name, area, city" defaultValue={values.venue} />
          </div>
          <div className="fgrid">
            <div className="field">
              <label htmlFor="d_address">Full address <span className="opt">optional</span></label>
              <textarea id="d_address" name="d_address" rows={2} maxLength={LIMITS.address} defaultValue={details.address} />
            </div>
            <div className="field">
              <label htmlFor="d_map">Map link <span className="opt">optional</span></label>
              <input
                id="d_map" name="d_map" type="url" inputMode="url" maxLength={LIMITS.map} placeholder="https://maps.app.goo.gl/…" defaultValue={details.map}
                aria-invalid={!!errs.map || undefined} aria-describedby={errs.map ? "d_map-err" : "d_map-hint"}
                onBlur={(e) => checkMap(e.target.value)} onInput={(e) => errs.map && checkMap(e.currentTarget.value)}
              />
              {errs.map ? <p className="fielderr" id="d_map-err">{errs.map}</p>
                : <p className="hint" id="d_map-hint">From Google Maps or Apple Maps. Without one, guests get a map search for the venue.</p>}
            </div>
          </div>
        </section>

        <section className="dtsec" aria-labelledby="dt-words">
          <h3 className="h4" id="dt-words">A few words</h3>
          <div className="field">
            <label htmlFor="msg">Message to guests <span className="opt">optional</span></label>
            <textarea id="msg" name="msg" maxLength={500} rows={3} placeholder="With the blessings of our families…" defaultValue={values.msg} />
          </div>
          <div className="field">
            <label htmlFor="d_dress">Dress code <span className="opt">optional</span></label>
            <input id="d_dress" name="d_dress" type="text" maxLength={LIMITS.dress} placeholder="e.g. Indian festive" defaultValue={details.dress} />
          </div>
        </section>

        <section className="dtsec" aria-labelledby="dt-fns">
          <h3 className="h4" id="dt-fns">Functions <span className="opt">optional</span></h3>
          <p className="note dtlead">For a celebration over more than one event: each function with its own date, time and place. Guests see them in this order.</p>
          <EventsEditor initial={events} mainDate={() => fieldValue(formId, "d_date")} />
        </section>

        <section className="dtsec" aria-labelledby="dt-reply">
          <h3 className="h4" id="dt-reply">Replies</h3>
          <div className="fgrid">
            <div className="field">
              <label htmlFor="d_rsvp_by">Reply by <span className="opt">optional</span></label>
              <input id="d_rsvp_by" name="d_rsvp_by" type="date" min="2000-01-01" max="2100-12-31" defaultValue={details.rsvp_by} />
            </div>
            <div />
            <div className="field">
              <label htmlFor="d_contact_name">Who guests can call <span className="opt">optional</span></label>
              <input id="d_contact_name" name="d_contact_name" type="text" maxLength={LIMITS.contact_name} placeholder="e.g. Rohan (brother)" defaultValue={details.contact_name} />
            </div>
            <div className="field">
              <label htmlFor="d_contact_phone">Their phone number <span className="opt">optional</span></label>
              <input
                id="d_contact_phone" name="d_contact_phone" type="tel" inputMode="tel" autoComplete="off" maxLength={LIMITS.contact_phone} placeholder="+91 98765 43210"
                defaultValue={details.contact_phone} aria-invalid={!!errs.phone || undefined} aria-describedby={errs.phone ? "d_phone-err" : undefined}
                onBlur={(e) => checkPhone(e.target.value)} onInput={(e) => errs.phone && checkPhone(e.currentTarget.value)}
              />
              {errs.phone && <p className="fielderr" id="d_phone-err">{errs.phone}</p>}
            </div>
          </div>
        </section>
      </div>

      <aside className="dtside" aria-label="Your card as it is now">
        <div className="dtcard">
          <InviteCard inv={{ ...ed.inv, layout: ed.layout }} lang={ed.lang} />
        </div>
        <button type="button" className="btn ghost small" onClick={() => go("customise")}>
          <Palette aria-hidden="true" />Arrange the card
        </button>
      </aside>
    </div>
  );
}

// ================================================================ 5. preview and publish

type Snapshot = Record<string, string>;

/** The form's values while a step is in view, kept up to date as the host edits. */
function useSnapshot(formId: string): Snapshot {
  const [snap, setSnap] = useState<Snapshot>({});
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const read = () => {
      const out: Snapshot = {};
      new FormData(form).forEach((v, k) => {
        if (typeof v === "string" && k !== "layout") out[k] = v;
      });
      setSnap(out);
    };
    read();
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, [formId]);
  return snap;
}

const LANG_NAME: Record<Lang, string> = {
  ...(Object.fromEntries(ALL_LANGS.map((l) => [l.id, l.script === "latn" ? l.own : `${l.own} (${l.name})`])) as Record<Lang, string>),
  en: "English", hi: "हिन्दी (Hindi)", mr: "मराठी (Marathi)",
};

/**
 * The invitation as a guest first meets it (the door, then the card and its entrances), a list of what it
 * says with a way back to each step, and how to publish: the price, what guests get, and payment once the
 * invitation is saved (the dock's "Save & pay" saves first and comes back here with the payment open).
 */
export function PublishStep({
  formId, inviteId, slug, status, prices, freeAll, siteName, autoPay, origin,
}: {
  formId: string; inviteId: string; slug: string; status: "new" | "draft" | "published" | "suspended";
  prices: Record<string, number>; freeAll: boolean; siteName: string; autoPay: boolean; origin: string;
}) {
  const ed = useCardEditor();
  const { go } = useWizard();
  const { dirty } = useEditState();
  const s = useSnapshot(formId);
  const price = prices[ed.inv.design] ?? 0;
  const free = freeAll || price === 0;
  const events = cleanEvents(s.events ?? "", ed.lang);
  const names = [s.n1, s.n2].map((x) => x?.trim()).filter(Boolean).join(" & ");
  const when = [s.date_text, s.time_text].map((x) => x?.trim()).filter(Boolean).join(", ");
  const rows: { k: string; v: React.ReactNode; to: StepId; missing?: boolean }[] = [
    { k: "Names", v: names || "No name yet", to: "details", missing: !names },
    { k: "Occasion", v: `${catLabel(s.occ ?? ed.inv.occ)} · ${LANG_NAME[ed.lang]}`, to: "occasion" },
    { k: "Template", v: `${ed.inv.design} · ${free ? "Free" : `₹${price.toLocaleString("en-IN")}`}`, to: "template" },
    { k: "When", v: when || "Not on the card yet", to: "details", missing: !when },
    { k: "Where", v: s.venue?.trim() || "Not on the card yet", to: "details", missing: !s.venue?.trim() },
    {
      k: "Functions",
      v: events.length ? events.map((e) => e.name + (e.date ? ` (${formatShortDate(e.date, "en")})` : "")).join(", ") : "None, which is fine for a single event",
      to: "details",
    },
    { k: "Replies by", v: s.d_rsvp_by ? formatDate(s.d_rsvp_by, "en") : "No date set", to: "details" },
  ];
  const stepLabel = (id: StepId) => STEPS.find((x) => x.id === id)?.label ?? "";

  return (
    <div className="pubstep">
      <div className="pubstage">
        <div className="gstage pubguest" lang={ed.lang}>
          <InviteReveal key={ed.inv.design} design={ed.inv.design} hint={G[ed.lang].tap} replay>
            <InviteCard inv={{ ...ed.inv, layout: ed.layout }} lang={ed.lang} />
          </InviteReveal>
        </div>
        <p className="note pubcap">What a guest sees when they open your link.</p>
      </div>

      <div className="pubside">
        <section className="pubsum" aria-labelledby="pub-sum-h">
          <h3 className="h4" id="pub-sum-h">What your invitation says</h3>
          <dl className="sumlist">
            {rows.map((r) => (
              <div key={r.k} className={r.missing ? "sumrow missing" : "sumrow"}>
                <dt>{r.k}</dt>
                <dd>{r.v}</dd>
                <button type="button" className="linkbtn" onClick={() => go(r.to)} aria-label={`Change ${r.k.toLowerCase()} (${stepLabel(r.to)})`}>Change</button>
              </div>
            ))}
          </dl>
        </section>

        {status === "published" ? (
          <section className="pubbox live" aria-labelledby="pub-h">
            <h3 className="h4" id="pub-h">Your invitation is live</h3>
            <p className="note">Changes reach your guests as soon as you save them. The link stays the same.</p>
            <a className="btn ghost small" href={`${origin}/i/${slug}`} target="_blank" rel="noopener noreferrer">
              Open the guest page<ExternalLink aria-hidden="true" />
            </a>
          </section>
        ) : status === "suspended" ? (
          <section className="pubbox" aria-labelledby="pub-h">
            <h3 className="h4" id="pub-h">This invitation is offline</h3>
            <p className="note">The site team took it offline. You can still change it and save; guests cannot open it for now.</p>
          </section>
        ) : (
          <section className="pubbox" aria-labelledby="pub-h">
            <h3 className="h4" id="pub-h">Ready to send it?</h3>
            <p className="pubprice">
              <b>{free ? "Free" : `₹${price.toLocaleString("en-IN")}`}</b>
              <span>{free ? `Publishing ${ed.inv.design} costs nothing right now.` : `once, for this invitation · ${ed.inv.design}`}</span>
            </p>
            <ul className="ticks">
              <li>One link for WhatsApp, SMS and email</li>
              <li>Replies with head-counts, and who opened it</li>
              <li>Change the details any time; the link stays the same</li>
            </ul>
            {status === "draft" && !free && !dirty ? (
              <PayButton inviteId={inviteId} price={price} siteName={siteName} autoOpen={autoPay} />
            ) : (
              <p className="note pubnext">
                {free
                  ? "Use Save & publish below: the invitation is saved and your guest link is ready straight away."
                  : status === "draft"
                    ? "You have changes that are not saved yet. Save & pay below saves them first, then opens the payment."
                    : "Use Save & pay below: your invitation is saved first, then the secure payment opens."}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
