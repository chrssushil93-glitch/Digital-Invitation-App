import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bell, ChevronRight, Copy, Download, Heart, House, LayoutTemplate, Mail, Plus, Search, Share2, Upload, UsersRound } from "lucide-react";
import DesignArt from "@/components/DesignArt";
import { BrandIcon, FullLogo, StackedLogo } from "@/components/BrandMarks";
import { BusyDemo, OverlayDemos, RangeDemo, StepperDemo } from "@/components/DesignDemos";
import EmptyState, { EmptyArtwork, type EmptyArt } from "@/components/EmptyState";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { designBy } from "@/lib/designs";
import "./design.css";

export const metadata: Metadata = {
  title: "Design system",
  description: "Nimantran Studio's design language: logo, colour, type, spacing, components and states.",
  robots: { index: false },
};

type Swatch = { token: string; name: string; light: string; dark: string; use: string; ratio?: string };

/** The brand sheet's four colours, for screen and for print. */
const BRAND_COLOURS = [
  { name: "Ink", hex: "#171411", cmyk: "C30 M35 Y40 K95", use: "Type on ivory; the footer, the intro and dark mode" },
  { name: "Ivory", hex: "#F5F0E6", cmyk: "C4 M5 Y11 K0", use: "The page; type on ink and maroon" },
  { name: "Maroon", hex: "#8C1F1D", cmyk: "C28 M98 Y93 K32", use: "What can be pressed; the logo on ivory" },
  { name: "Gold", hex: "#D4AF72", cmyk: "C15 M30 Y60 K5", use: "The logo on ink and maroon; ornament" },
];

const COLOURS: { group: string; note: string; items: Swatch[] }[] = [
  {
    group: "Paper",
    note: "Ivory, the brand's paper. Warm neutrals, never grey.",
    items: [
      { token: "--bg", name: "Ivory", light: "#F5F0E6", dark: "#171411", use: "Page background" },
      { token: "--bg-2", name: "Well", light: "#EDE6D9", dark: "#110E0C", use: "Wells, canvas, secondary sections" },
      { token: "--surface", name: "Card", light: "#FFFCF7", dark: "#221D19", use: "Cards, inputs, sheets" },
      { token: "--line", name: "Hairline", light: "#E2D9C9", dark: "#352E28", use: "Dividers, card borders" },
      { token: "--line-2", name: "Rule", light: "#CFC3AE", dark: "#4A4038", use: "Input borders" },
    ],
  },
  {
    group: "Ink",
    note: "Text. Every pair meets WCAG AA on the page background.",
    items: [
      { token: "--fg", name: "Ink", light: "#171411", dark: "#F5F0E6", use: "Headings and body", ratio: "16.2 : 1" },
      { token: "--fg-2", name: "Soft ink", light: "#3E3631", dark: "#DCD3C5", use: "Strong secondary text", ratio: "10.4 : 1" },
      { token: "--muted", name: "Pencil", light: "#675D54", dark: "#B4AA9C", use: "Secondary text, labels", ratio: "5.7 : 1" },
      { token: "--faint", name: "Graphite", light: "#8A7F74", dark: "#8F857A", use: "Icons and large text only", ratio: "3.4 : 1" },
    ],
  },
  {
    group: "Maroon and gold",
    note: "Maroon marks what can be pressed. Gold is ornament on ivory, and the type colour on ink and maroon: gold on ivory is too pale to read.",
    items: [
      { token: "--brand", name: "Maroon", light: "#8C1F1D", dark: "#9B2522", use: "Primary buttons, the seal" },
      { token: "--on-brand", name: "Ivory on maroon", light: "#F5F0E6", dark: "#F5F0E6", use: "Type on maroon", ratio: "7.9 : 1" },
      { token: "--action", name: "Action", light: "#8C1F1D", dark: "#D4AF72", use: "Links, selected text, focus", ratio: "7.9 : 1" },
      { token: "--accent", name: "Gold", light: "#D4AF72", dark: "#D4AF72", use: "Rules, lozenges, ornament" },
      { token: "--accent-text", name: "Old gold", light: "#74582F", dark: "#D4AF72", use: "Gold you can read on ivory", ratio: "5.8 : 1" },
      { token: "--dark", name: "Ink card", light: "#171411", dark: "#0F0C0A", use: "Footer, premium cards, the intro" },
    ],
  },
  {
    group: "Status",
    note: "Always with a word or an icon, never colour alone.",
    items: [
      { token: "--ok", name: "Coming", light: "#2F6E4E", dark: "#6CC294", use: "Live, accepted, saved", ratio: "5.3 : 1" },
      { token: "--warn", name: "Maybe", light: "#8A5A0E", dark: "#E3AE5A", use: "Pending, needs attention", ratio: "5.2 : 1" },
      { token: "--bad", name: "Can’t come", light: "#A93B2C", dark: "#EC8C7C", use: "Declined, errors, delete", ratio: "5.5 : 1" },
      { token: "--info", name: "Note", light: "#3D5F86", dark: "#8DB2DA", use: "Tips and information", ratio: "5.8 : 1" },
    ],
  },
];

