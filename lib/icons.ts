import type { CategoryId } from "@/lib/designs";

/**
 * The site's line icons, drawn for it on a 24×24 grid: 1.7 strokes with round ends, plus a few
 * small solid details. They take the colour of the text around them. Category and occasion icons
 * follow the motifs on the cards (mandap, cake, rings, confetti, diya…), so a category looks the same
 * in the menu, the filters and its tile.
 */
const SOLID = 'fill="currentColor" stroke="none"';

export const ICONS = {
  // ---- categories and occasions
  wedding: `<path d="M12 2.4v1.8"/><path d="M4 9.6c3-.4 5.8-2.2 8-5.4 2.2 3.2 5 5 8 5.4z"/><path d="M6 9.6v10.8M18 9.6v10.8"/><path d="M6 12.2c1.9 1.7 4.1 1.7 6 0 1.9 1.7 4.1 1.7 6 0"/><path d="M3.5 20.6h17"/><path d="M12 19.2c-1.7-1.1-2.5-2.1-2.5-3.1a1.25 1.25 0 0 1 2.5-.7 1.25 1.25 0 0 1 2.5.7c0 1-.8 2-2.5 3.1z" ${SOLID}/>`,
  engagement: `<circle cx="12" cy="15.2" r="5.6"/><path d="M9.6 5.9 11 4h2l1.4 1.9L12 9.2z"/><path d="M9.6 5.9h4.8"/>`,
  haldi: `<path d="M3.5 12.5h17a8.5 7 0 0 1-17 0z"/><path d="M6.6 12.5c1.2-2.6 3-3.7 5.4-3.7s4.2 1.1 5.4 3.7"/><path d="M9.5 21.2h5"/><path d="M14.2 7.2c.6-2.2 2.3-3.5 4.8-3.6-.1 2.4-1.6 4-4.2 4.3"/>`,
  mehendi: `<path d="M8.2 12.8V6.5a1.35 1.35 0 0 1 2.7 0v4.7"/><path d="M10.9 11.2V5a1.35 1.35 0 0 1 2.7 0v6.2"/><path d="M13.6 11.2V5.8a1.35 1.35 0 0 1 2.7 0v6.4"/><path d="M16.3 12.2V8.6a1.35 1.35 0 0 1 2.7 0v5.9c0 4.2-2.7 7.2-6.6 7.2-2.6 0-4.3-1.1-5.7-3.2l-2.3-3.5a1.4 1.4 0 0 1 2.3-1.6l1.6 2.1"/><circle cx="13.6" cy="16.3" r="1.3" ${SOLID}/><circle cx="11.2" cy="14.4" r=".7" ${SOLID}/><circle cx="16" cy="14.4" r=".7" ${SOLID}/><circle cx="13.6" cy="13.4" r=".7" ${SOLID}/>`,
  sangeet: `<path d="M9 18.2V6.4l10-2.2v11.6"/><path d="M9 9.6l10-2.2"/><circle cx="6.6" cy="18.2" r="2.4"/><circle cx="16.6" cy="15.8" r="2.4"/>`,
  reception: `<circle cx="12" cy="12.5" r="5.4"/><circle cx="12" cy="12.5" r="2.8"/><path d="M3.6 4.5v4.2c0 .9.7 1.6 1.5 1.6s1.5-.7 1.5-1.6V4.5"/><path d="M5.1 4.5v15.8"/><path d="M20.4 20.3V4.5c-1.5.9-2.3 2.8-2.3 5.4v3h2.3"/>`,
  birthday: `<path d="M3.5 21h17"/><path d="M5.5 21v-6a1.6 1.6 0 0 1 1.6-1.6h9.8a1.6 1.6 0 0 1 1.6 1.6v6"/><path d="M5.5 16.6c1.1.9 2.2.9 3.3 0s2.1-.9 3.2 0 2.1.9 3.2 0 2.2-.9 3.3 0"/><path d="M12 13.4V9.8"/><path d="M12 4c1.1 1.3 1.7 2.3 1.7 3.1a1.7 1.7 0 0 1-3.4 0c0-.8.6-1.8 1.7-3.1z" ${SOLID}/>`,
  anniversary: `<circle cx="9" cy="14.6" r="5"/><circle cx="15" cy="14.6" r="5"/><path d="M12 7.6c-1.7-1.1-2.5-2.1-2.5-3.1a1.25 1.25 0 0 1 2.5-.7 1.25 1.25 0 0 1 2.5.7c0 1-.8 2-2.5 3.1z" ${SOLID}/>`,
  party: `<path d="M3.6 20.4 8.4 8.6l7 7z"/><path d="M6.1 14.4l3.5 3.5"/><path d="M11.2 9.6c.3-1.9 1.6-3 3.6-2.9"/><path d="M14.4 13c1.9-.3 3 .9 2.9 2.9"/><path d="M15.6 3.6v2.2M19.9 8.1h-2.2M18.9 4.7l-1.5 1.5"/><circle cx="11.6" cy="4.2" r=".95" ${SOLID}/><circle cx="20" cy="12.6" r=".95" ${SOLID}/>`,
  festival: `<path d="M3.5 12.6h17c-.6 4-4.1 6.8-8.5 6.8s-7.9-2.8-8.5-6.8z"/><path d="M20.5 12.6c.9-.4 1.6-1.1 2-2"/><path d="M9.6 21.2h4.8"/><path d="M12 3.4c1.5 1.8 2.3 3.1 2.3 4.3a2.3 2.3 0 0 1-4.6 0c0-1.2.8-2.5 2.3-4.3z" ${SOLID}/><path d="M6.2 7.4l1.3 1.1M17.8 7.4l-1.3 1.1"/>`,
  baby: `<path d="M3.6 11h16.8a8.4 6 0 0 1-16.8 0z"/><path d="M3.8 9.8A8.4 8.4 0 0 1 12 3v8"/><path d="M20.4 11l1.2-3.4h1"/><circle cx="7.8" cy="19.8" r="1.7"/><circle cx="16.2" cy="19.8" r="1.7"/>`,
  housewarming: `<path d="M3.5 11 12 4l8.5 7"/><path d="M5.8 9.4V20h12.4V9.4"/><path d="M12 17.6c-2-1.3-3-2.5-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.2-1 2.4-3 3.7z"/>`,
  puja: `<path d="M9.2 11.4c-2.4.9-3.8 2.7-3.8 4.8 0 2.6 2.9 4.4 6.6 4.4s6.6-1.8 6.6-4.4c0-2.1-1.4-3.9-3.8-4.8"/><path d="M8.4 11.4h7.2"/><path d="M5.8 15.4h12.4"/><path d="M12 3.2c1.5 0 2.5 1.3 2.5 2.9 0 1.5-1.1 2.5-2.5 2.5S9.5 7.6 9.5 6.1c0-1.6 1-2.9 2.5-2.9z" ${SOLID}/><path d="M10 10.6C8.4 8.9 6.4 8.3 4.2 8.8c1.2 1.9 3.4 2.7 5.8 1.8zM14 10.6c1.6-1.7 3.6-2.3 5.8-1.8-1.2 1.9-3.4 2.7-5.8 1.8z"/>`,
  diwali: `<path d="M3.5 12.6h17c-.6 4-4.1 6.8-8.5 6.8s-7.9-2.8-8.5-6.8z"/><path d="M20.5 12.6c.9-.4 1.6-1.1 2-2"/><path d="M9.6 21.2h4.8"/><path d="M12 3.4c1.5 1.8 2.3 3.1 2.3 4.3a2.3 2.3 0 0 1-4.6 0c0-1.2.8-2.5 2.3-4.3z" ${SOLID}/><path d="M6.2 7.4l1.3 1.1M17.8 7.4l-1.3 1.1"/>`,
  holi: `<circle cx="9.2" cy="10" r="4.2"/><circle cx="14.8" cy="10" r="4.2"/><circle cx="12" cy="14.8" r="4.2"/><circle cx="4" cy="18.6" r=".95" ${SOLID}/><circle cx="20.2" cy="18" r=".95" ${SOLID}/><circle cx="19.6" cy="3.8" r=".95" ${SOLID}/>`,
  ganesh: `<path d="M12 3.4c-1 2.6-5.2 5.6-5.2 9.6 0 2.6 2.3 4.4 5.2 4.4s5.2-1.8 5.2-4.4c0-4-4.2-7-5.2-9.6z"/><path d="M12 7v10.4"/><path d="M9.7 9.6c-.9 2.2-.8 5.4.6 7.6M14.3 9.6c.9 2.2.8 5.4-.6 7.6"/><path d="M3.5 17.6h17c-.9 2-4.2 3.2-8.5 3.2s-7.6-1.2-8.5-3.2z"/>`,
  navratri: `<path d="M6.2 20.4 16.6 6.1M17.8 20.4 7.4 6.1"/><circle cx="17.6" cy="4.7" r="1.6"/><circle cx="6.4" cy="4.7" r="1.6"/><path d="M8.4 17.4l1.6 1.1M15.6 17.4 14 18.5"/>`,
  eid: `<path d="M14.6 3.6a8.6 8.6 0 1 0 5.3 13.5 7 7 0 0 1-5.3-13.5z"/><path d="M18.2 5.4l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" ${SOLID}/>`,
  christmas: `<path d="M12 4.2 7.2 10.6h2.6L5.9 15.8h3.2l-3.6 4.6h13l-3.6-4.6h3.2l-3.9-5.2h2.6z"/><path d="M12 20.4v1.8"/><path d="M12 1.6l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z" ${SOLID}/>`,
  newyear: `<circle cx="12" cy="13.6" r="7.2"/><path d="M12 13.6V8.4"/><path d="m12 13.6 1.9-3.4"/><path d="M12 4.4V2.6M5.3 6.6 4 5.3M18.7 6.6 20 5.3"/><circle cx="12" cy="13.6" r=".9" ${SOLID}/>`,

  // ---- interface
  home: `<path d="M3.5 11 12 4l8.5 7"/><path d="M5.8 9.4V20h12.4V9.4"/><path d="M10 20v-5.2h4V20"/>`,
  grid: `<rect x="3.8" y="3.8" width="7" height="7" rx="2"/><rect x="13.2" y="3.8" width="7" height="7" rx="2"/><rect x="3.8" y="13.2" width="7" height="7" rx="2"/><rect x="13.2" y="13.2" width="7" height="7" rx="2"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  envelope: `<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="m3.8 7.2 8.2 6 8.2-6"/>`,
  more: `<circle cx="5.5" cy="12" r="1.6" ${SOLID}/><circle cx="12" cy="12" r="1.6" ${SOLID}/><circle cx="18.5" cy="12" r="1.6" ${SOLID}/>`,
  user: `<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20.5c.8-3.7 3.6-5.8 7.2-5.8s6.4 2.1 7.2 5.8"/>`,
  sparkle: `<path d="M12 3.2c.7 4.2 2.2 5.7 6.2 6.3-4 .6-5.5 2.1-6.2 6.3-.7-4.2-2.2-5.7-6.2-6.3 4-.6 5.5-2.1 6.2-6.3z"/><path d="M18.4 15.6c.3 1.6.9 2.2 2.4 2.5-1.5.3-2.1.9-2.4 2.5-.3-1.6-.9-2.2-2.4-2.5 1.5-.3 2.1-.9 2.4-2.5z"/>`,
  steps: `<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="12" r="2.2"/><circle cx="6" cy="18" r="2.2"/><path d="M8.2 6h4.3a3.5 3.5 0 0 1 3.4 4.3M15.9 13.7A3.5 3.5 0 0 1 12.5 18H8.2"/>`,
  star: `<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>`,
  info: `<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><circle cx="12" cy="7.8" r="1.1" ${SOLID}/>`,
  chat: `<path d="M20.5 11.4c0 4.2-3.8 7.4-8.5 7.4-1.2 0-2.4-.2-3.4-.6L4 19.8l1.3-3.6c-1.1-1.3-1.8-3-1.8-4.8C3.5 7.2 7.3 4 12 4s8.5 3.2 8.5 7.4z"/>`,
  install: `<rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6"/><path d="M12 7.4v6.4M9.4 11.3l2.6 2.6 2.6-2.6"/><path d="M10.6 18h2.8"/>`,
  shield: `<path d="M12 3.2 5 6v5.4c0 4.4 3 7.9 7 9.4 4-1.5 7-5 7-9.4V6z"/><path d="m9 12 2.2 2.2L15.4 10"/>`,
  logout: `<path d="M14 4.5H6.8A1.8 1.8 0 0 0 5 6.3v11.4a1.8 1.8 0 0 0 1.8 1.8H14"/><path d="M10.5 12h9.5M16.8 8.6 20.2 12l-3.4 3.4"/>`,
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  chevron: `<path d="m9.5 5.8 6.2 6.2-6.2 6.2"/>`,
} as const;

export type IconName = keyof typeof ICONS;

/** Icon of each category (the same motif as its tile and page). */
export const CATEGORY_ICON: Record<CategoryId, IconName> = {
  wedding: "wedding", birthday: "birthday", anniversary: "anniversary", party: "party", festival: "festival",
};

/** Icon of each occasion (lib/designs.ts `cats`); unknown ones get a sparkle. */
const OCCASION_ICON: Record<string, IconName> = {
  wedding: "wedding", engagement: "engagement", haldi: "haldi", mehendi: "mehendi", sangeet: "sangeet", reception: "reception",
  birthday: "birthday", anniversary: "anniversary", party: "party", baby: "baby", home: "housewarming",
  puja: "puja", diwali: "diwali", holi: "holi", ganesh: "ganesh", navratri: "navratri", eid: "eid", christmas: "christmas",
  newyear: "newyear",
};

export function occasionIcon(occ: string): IconName {
  return OCCASION_ICON[occ] ?? "sparkle";
}
