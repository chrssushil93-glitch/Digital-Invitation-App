import DesignArt from "@/components/DesignArt";
import LivePreview from "@/components/LivePreview";
import CardEditor from "@/components/CardEditor";
import DraftKeeper from "@/components/DraftKeeper";
import SaveBar from "@/components/SaveBar";
import StripScroller from "@/components/StripScroller";
import { categoryOf, designBy } from "@/lib/designs";
import OccasionOptions from "@/components/OccasionOptions";
import FontPicker from "@/components/FontPicker";
import { priceMap, visibleDesigns, watermarkUrl, type SiteSettings } from "@/lib/settings";
import { saveAndPay, saveDraft } from "@/app/studio/actions";

export type EditorValues = {
  id: string; n1: string; n2: string; occ: string; lang: string;
  date_text: string; time_text: string; venue: string; msg: string; design: string; font: string;
  /** The card's arrangement as JSON (lib/layout.ts), empty for the template's own. */
  layout?: string;
};

/**
 * The invitation editor, laid out like a desk. Wide screens: the card on the left, with its arranging
 * tools beside it (both stay in view), and on the right what the invitation says: the template, the
 * names and font, when and where, and a message. Phones: the card, its tools, then the rest, stacked.
 * The save bar is docked at the bottom of the screen throughout.
 * Works without an account; saving asks the host to log in and keeps what they typed.
 * Prices, the templates on offer, free publishing and the watermark come from the admin settings.
 */