const TYPE = [
  { cls: "t-display", label: "Display", spec: "Playfair Display 400 · 42–84px · −2.5%", sample: "Create. Invite. Celebrate." },
  { cls: "t-h1", label: "Heading 1", spec: "Playfair Display 400 · 34–56px · −1.8%", sample: "Meera & Kabir are getting married" },
  { cls: "t-h2", label: "Heading 2", spec: "Playfair Display 400 · 27–40px", sample: "Five functions, one link" },
  { cls: "t-h3", label: "Heading 3", spec: "Playfair Display 400 · 21–26px", sample: "Sangeet at Fateh Garh" },
  { cls: "t-h4", label: "Heading 4", spec: "Montserrat 600 · 17px", sample: "Reply by 20 January" },
  { cls: "t-lead", label: "Lead", spec: "Montserrat 400 · 17–20px · pencil", sample: "Pick a design, add your names and date, and share one link on WhatsApp." },
  { cls: "t-body", label: "Body", spec: "Montserrat 400 · 16px / 1.6", sample: "Guests reply with a tap and you see who has opened it. No app or sign-up for guests." },
  { cls: "t-note", label: "Note", spec: "Montserrat 400 · 14px · pencil", sample: "Drafts are private. Publish one to get a link for your guests." },
  { cls: "t-meta", label: "Meta", spec: "Montserrat 400 · 13px · pencil", sample: "Wedding · Saturday, 14 February 2027" },
];

const SPACE = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128];
const RADII = [["--r-1", "6px", "Tags, small controls"], ["--r-2", "10px", "Menu items"], ["--r-3", "14px", "Popovers, callouts"], ["--r-4", "20px", "Cards and panels"], ["--r-5", "28px", "Sheets, dialogs"], ["--r-pill", "999px", "Buttons, chips"]];
const SHADOWS = [["--sh-xs", "Resting card"], ["--sh-sm", "Raised control"], ["--sh-md", "Hover"], ["--sh-lg", "Menus"], ["--sh-xl", "Dialogs, sheets"], ["--sh-paper", "An invitation on the table"]];
const MOTION = [["--t-fast", "120ms", "Presses, hovers"], ["--t-base", "200ms", "Most changes"], ["--t-slow", "320ms", "Sheets, dialogs"], ["--t-slower", "560ms", "Reveals"]];
const ARTS: EmptyArt[] = ["envelope", "door", "pen", "guests", "search", "calendar", "heart", "chart"];

const SECTIONS = [
  ["principles", "Principles"], ["logo", "Logo"], ["colour", "Colour"], ["type", "Type"], ["space", "Space and shape"], ["buttons", "Buttons"], ["forms", "Forms"],
  ["labels", "Labels"], ["cards", "Cards"], ["navigation", "Navigation"], ["feedback", "Feedback"], ["empty", "Empty states"], ["motion", "Motion"],
];

