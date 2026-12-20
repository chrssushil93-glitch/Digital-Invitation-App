"use client";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

/** A titled block of the Publish section (not form fields, so a section rather than a fieldset). */
function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="cs-group" aria-labelledby={id}>
      <h3 className="cs-gtitle" id={id}>{title}</h3>
      <div className="cs-gbody">{children}</div>
    </section>
  );
}

/**
 * Preview, saving and sharing. The share card, the replies and the delete panel are drawn on the server
 * (the same ones every invitation has) and handed in.
 */
export default function SectionPublish({ id, live, offline, share, replies, danger }: {
  id: string; live: boolean; offline: boolean; share?: ReactNode; replies?: ReactNode; danger?: ReactNode;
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
      </Block>
      {live ? share : !offline && (
        <Block id="cs-pb-t" title="Publish">
          <p className="cs-soon" role="note">Coming soon: publish from here, then share the link and its QR code with your guests.</p>
        </Block>
      )}
      {replies}
      {danger}
    </>
  );
}
