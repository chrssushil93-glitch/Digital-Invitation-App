// Template thumbnails fill their frame. A template drawn from a document stands in as its own card, cropped to
// the 3:4 frame of the original artwork (components/DesignArt.tsx: span.art.docart), often in the white paper
// frame (class "paper", app/styles/host.css). The editor's paper buttons were also called "paper"
// (app/styles/editor.css), and their rule (display:grid; justify-items:center) reached every thumbnail frame:
// the card shrank to the frame's height and the frame's white showed down both sides of it.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

module.exports = (t) => {
  const files = [
    ...fs.readdirSync(path.join(ROOT, "app/styles")).filter((f) => f.endsWith(".css")).map((f) => `app/styles/${f}`),
    "app/design/design.css",
  ];
  // every selector that names the class "paper" itself (not papers, papersw, papername and the like)
  const named = [];
  for (const f of files) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/([^{}]+)\{/g)) {
      for (const sel of m[1].split(",")) if (/\.paper(?![\w-])/.test(sel)) named.push(`${f}: ${sel.trim()}`);
    }
  }
  const stray = named.filter((s) => !/\.art\.paper(?![\w-])/.test(s));
  t.ok("only the thumbnail frame (.art.paper) is styled through the class paper", stray.length === 0, stray.join(" | "));
  t.ok("the thumbnail frame keeps its paper look", named.some((s) => s.startsWith("app/styles/host.css") && s.includes(".art.paper")));

  // the editor's paper buttons go by a name of their own
  const panels = read("components/EditorPanels.tsx");
  t.eq("the editor's paper buttons are .paperopt", (panels.match(/className="paperopt"/g) || []).length, 3);
  t.ok("no editor button is called paper", !/className="paper"/.test(panels));
  t.ok("the editor styles .paperopt as it styled its buttons", /\.paperopt\{display:grid;justify-items:center;/.test(read("app/styles/editor.css")));
};