export default function DesignSystem() {
  return (
    <div className="wrap wide">
      <SiteHeader />
      <main id="main" className="ds">
        <header className="dshero">
          <p className="eyebrow">Nimantran Studio design system</p>
          <h1 className="display">Paper, ink and a little gold</h1>
          <p className="lead">
            Ivory paper, ink type, maroon for what you press and gold for the logo and its ornament. The invitations carry the colour; the interface stays
            out of their way, and every screen, state and message speaks the same language.
          </p>
        </header>

        <nav className="dstoc" aria-label="On this page">
          {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>

        <section id="principles" className="dssec">
          <h2>Principles</h2>
          <ol className="dsprinciples">
            <li><b>The invitation is the hero.</b><span>Templates and the editor get the colour, the motion and the space. Chrome is neutral paper and ink.</span></li>
            <li><b>Maroon means press.</b><span>One primary action per view, in maroon with ivory type. Gold is ornament on ivory, and type on ink and maroon.</span></li>
            <li><b>Editorial type.</b><span>Playfair Display for anything a person would read aloud, Montserrat for everything they operate, Poppins for Hindi and Marathi.</span></li>
            <li><b>Every state is designed.</b><span>Empty, loading, error, success and offline each have a drawing, a sentence and a next step.</span></li>
            <li><b>Motion answers people.</b><span>Things move when someone acts: a sheet rises, a card lifts, a toast confirms. One orchestrated moment per page at most.</span></li>
            <li><b>Phones first, desktops generous.</b><span>Bottom tab bar and sheets on phones; a roomy, two-pane studio on wide screens.</span></li>
          </ol>
        </section>

        <section id="logo" className="dssec">
          <h2>Logo</h2>
          <p className="note measure">
            The dove symbol is an N whose left stroke is a dove carrying an invitation, with its seal and three lines of sound. Nimantran, STUDIO and
            निमंत्रण are custom drawings, not a font, so the logo is always drawn from its artwork and never typed out.
          </p>
          <div className="dslogos">
            <figure className="dslogo on-ink wide">
              <StackedLogo />
              <figcaption>Primary, with the tagline: gold on ink. The footer and the opening screen.</figcaption>
            </figure>
            <figure className="dslogo on-ivory">
              <FullLogo />
              <figcaption>Horizontal: maroon on ivory. Headers in light mode.</figcaption>
            </figure>
            <figure className="dslogo on-ivory ink">
              <FullLogo />
              <figcaption>Or ink on ivory.</figcaption>
            </figure>
            <figure className="dslogo on-ink">
              <FullLogo />
              <figcaption>Gold on ink. Headers in dark mode.</figcaption>
            </figure>
            <figure className="dslogo on-maroon">
              <FullLogo />
              <figcaption>Gold on maroon.</figcaption>
            </figure>
          </div>
          <div className="dscols">
            <div className="dsstack">
              <h3>Rules</h3>
              <ul className="dsrules">
                <li>The logo is always one colour: gold on maroon or ink, maroon or ink on ivory. Gold on ivory is too pale to read, unless it is real gold foil.</li>
                <li>Smallest size: 280px wide with the tagline, 140px without (60mm and 30mm in print).</li>
                <li>Keep clear space on every side at least as tall as the letter a.</li>
              </ul>
            </div>
            <div className="dsstack">
              <h3>Icon</h3>
              <div className="dsicons-brand" aria-hidden="true">
                <BrandIcon className="s64" /><BrandIcon className="s32" /><BrandIcon className="s16" />
              </div>
              <p className="note">The symbol, simplified, in gold on a maroon tile: the app icon, browser tabs, and the corner of a guest&apos;s invitation page.</p>
            </div>
          </div>
          <h3>Pattern</h3>
          <div className="dspattern" aria-hidden="true" />
          <p className="note">A gold arch lattice with leaf motifs, from the brand sheet. On ink and maroon panels it sits at about a tenth of its strength, as a watermark.</p>
        </section>

        <section id="colour" className="dssec">
          <h2>Colour</h2>
          <div className="dsgroup">
            <div className="dsgrouphead"><h3>The brand&apos;s four colours</h3><p className="note">From the brand sheet, for screen and print.</p></div>
            <ul className="swatches">
              {BRAND_COLOURS.map((c) => (
                <li key={c.name}>
                  <span className="chipcolor" style={{ background: c.hex }} />
                  <span className="swname">{c.name}</span>
                  <code>{c.hex}</code>
                  <span className="meta">{c.cmyk}</span>
                  <span className="meta">{c.use}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="note">Swatches follow the theme switch in the header, so you can check both modes here. Ratios are against the page in light mode.</p>
          {COLOURS.map((g) => (
            <div key={g.group} className="dsgroup">
              <div className="dsgrouphead"><h3>{g.group}</h3><p className="note">{g.note}</p></div>
              <ul className="swatches">
                {g.items.map((c) => (
                  <li key={c.token}>
                    <span className="chipcolor" style={{ background: `var(${c.token})` }} />
                    <span className="swname">{c.name}</span>
                    <code>{c.token}</code>
                    <span className="meta">{c.light} · {c.dark}</span>
                    <span className="meta">{c.use}</span>
                    {c.ratio && <span className="swratio">{c.ratio}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section id="type" className="dssec">
          <h2>Type</h2>
          <div className="faces">
            <div className="face serifface">
              <span className="facesample">Aa</span>
              <div><b>Playfair Display</b><p className="note">Headings, names, numbers that matter. High contrast, like engraved stationery.</p></div>
            </div>
            <div className="face sansface">
              <span className="facesample">Aa</span>
              <div><b>Montserrat</b><p className="note">Interface, body, labels. Open and geometric, steady at small sizes.</p></div>
            </div>
            <div className="face devaface">
              <span className="facesample">अ</span>
              <div><b>Poppins</b><p className="note">हिन्दी और मराठी: शुभ विवाह, साखरपुडा, वाढदिवस.</p></div>
            </div>
          </div>
          <ul className="typescale">
            {TYPE.map((t) => (
              <li key={t.cls}>
                <div className="typemeta"><b>{t.label}</b><span className="meta">{t.spec}</span></div>
                <p className={t.cls}>{t.sample}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="space" className="dssec">
          <h2>Space and shape</h2>
          <div className="dscols">
            <div>
              <h3>Spacing</h3>
              <p className="note">A 4px grid. Sections breathe at 64–128px; controls sit 8–16px apart.</p>
              <ul className="spacescale">
                {SPACE.map((n) => (
                  <li key={n}><code>{n}px</code><span style={{ width: n }} /></li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Corners</h3>
              <ul className="radii">
                {RADII.map(([t, v, u]) => (
                  <li key={t}><span style={{ borderRadius: `var(${t})` }} /><code>{t}</code><span className="meta">{v} · {u}</span></li>
                ))}
              </ul>
            </div>
          </div>
          <h3>Elevation</h3>
          <p className="note">Warm shadows in layers. Most surfaces are flat with a hairline; only menus, dialogs and stationery rise.</p>
          <ul className="shadows">
            {SHADOWS.map(([t, u]) => (
              <li key={t}><span style={{ boxShadow: `var(${t})` }} /><code>{t}</code><span className="meta">{u}</span></li>
            ))}
          </ul>
        </section>

        <section id="buttons" className="dssec">
          <h2>Buttons</h2>
          <div className="dsdemo">
            <div className="row">
              <button className="btn" type="button"><Plus aria-hidden="true" />Create invitation</button>
              <button className="btn secondary" type="button">Preview</button>
              <button className="btn quiet" type="button">Cancel</button>
              <button className="btn dark" type="button">Upgrade</button>
              <button className="btn danger" type="button">Delete</button>
              <button className="btn wa" type="button"><Share2 aria-hidden="true" />Share on WhatsApp</button>
            </div>
            <div className="row">
              <button className="btn big" type="button">Publish invitation</button>
              <button className="btn" type="button">Default</button>
              <button className="btn small" type="button">Small</button>
              <button className="btn secondary icon" type="button" aria-label="Copy link" data-tip="Copy link"><Copy aria-hidden="true" /></button>
              <button className="btn secondary icon" type="button" aria-label="Download" data-tip="Download"><Download aria-hidden="true" /></button>
              <BusyDemo />
              <button className="btn" type="button" disabled>Disabled</button>
            </div>
          </div>
          <p className="note">One maroon button per view. Labels say exactly what happens (“Publish invitation”, not “Submit”), and the result uses the same verb (“Published”).</p>
        </section>

        <section id="forms" className="dssec">
          <h2>Forms</h2>
          <div className="dsdemo formgrid">
            <div className="field">
              <label htmlFor="d-n">Bride’s name</label>
              <input id="d-n" defaultValue="Meera" />
              <p className="hint">As it should appear on the invitation.</p>
            </div>
            <div className="field">
              <label htmlFor="d-v">Venue</label>
              <input id="d-v" defaultValue="" placeholder="Hall, street, city" aria-invalid="true" aria-describedby="d-v-e" />
              <p className="fielderr" id="d-v-e">Add the venue so guests know where to go.</p>
            </div>
            <div className="field">
              <label htmlFor="d-o">Occasion</label>
              <select id="d-o" defaultValue="wedding"><option value="wedding">Wedding</option><option>Engagement</option><option>Sangeet</option></select>
            </div>
            <div className="field">
              <label htmlFor="d-d">Date</label>
              <input id="d-d" type="date" defaultValue="2027-02-14" />
            </div>
            <div className="field span2">
              <label htmlFor="d-m">Message</label>
              <textarea id="d-m" defaultValue="With the blessings of our families, we invite you to celebrate with us." />
            </div>
            <label className="search span2"><span className="sr-only">Search</span><input type="search" placeholder="Search templates" /></label>
            <fieldset className="field">
              <legend>Will you attend?</legend>
              <label className="check"><input type="radio" name="d-r" defaultChecked />Joyfully accept</label>
              <label className="check"><input type="radio" name="d-r" />Maybe</label>
              <label className="check"><input type="radio" name="d-r" />Regretfully decline</label>
            </fieldset>
            <div className="field">
              <span className="dslabel">Options</span>
              <label className="check"><input type="checkbox" defaultChecked />Ask for meal preference</label>
              <label className="switchrow"><span><b>Allow plus-ones</b><span className="note">Guests can add people</span></span><input className="switch" type="checkbox" defaultChecked /></label>
            </div>
            <div className="field">
              <span className="dslabel">People coming</span>
              <StepperDemo />
            </div>
            <RangeDemo />
            <div className="field span2">
              <div className="seg" role="group" aria-label="Preview size">
                <button type="button" aria-pressed="true">Phone</button>
                <button type="button" aria-pressed="false">Tablet</button>
                <button type="button" aria-pressed="false">Desktop</button>
              </div>
            </div>
            <div className="dropzone span2"><Upload aria-hidden="true" /><b>Drop photos here or browse</b><span className="note">JPG, PNG or WebP, up to 8 MB each</span></div>
          </div>
        </section>

        <section id="labels" className="dssec">
          <h2>Labels and people</h2>
          <div className="dsdemo">
            <div className="row">
              <span className="badge live">Live</span><span className="badge draft">Draft</span><span className="badge warn">Payment due</span>
              <span className="badge off">Offline</span><span className="badge info">New</span><span className="badge premium">Premium</span>
            </div>
            <div className="row">
              <span className="tag yes">Coming · 2</span><span className="tag maybe">Maybe</span><span className="tag no">Can’t come</span><span className="tag pending">Not replied</span>
            </div>
            <div className="row">
              <span className="avatar sm">A</span><span className="avatar">MK</span><span className="avatar lg">R</span><span className="avatar xl">S</span>
              <span className="avatars"><span className="avatar sm">A</span><span className="avatar sm">F</span><span className="avatar sm">J</span><span className="avatar sm">+9</span></span>
            </div>
          </div>
        </section>

        <section id="cards" className="dssec">
          <h2>Cards</h2>
          <div className="dscards">
            <div className="itile static">
              <span className="itart"><DesignArt d={designBy("Sheesh Mahal")} className="paper" /></span>
              <span className="itbody">
                <span className="itmeta"><span className="badge live">Live</span><span>Wedding</span></span>
                <span className="ittitle">Meera &amp; Kabir</span>
                <span className="itstats"><span><b>43</b> opened</span><span><b>6</b> replies</span><span><b>11</b> coming</span></span>
              </span>
            </div>
            <div className="panel">
              <h3 className="h4">Panel</h3>
              <p className="note">The default surface: white card, hairline border, 20px corners. Holds forms, lists and settings.</p>
              <div className="orn" aria-hidden="true"><i /></div>
              <p className="meta">The gold lozenge rule divides ceremonial content.</p>
            </div>
            <div className="dsstack">
              <dl className="statrow"><div><dt>Opened</dt><dd>64</dd></div><div><dt>Coming</dt><dd>16</dd></div></dl>
              <p className="callout">Your invitation is safe. Sign in to save it.</p>
              <p className="flash ok">Invitation published</p>
              <p className="flash err">The payment did not go through. Nothing was charged.</p>
              <div className="panel notice"><b>New invitations are paused</b><p>We are not taking new invitations at the moment.</p></div>
            </div>
          </div>
          <p className="note dsnote">Every invitation template, with usual and long details in each language, is on the <Link href="/design/templates">template sheet</Link>. Every phrase an invitation shows, side by side in all thirteen languages, is on the <Link href="/design/phrases">phrase page</Link>.</p>
        </section>

        <section id="navigation" className="dssec">
          <h2>Navigation</h2>
          <div className="dsdemo">
            <nav className="crumbs" aria-label="Breadcrumb example"><Link href="/studio">Home</Link><ChevronRight aria-hidden="true" /><Link href="/studio/invitations">My invitations</Link><ChevronRight aria-hidden="true" /><span>Meera &amp; Kabir</span></nav>
            <ol className="steps" aria-label="Creating an invitation">
              {["Occasion", "Template", "Details", "Customise", "Publish"].map((s, i) => (
                <li key={s} className={i < 2 ? "step done" : i === 2 ? "step now" : "step"}><span className="stepnum">{i + 1}</span><span className="steplabel">{s}</span></li>
              ))}
            </ol>
            <div className="tabset" role="tablist" aria-label="Tabs example">
              <button className="tabbtn" role="tab" aria-selected="true" type="button">Replies <span className="count">9</span></button>
              <button className="tabbtn" role="tab" aria-selected="false" type="button">Guest list</button>
              <button className="tabbtn" role="tab" aria-selected="false" type="button">Share</button>
            </div>
            <div className="chips" role="group" aria-label="Chips example">
              <button type="button" aria-pressed="true">All</button><button type="button" aria-pressed="false">Wedding</button>
              <button type="button" aria-pressed="false">Birthday</button><button type="button" aria-pressed="false">Festival</button>
            </div>
            <div className="phonebar" aria-hidden="true">
              <span className="tab" aria-current="page"><span className="tabico"><House /></span><span className="tablabel">Home</span></span>
              <span className="tab"><span className="tabico"><LayoutTemplate /></span><span className="tablabel">Templates</span></span>
              <span className="tab tabcreate"><span className="tabico"><Plus /></span><span className="tablabel">Create</span></span>
              <span className="tab"><span className="tabico"><Mail /></span><span className="tablabel">Invites</span></span>
              <span className="tab"><span className="tabico"><UsersRound /></span><span className="tablabel">Guests</span></span>
            </div>
            <p className="note">On phones the tab bar replaces the header links. Create sits in the middle, raised in maroon.</p>
          </div>
        </section>

        <section id="feedback" className="dssec">
          <h2>Feedback and loading</h2>
          <div className="dsdemo">
            <OverlayDemos />
            <div className="dscols">
              <div className="skeletons" aria-label="Loading example">
                <span className="skel card" />
                <div><span className="skel title" /><span className="skel text" /><span className="skel text" style={{ width: "70%" }} /></div>
              </div>
              <div className="dsstack">
                <div className="row"><span className="spinner" aria-label="Loading" /><span className="spinner sm" aria-hidden="true" /><span className="note">Spinners only for waits under a few seconds</span></div>
                <div className="progress" role="progressbar" aria-valuenow={64} aria-valuemin={0} aria-valuemax={100} aria-label="Upload"><i style={{ ["--v" as string]: "64%" }} /></div>
                <p className="meta">Skeletons keep the page’s shape while data loads; progress bars for uploads.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="empty" className="dssec">
          <h2>Empty states</h2>
          <p className="note">One hand draws them all: 1.5px ink lines and a single gold or maroon detail. Each says what is missing and offers the next step. A page that fails to load uses the same pattern: the door, what happened, a reference to quote, Try again and a way back.</p>
          <ul className="arts">
            {ARTS.map((a) => <li key={a}><EmptyArtwork art={a} /><code>{a}</code></li>)}
          </ul>
          <EmptyState art="heart" title="No favourites yet" body="Tap the heart on any template to keep it here while you decide." actions={[{ href: "/templates", label: "Browse templates" }]} compact />
        </section>

        <section id="motion" className="dssec">
          <h2>Motion</h2>
          <div className="dscols">
            <ul className="motionlist">
              {MOTION.map(([t, v, u]) => <li key={t}><code>{t}</code><b>{v}</b><span className="meta">{u}</span></li>)}
              <li><code>--ease-out</code><b>cubic-bezier(.16, 1, .3, 1)</b><span className="meta">Entrances</span></li>
              <li><code>--ease-spring</code><b>cubic-bezier(.34, 1.4, .64, 1)</b><span className="meta">Ticks, toggles, toasts</span></li>
            </ul>
            <div className="motiondemo">
              <div className="pick">
                <DesignArt d={designBy("Ivory Edition")} className="paper" />
                <span className="pickname">Hover me</span>
                <span className="meta">Stationery lifts when you reach for it</span>
              </div>
              <p className="note">With “reduce motion” switched on, movement is replaced by instant changes; nothing essential depends on animation.</p>
            </div>
          </div>
        </section>

        <section className="dssec dsicons">
          <h2>Icons</h2>
          <p className="note">Lucide at 1.75px stroke for the interface; the occasion icons are drawn to match. Icons sit beside a word unless the control is universally known.</p>
          <div className="row iconrow" aria-hidden="true">
            <House /><LayoutTemplate /><Mail /><UsersRound /><Plus /><Search /><Heart /><Bell /><Share2 /><Copy /><Download /><Upload /><ArrowRight />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
