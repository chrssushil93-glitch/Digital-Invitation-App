import type { Exp, General } from "@/lib/club";
import type { Scene } from "../store";

/** Where the preview should go: a scene, perhaps a part of it to scroll to, and (for midnight) the haul. */
export type Jump = { scene: Scene; part?: string; struck?: boolean };

/** What every section of the dashboard works with. */
export type Edit = {
  exp: Exp;
  general: General;
  setExp: (f: (e: Exp) => Exp) => void;
  setGeneral: (patch: Partial<General>) => void;
  /** Why a General field cannot be saved, by field. */
  errors: Partial<Record<keyof General, string>>;
  /** Moves the preview. */
  show: (j: Jump) => void;
  canUpload: boolean;
};

type Part = Exclude<keyof Exp, "v">;

/** A setter for one part of the settings: part(edit, "letter")("heading", "A night to remember"). */
export function part<S extends Part>(edit: Edit, s: S) {
  return <K extends keyof Exp[S]>(k: K, v: Exp[S][K]) => edit.setExp((e) => ({ ...e, [s]: { ...e[s], [k]: v } }));
}

/** The dashboard's sections, in order, and the scene each one shows in the preview first. */
export const SECTIONS = [
  { id: "general", label: "General", jump: { scene: "letter", part: "cl-details" } },
  { id: "invitation", label: "Invitation", jump: { scene: "letter" } },
  { id: "look", label: "Look", jump: { scene: "gate" } },
  { id: "games", label: "Games", jump: { scene: "midway" } },
  { id: "sound", label: "Music and sound", jump: { scene: "gate" } },
  { id: "wall", label: "Wall", jump: { scene: "wall" } },
  { id: "publish", label: "Publish", jump: null },
] as const satisfies readonly { id: string; label: string; jump: Jump | null }[];
export type SectionId = (typeof SECTIONS)[number]["id"];
export const isSection = (v: unknown): v is SectionId => SECTIONS.some((s) => s.id === v);
