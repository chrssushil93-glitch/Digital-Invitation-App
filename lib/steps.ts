/**
 * The editor's five steps, in order (components/Wizard.tsx). Plain data, so server pages and the save
 * action can read a step from the address or the form as well.
 */
export const STEPS = [
  { id: "occasion", label: "Occasion" },
  { id: "template", label: "Template" },
  { id: "details", label: "Details" },
  { id: "customise", label: "Customise" },
  { id: "publish", label: "Preview & publish" },
] as const;
export type StepId = (typeof STEPS)[number]["id"];
export const isStep = (v: unknown): v is StepId => STEPS.some((s) => s.id === v);

/**
 * Where a visitor who tried to save goes once signed in (the nm_next cookie set by the save action):
 * the new invitation, at the step they saved from. Anything else in the cookie is ignored.
 */
export function draftReturn(cookie: string | undefined): string | null {
  const m = cookie ? /^\/studio\/new(?:\?step=([a-z]+))?$/.exec(cookie) : null;
  if (!m) return null;
  return m[1] && isStep(m[1]) ? `/studio/new?step=${m[1]}` : "/studio/new";
}