export default function InviteEditor({
  v, settings, published = false, paidAmount = null, restoreDraft = false, status, hint, canUpload = false, loginHref, view,
}: {
  v: EditorValues; settings: SiteSettings; published?: boolean; paidAmount?: number | null; restoreDraft?: boolean;
  /** The server's message after a save (or a failed one). */
  status?: React.ReactNode;
  /** Shown in the save bar until something happens. */
  hint?: React.ReactNode;
  /** Signed in and not on hold: may add photos. */
  canUpload?: boolean;
  /** For visitors who are not signed in: where to log in to add photos. */
  loginHref?: string;
  /** "edit" on a live invitation's edit view, so saving comes back to it. */
  view?: "edit";
}) {
  const lang = v.lang === "hi" || v.lang === "mr" ? v.lang : "en";
  const prices = priceMap(settings);
  // Designs of the invitation's own category come first in the strip.
  const mine = categoryOf(designBy(v.design).c);
  const offered = visibleDesigns(settings, v.design)
    .map((d, i) => ({ d, i, k: categoryOf(d.c) === mine ? 0 : 1 }))
    .sort((x, y) => x.k - y.k || x.i - y.i)
    .map((x) => x.d);
  const freeAll = settings.paymentsMode === "free";
  const locked = (p: number) => published && paidAmount != null && p > paidAmount;
  const label = (n: string) => (freeAll || prices[n] === 0 ? "Free" : `₹${prices[n].toLocaleString("en-IN")}`);
  return (
    <>
      <form className="editor" id="invform" action={saveDraft}>
        <input type="hidden" name="id" value={v.id} />
        {view && <input type="hidden" name="view" value={view} />}

        <CardEditor
          formId="invform"
          initialLang={lang}
          initial={{ n1: v.n1, n2: v.n2, occ: v.occ, date_text: v.date_text, time_text: v.time_text, venue: v.venue, msg: v.msg, design: v.design, font: v.font }}
          initialLayout={v.layout ?? ""}
          canUpload={canUpload}
          loginHref={loginHref}
        >
          <div className="edmain">
            <LivePreview watermark={!published && settings.watermark} logo={watermarkUrl(settings)} prices={prices} freeAll={freeAll} />

            <div className="edside">
              <section className="insp edtpl" aria-labelledby="tpl-h">
                <div className="insphead">
                  <h2 id="tpl-h">Template</h2>
                  <span className="note">{offered.length} designs</span>
                </div>
                <fieldset className="tpick">
                  <legend className="sr-only">Template</legend>
                  <StripScroller label="templates">
                    <div className="tstrip">
                      {offered.map((x) => (
                        <label key={x.n} className="topt" title={locked(prices[x.n]) ? "Costs more than you paid for this invitation" : undefined}>
                          <input type="radio" name="design" value={x.n} defaultChecked={x.n === v.design} disabled={locked(prices[x.n])} />
                          <DesignArt d={x} lang={lang} inv={v.n1 ? v : undefined} />
                          <span className="tname">{x.n}</span>
                          <span className="tprice">{locked(prices[x.n]) ? "🔒 " : ""}{label(x.n)}</span>
                        </label>
                      ))}
                    </div>
                  </StripScroller>
                </fieldset>
              </section>

              <section className="insp edfields" aria-labelledby="who-h">
                <div className="insphead"><h2 id="who-h">Who is celebrating</h2></div>
                <div className="fgrid">
                  <div className="field">
                    <label htmlFor="n1">Name</label>
                    <input id="n1" name="n1" type="text" required maxLength={80} autoCapitalize="words" placeholder="e.g. Meera" defaultValue={v.n1} />
                  </div>
                  <div className="field">
                    <label htmlFor="n2">Second name <span className="opt">optional</span></label>
                    <input id="n2" name="n2" type="text" maxLength={80} autoCapitalize="words" placeholder="e.g. Kabir" defaultValue={v.n2} />
                  </div>
                  <div className="field">
                    <label htmlFor="occ">Occasion</label>
                    <select id="occ" name="occ" defaultValue={v.occ}><OccasionOptions /></select>
                  </div>
                  <div className="field">
                    <label htmlFor="lang">Invitation language</label>
                    <select id="lang" name="lang" defaultValue={lang}>
                      <option value="en">English</option><option value="hi">हिन्दी (Hindi)</option><option value="mr">मराठी (Marathi)</option>
                    </select>
                  </div>
                </div>
                <FontPicker formId="invform" initialFont={v.font} initialLang={lang} initialNames={v.n1 ? (v.n2 ? `${v.n1} & ${v.n2}` : v.n1) : ""} />
              </section>

              <section className="insp" aria-labelledby="when-h">
                <div className="insphead"><h2 id="when-h">When and where</h2></div>
                <div className="fgrid">
                  <div className="field">
                    <label htmlFor="date_text">Date</label>
                    <input id="date_text" name="date_text" type="text" maxLength={60} placeholder="e.g. Sunday, 14 February 2027" defaultValue={v.date_text} />
                  </div>
                  <div className="field">
                    <label htmlFor="time_text">Time</label>
                    <input id="time_text" name="time_text" type="text" maxLength={40} placeholder="e.g. 7:30 PM onwards" defaultValue={v.time_text} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="venue">Venue</label>
                  <input id="venue" name="venue" type="text" maxLength={160} placeholder="Hall name, area, city" defaultValue={v.venue} />
                </div>
              </section>

              <section className="insp" aria-labelledby="msg-h">
                <div className="insphead"><h2 id="msg-h">A few words</h2></div>
                <div className="field">
                  <label htmlFor="msg">Message to guests <span className="opt">optional</span></label>
                  <textarea id="msg" name="msg" maxLength={500} rows={3} placeholder="With the blessings of our families…" defaultValue={v.msg} />
                </div>
              </section>
            </div>
          </div>

          <SaveBar
            formId="invform" prices={prices} freeAll={freeAll} published={published} saveDraft={saveDraft} saveAndPay={saveAndPay}
            status={status} hint={hint} dirtyLabel={v.id ? "Unsaved changes" : "Not saved yet. Kept on this device."}
          />
        </CardEditor>
      </form>
      <DraftKeeper formId="invform" restore={restoreDraft} track={!v.id} />
    </>
  );
}
