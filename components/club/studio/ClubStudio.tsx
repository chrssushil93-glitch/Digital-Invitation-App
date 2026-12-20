"use client";
import "@/app/styles/clubstudio.css";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Eye, Pencil } from "lucide-react";
import { detailProblems } from "@/lib/details";
import { detailsOf, type Exp, type General } from "@/lib/club";
import { saveClub, type ClubSaveResult } from "@/app/studio/club-actions";
import type { Scene } from "../store";
import PhonePreview from "./PhonePreview";
import SectionGames from "./SectionGames";
import SectionGeneral from "./SectionGeneral";
import SectionInvitation from "./SectionInvitation";
import SectionLook from "./SectionLook";
import SectionPublish, { type PublishInfo } from "./SectionPublish";
import SectionSound from "./SectionSound";
import SectionWall from "./SectionWall";
import { SECTIONS, isSection, type Edit, type Jump, type SectionId } from "./edit";

type Errors = Edit["errors"];
type Saving =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "error"; msg: string };

/** How long after the last change it saves. */
const PAUSE = 800;
/** How long before it tries again after the connection dropped. */
const RETRY = 5000;

/** What stops the General section from saving, checked the same way the server checks it. */
function problems(g: General): Errors {
  const e: Errors = {};
  if (!g.title.trim()) e.title = "Give the party a title.";
  const p = detailProblems(detailsOf(g));
  if (p.map) e.map = p.map;
  if (p.contact_phone) e.contactPhone = p.contact_phone;
  return e;
}

/**
 * The Midnight Club's dashboard: seven sections on one side, the live preview on the other (on a phone,
 * one at a time). Every change shows in the preview at once and saves by itself a moment later; nothing
 * is lost by leaving, and a live invitation changes for guests with each save.
 */
