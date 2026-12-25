import CardEditor from "@/components/CardEditor";
import Customise from "@/components/Customise";
import DraftKeeper from "@/components/DraftKeeper";
import EditorDock, { EditStateProvider } from "@/components/EditorDock";
import Wizard, { Step, StepBar, StepHead, WhenStep } from "@/components/Wizard";
import type { StepId } from "@/lib/steps";
import { DetailsStep, OccasionStep, PublishStep, TemplateStep } from "@/components/WizardSteps";
import { categoryOf, designBy } from "@/lib/designs";
import { EMPTY_DETAILS, type Details, type EventItem } from "@/lib/details";
import { priceMap, visibleDesigns, watermarkUrl, type SiteSettings } from "@/lib/settings";
import { autosaveDraft, saveAndPay, saveDraft } from "@/app/studio/actions";
import { asLang } from "@/lib/langs";

export type EditorValues = {
  id: string; n1: string; n2: string; occ: string; lang: string;
  date_text: string; time_text: string; venue: string; msg: string; design: string; font: string;
  /** The card's arrangement as JSON (lib/layout.ts), empty for the template's own. */
  layout?: string;
  /** Structured details and the functions (lib/details.ts). */
  details?: Details;
  events?: EventItem[];
  slug?: string;
};

/**
 * The invitation editor: five steps in one form. What is being celebrated and in which language; the
 * template; the details; the card itself (Customise); then the invitation as a guest meets it, and
 * publishing. Every step's fields stay in the form whichever step is in view, so saving from any step
 * saves everything, and the dock at the bottom moves between steps and saves.
 * Works without an account; saving asks the host to log in and keeps what they typed on this device.
 * Prices, the templates on offer, free publishing and the watermark come from the admin settings.
 */
export default function InviteEditor({
  v, settings, state = v.id ? "draft" : "new", paidAmount = null, restoreDraft = false, status, hint, canUpload = false,
  loginHref, view, step, autoPay = false, origin = "", resetKey = "editor",
}: {
  v: EditorValues; settings: SiteSettings;
  /** Where the invitation stands: not saved yet, a draft, live, or taken offline by the site team. */
  state?: "new" | "draft" | "published" | "suspended";
  paidAmount?: number | null; restoreDraft?: boolean;
  /** The server's message after a save (or a failed one). */
  status?: React.ReactNode;
  /** Shown in the dock until something happens. */
  hint?: React.ReactNode;
  /** Signed in and not on hold: may add photos. */
  canUpload?: boolean;
  /** For visitors who are not signed in: where to log in to add photos. */
  loginHref?: string;
  /** "edit" on a live invitation's edit view, so saving comes back to it. */
  view?: "edit";
  /** The step to open on. */
  step: StepId;
  /** Back from "Save & pay": open the payment straight away. */
  autoPay?: boolean;
  /** The site's address, for the guest link. */
  origin?: string;
  /** A new value starts the form again from `v` (after a restore from the history). */
  resetKey?: string;
}) {
  const lang = asLang(v.lang);
  const prices = priceMap(settings);
  const live = state === "published" || state === "suspended";
  // Designs of the invitation's own category come first.
  const mine = categoryOf(designBy(v.design).c);
  const offered = visibleDesigns(settings, v.design)
    .map((d, i) => ({ d, i, k: categoryOf(d.c) === mine ? 0 : 1 }))
    .sort((x, y) => x.k - y.k || x.i - y.i)
    .map((x) => x.d);
  // The Midnight Club is not a card: a new invitation may start one from its own form (the template step
  // links there), but the card editor never picks it, and an existing card cannot become one.
  const cards = offered.filter((d) => d.x !== "club");
  const freeAll = settings.paymentsMode === "free";
  const fid = "invform";

  return (
    <>
      <form key={resetKey} className="wizform" id={fid} action={saveDraft} noValidate>
        <input type="hidden" name="id" value={v.id} />
        {view && <input type="hidden" name="view" value={view} />}
        <input type="hidden" name="design" defaultValue={v.design} />
        <Wizard initial={step} published={live}>
          <CardEditor
            formId={fid}
            initialLang={lang}
            initial={{ n1: v.n1, n2: v.n2, occ: v.occ, date_text: v.date_text, time_text: v.time_text, venue: v.venue, msg: v.msg, design: v.design, font: v.font }}
            initialLayout={v.layout ?? ""}
            offered={cards.map((d) => ({ n: d.n, c: d.c }))}
            canUpload={canUpload}
            loginHref={loginHref}
          >
            {/* A draft saved once saves itself as the host works; a live one waits for Save. */}
            <EditStateProvider formId={fid} autosave={state === "draft" && v.id ? autosaveDraft : undefined} guardUnload={!!v.id}>
              <StepBar />

              <Step id="occasion">
                <StepHead id="occasion" title="What are you celebrating?" lead="The occasion sets the wording and the templates we suggest. You can change it later." />
                <OccasionStep occ={v.occ} lang={lang} />
              </Step>

              <Step id="template">
                <StepHead id="template" title="Pick a template" lead="Shown with your own words where they fit. Colours, wording and everything on the card can be changed afterwards." />
                <WhenStep id="template">
                  <TemplateStep offered={v.id ? cards : offered} prices={prices} freeAll={freeAll} paidAmount={paidAmount} published={live} />
                </WhenStep>
              </Step>

              <Step id="details">
                <StepHead id="details" title="The details" lead="What guests need to know. Only a name is needed to save; the rest can wait." />
                <DetailsStep
                  formId={fid}
                  values={{ n1: v.n1, n2: v.n2, date_text: v.date_text, time_text: v.time_text, venue: v.venue, msg: v.msg, font: v.font }}
                  details={v.details ?? EMPTY_DETAILS}
                  events={v.events ?? []}
                />
              </Step>

              <Step id="customise" className="wcustom">
                <StepHead id="customise" title="Make it yours" lead="Move, resize and add to the card. Pick anything on it to change it." />
                <Customise watermark={!live && settings.watermark} logo={watermarkUrl(settings)} />
              </Step>

              <Step id="publish">
                <StepHead id="publish" title={live ? "Preview and save" : "Preview and publish"} lead="Open it as a guest would, check what it says, then send it out." />
                <WhenStep id="publish">
                  <PublishStep
                    formId={fid} inviteId={v.id} slug={v.slug ?? ""} status={state} prices={prices} freeAll={freeAll}
                    siteName={settings.siteName} autoPay={autoPay} origin={origin}
                  />
                </WhenStep>
              </Step>

              <EditorDock
                formId={fid} prices={prices} freeAll={freeAll} published={live} draftSaved={state === "draft"}
                saveDraft={saveDraft} saveAndPay={saveAndPay} status={status} hint={hint}
                dirtyLabel={v.id ? "Unsaved changes" : "Not saved yet. Kept on this device."}
              />
            </EditStateProvider>
          </CardEditor>
        </Wizard>
      </form>
      <DraftKeeper formId={fid} restore={restoreDraft} track={!v.id} />
    </>
  );
}
