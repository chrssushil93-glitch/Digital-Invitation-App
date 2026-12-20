"use client";
import { useRef, useState, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import PayButton from "@/components/PayButton";
import { publishFree } from "@/app/studio/actions";

/** What publishing costs and whether this host may publish, worked out on the server. */
export type PublishInfo = { free: boolean; price: number; siteName: string; canPublish: boolean };

/** Why the last attempt to publish came back (the address's ?error=). */
const NOTICES: Record<string, string> = {
  price: "Publishing this invitation needs a payment now. Use the Pay button below.",
  hold: "Your account is on hold, so you cannot publish right now.",
  save: "It could not be published. Please try again.",
};

/** A titled block of the Publish section (not form fields, so a section rather than a fieldset). */
function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="cs-group" aria-labelledby={id}>
      <h3 className="cs-gtitle" id={id}>{title}</h3>
      <div className="cs-gbody">{children}</div>
    </section>
  );
}

/** Publishing without paying: the latest changes are saved first, then the server publishes it. */
function FreePublish({ id, ready }: { id: string; ready: () => Promise<string | null> }) {
  const form = useRef<HTMLFormElement>(null);
  const go = useRef(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  return (
    <form
      ref={form} action={publishFree} className="cs-pubform"
      onSubmit={(e) => {
        if (go.current) return;
        e.preventDefault();
        setBusy(true);
        setMsg("");
        void ready().then((stop) => {
          if (stop) {
            setBusy(false);
            setMsg(stop);
            return;
          }
          go.current = true;
          form.current?.requestSubmit();
        });
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn big" disabled={busy}>{busy ? "Publishing…" : "Publish now"}</button>
      <p role="status" aria-live="polite" className={msg ? "note err" : "note"}>{msg}</p>
    </form>
  );
}

/** Saves now rather than in a moment, and says so. */
function SaveNow({ ready, live }: { ready: () => Promise<string | null>; live: boolean }) {
  const [state, setState] = useState<{ busy: boolean; msg: string; bad: boolean }>({ busy: false, msg: "", bad: false });
  return (
    <div className="cs-savenow">
      <button type="button" className="btn ghost small" disabled={state.busy}
        onClick={async () => {
          setState({ busy: true, msg: "", bad: false });
          const stop = await ready();
          setState(stop ? { busy: false, msg: stop, bad: true } : { busy: false, msg: live ? "Saved. Guests see it now." : "Saved as a draft.", bad: false });
        }}>
        {state.busy ? "Saving…" : live ? "Save now" : "Save draft now"}
      </button>
      <span role="status" aria-live="polite" className={state.bad ? "note err" : "note"}>{state.msg}</span>
    </div>
  );
}

/**
 * Preview, saving, publishing and sharing. A draft publishes here (free, or through Razorpay); once live,
 * the share card with the link and its QR code takes its place. The share card, the replies and the delete
 * panel are drawn on the server (the same ones every invitation has) and handed in.
 */
export default function SectionPublish({ id, live, offline, share, replies, danger, pay, ready, blockers, fix, notice }: {
  id: string; live: boolean; offline: boolean; share?: ReactNode; replies?: ReactNode; danger?: ReactNode;
  pay: PublishInfo;
  /** Saves whatever is waiting; resolves to null when all is saved, or to why not. */
  ready: () => Promise<string | null>;
  /** What must be put right before it can be published, and the way to the section to do it. */
  blockers: string[]; fix: () => void;
  notice?: string;
}) {
  return (
    <>
      <Block id="cs-pv-t" title="Preview">
        <p className="cs-p">
          The preview is the experience as a guest gets it on a phone. Nothing in it is sent: replies, pins and photos stay on your
          screen.
        </p>
        <div className="row">
          <a className="btn ghost" href={`/preview/${id}`} target="_blank" rel="noopener">
            <ExternalLink aria-hidden="true" />Open the preview in a new tab
          </a>
        </div>
      </Block>
      <Block id="cs-sv-t" title="Saving">
        <p className="cs-p">
          Every change saves by itself a moment after you make it.{" "}
          {live ? "Guests see each change straight away." : offline ? "The invitation is offline, so guests cannot open it." : "Until you publish, only you can see it."}
        </p>
        <SaveNow ready={ready} live={live} />
      </Block>
      {live ? share : !offline && (
        <Block id="cs-pb-t" title="Publish">
          <p className="pubprice">
            <b>{pay.free ? "Free" : `₹${pay.price.toLocaleString("en-IN")}`}</b>
            <span>{pay.free ? "Publishing costs nothing right now." : "once, for this invitation"}</span>
          </p>
          <ul className="ticks">
            <li>One link for WhatsApp, SMS and email, and a QR code to print</li>
            <li>Replies with entry passes, and the wall to look after</li>
            <li>Change anything later; the link stays the same</li>
          </ul>
          {notice && NOTICES[notice] && <p className="note err" role="alert">{NOTICES[notice]}</p>}
          {!pay.canPublish ? (
            <p className="note">Your account is on hold, so you cannot publish right now.</p>
          ) : blockers.length ? (
            <div className="cs-blockers" role="status">
              <p>Before you publish:</p>
              <ul>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
              <button type="button" className="btn ghost small" onClick={fix}>Go to General</button>
            </div>
          ) : pay.free ? (
            <FreePublish id={id} ready={ready} />
          ) : (
            <PayButton inviteId={id} price={pay.price} siteName={pay.siteName} before={ready} />
          )}
        </Block>
      )}
      {replies}
      {danger}
    </>
  );
}