export default function ClubStudio({
  id, status, general: firstGeneral, exp: firstExp, section: firstSection, canUpload, pay, problem, notice, share, replies, danger,
}: {
  id: string;
  status: "draft" | "published" | "suspended";
  general: General;
  exp: Exp;
  section?: string;
  canUpload: boolean;
  /** What publishing costs, and whether this host may publish. */
  pay: PublishInfo;
  /** Why the last attempt to publish came back (?error=), shown in the Publish section. */
  problem?: string;
  /** Drawn on the server: a notice under the title (offline), the share card, the replies and the delete panel. */
  notice?: ReactNode; share?: ReactNode; replies?: ReactNode; danger?: ReactNode;
}) {
  const [exp, setExpState] = useState(firstExp);
  const [general, setGeneralState] = useState(firstGeneral);
  const [errors, setErrors] = useState<Errors>({});
  const [section, setSection] = useState<SectionId>(isSection(firstSection) ? firstSection : "general");
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const bodyEl = useRef<HTMLDivElement>(null);
  const toggleEl = useRef<HTMLDivElement>(null);
  /** Where the host was in the form when they went to look at the preview. */
  const editY = useRef(0);
  const [saving, setSaving] = useState<Saving>({ kind: "idle" });
  const [jump, setJump] = useState<(Jump & { n: number }) | null>(null);
  const live = status === "published";
  const offline = status === "suspended";

  // ---------------------------------------------------------------- saving by itself

  const latest = useRef({ exp, general });
  latest.current = { exp, general };
  /** Counts changes; savedRev is the last one the server has. */
  const rev = useRef(0);
  const savedRev = useRef(0);
  const inflight = useRef(false);
  const timer = useRef<number>();

  /** Saves what is waiting. Resolves to why it could not, if it could not (null when saved or nothing waits). */
  const flush = useCallback(async (): Promise<string | null> => {
    window.clearTimeout(timer.current);
    if (inflight.current || rev.current === savedRev.current) return null;
    const target = rev.current;
    const { exp: x, general: g } = latest.current;
    const found = problems(g);
    if (Object.keys(found).length) {
      setErrors(found);
      const msg = found.title ? "the party needs a title." : found.map ? "check the map link." : "check the phone number.";
      setSaving({ kind: "error", msg });
      return msg;
    }
    inflight.current = true;
    setSaving({ kind: "saving" });
    let r: ClubSaveResult;
    let dropped = false;
    try {
      r = await saveClub(id, g, x);
    } catch {
      dropped = true;
      r = { ok: false, error: "could not reach the site. Trying again…" };
    }
    inflight.current = false;
    if (r.ok) {
      savedRev.current = target;
      setErrors({});
      if (rev.current === target) setSaving({ kind: "saved", at: r.at });
      else timer.current = window.setTimeout(() => void flush(), PAUSE);
      return null;
    }
    if (r.fields) setErrors(r.fields);
    const msg = r.error.charAt(0).toLowerCase() + r.error.slice(1);
    setSaving({ kind: "error", msg });
    if (dropped) timer.current = window.setTimeout(() => void flush(), RETRY);
    return msg;
  }, [id]);

  /**
   * Saves everything now, waiting for a save already on its way (before publishing, or Save now). Resolves
   * to null once everything the host sees is saved, or to why it is not.
   */
  const ready = useCallback(async (): Promise<string | null> => {
    for (let i = 0; i < 100; i++) {
      if (inflight.current) {
        await new Promise((r) => window.setTimeout(r, 150));
        continue;
      }
      if (rev.current === savedRev.current) return null;
      const why = await flush();
      if (why) return `Not saved: ${why}`;
    }
    return "Still saving. Please try again in a moment.";
  }, [flush]);

  const changed = useCallback(() => {
    rev.current += 1;
    setSaving((s) => (s.kind === "saving" ? s : { kind: "saving" }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), PAUSE);
  }, [flush]);

  const setExp = useCallback((f: (e: Exp) => Exp) => {
    setExpState(f);
    changed();
  }, [changed]);

  const setGeneral = useCallback((patch: Partial<General>) => {
    setGeneralState((g) => ({ ...g, ...patch }));
    changed();
  }, [changed]);

  // A field the host has put right stops saying so at once; new problems wait for the pause before saving.
  useEffect(() => {
    setErrors((e) => {
      if (!Object.keys(e).length) return e;
      const now = problems(general);
      const kept = Object.fromEntries(Object.entries(e).filter(([k]) => now[k as keyof General])) as Errors;
      return Object.keys(kept).length === Object.keys(e).length ? e : kept;
    });
  }, [general]);

  // Leaving the page or the tab: save what is waiting; closing it with changes not yet saved: ask first.
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (rev.current === savedRev.current) return;
      void flush();
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", leave);
      void flush();
    };
  }, [flush]);

  // ---------------------------------------------------------------- the preview

  const sceneNow = useRef<Scene>("gate");
  const lastJump = useRef<Jump | null>(null);
  /** Moves the preview, unless it is already showing that very thing. */
  const show = useCallback((j: Jump) => {
    const l = lastJump.current;
    if (sceneNow.current === j.scene && l && l.scene === j.scene && l.part === j.part && l.struck === j.struck) return;
    lastJump.current = j;
    setJump((p) => ({ ...j, n: (p?.n ?? 0) + 1 }));
  }, []);
  const onScene = useCallback((s: Scene) => {
    sceneNow.current = s;
  }, []);

  // ---------------------------------------------------------------- sections

  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const open = (s: SectionId) => {
    setSection(s);
    const j = SECTIONS.find((x) => x.id === s)?.jump;
    if (j) show(j);
    try {
      const u = new URL(location.href);
      u.searchParams.set("s", s);
      history.replaceState(history.state, "", u);
    } catch {
      /* the address keeps the old section; nothing else depends on it */
    }
  };
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = SECTIONS.length;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    open(SECTIONS[to].id);
    tabs.current[to]?.focus();
  };

  const edit: Edit = { exp, general, setExp, setGeneral, errors, show, canUpload };
  let body: ReactNode;
  switch (section) {
    case "general": body = <SectionGeneral edit={edit} />; break;
    case "invitation": body = <SectionInvitation edit={edit} />; break;
    case "look": body = <SectionLook edit={edit} />; break;
    case "games": body = <SectionGames edit={edit} />; break;
    case "sound": body = <SectionSound edit={edit} />; break;
    case "wall": body = <SectionWall edit={edit} id={id} live={live} />; break;
    case "publish": {
      const p = problems(general);
      const blockers = [
        p.title && "Give the party a title.",
        p.map && "The map link must come from Google Maps, Apple Maps or another maps site.",
        p.contactPhone && "The contact phone number can only have digits, + and spaces.",
      ].filter((b): b is string => Boolean(b));
      body = (
        <SectionPublish id={id} live={live} offline={offline} share={share} replies={replies} danger={danger}
          pay={pay} ready={ready} blockers={blockers} fix={() => open("general")} notice={problem} />
      );
      break;
    }
  }

  // On a phone the two sides take turns under the toggle. The preview starts just under it, so it fits the
  // screen; going back to editing returns to where the host was in the form.
  const switchMode = (m: "edit" | "preview") => {
    if (m === mode) return;
    if (m === "preview") editY.current = window.scrollY;
    setMode(m);
    requestAnimationFrame(() => {
      const t = toggleEl.current;
      const b = bodyEl.current;
      if (!t || !b || !window.matchMedia("(max-width: 999px)").matches) return;
      let top = editY.current;
      if (m === "preview") {
        // The toggle sticks at its own top; the body starts one gap below it.
        const stuck = parseFloat(getComputedStyle(t).top) || 0;
        const gap = parseFloat(getComputedStyle(b.parentElement ?? b).rowGap) || 0;
        top = b.getBoundingClientRect().top + window.scrollY - stuck - t.offsetHeight - gap;
      }
      // A jump, not a glide: the page has just changed under the host's finger.
      window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
    });
  };

  const statusText =
    saving.kind === "saving" ? "Saving…"
    : saving.kind === "saved" ? (live ? "Saved. Guests see it now." : "Saved")
    : saving.kind === "error" ? `Not saved: ${saving.msg}`
    : "Changes save by themselves";

  return (
    <div className={`cs mode-${mode}`}>
      <div className="edhead cs-head">
        <div className="edtitle">
          <h1 className="pagetitle">{general.project.trim() || general.title.trim() || "The Midnight Club"}</h1>
          <span className={`badge ${live ? "live" : offline ? "off" : "draft"}`}>{live ? "Live" : offline ? "Offline" : "Draft · only you can see it"}</span>
        </div>
        <p className={`cs-status ${saving.kind}`} role="status">{statusText}</p>
      </div>
      {notice}
      <div className="cs-mode" role="group" aria-label="Show" ref={toggleEl}>
        <button type="button" aria-pressed={mode === "edit"} onClick={() => switchMode("edit")}><Pencil aria-hidden="true" />Edit</button>
        <button type="button" aria-pressed={mode === "preview"} onClick={() => switchMode("preview")}><Eye aria-hidden="true" />Preview</button>
      </div>
      <div className="cs-body" ref={bodyEl}>
        <div className="cs-edit">
          <div className="cs-tabs" role="tablist" aria-label="Dashboard sections">
            {SECTIONS.map((s, i) => (
              <button
                key={s.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`cs-tab-${s.id}`}
                aria-selected={section === s.id} aria-controls="cs-panel" tabIndex={section === s.id ? 0 : -1}
                onClick={() => open(s.id)} onKeyDown={(e) => onTabKey(e, i)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="cs-panel" id="cs-panel" role="tabpanel" aria-labelledby={`cs-tab-${section}`}>
            {body}
          </div>
        </div>
        <aside className="cs-preview" aria-label="Live preview">
          <PhonePreview id={id} exp={exp} general={general} jump={jump} onPick={show} onScene={onScene} />
        </aside>
      </div>
    </div>
  );
}
