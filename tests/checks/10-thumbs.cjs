// Design pictures fill their frame (components/DesignArt.tsx: span.art), often in the white paper frame (class
// "paper", app/styles/host.css). The editor's paper buttons were also called "paper" (app/styles/editor.css), and
// their rule (display:grid; justify-items:center) reached every thumbnail frame: the card shrank to the frame's
// height and the frame's white showed down both sides of it.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

const names = (t) => {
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

// Every design picture in a list is the card's own shape, 9:16, and shows the whole card: a template drawn from a
// document stands in as its real card (no longer cropped to the 3:4 of the original artwork), and the original
// designs, drawn at 3:4, get a 9:16 drawing (their artwork on a taller card; the scenes a 9:16 picture of the scene).
const webpSize = (rel) => {
  const b = fs.readFileSync(path.join(ROOT, rel));
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  const v = b.readUInt32LE(21);
  return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1];
};
const cards = (t) => {
  const { designs, artSvg } = t.load("lib/designs.ts");
  const ratio = (svg) => { const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/\s+/).map(Number); return w / h; };
  const off = designs.filter((d) => !d.doc).filter((d) => Math.abs(ratio(artSvg(d, { card: true })) - 9 / 16) > 0.001).map((d) => d.n);
  t.ok("every original design has a 9:16 picture", off.length === 0, off.join(", "));
  for (const s of [...new Set(designs.filter((d) => d.s && !d.doc).map((d) => d.s))]) {
    const [w, h] = webpSize(`public/scenes/${s}/thumb.webp`);
    t.ok(`the ${s} scene's picture is 9:16`, Math.abs(w / h - 9 / 16) < 0.004 && w >= 360, `${w}x${h}`);
  }

  // the frame: 9:16 wherever a stylesheet shapes it, and a template's card fills it from the top
  const shapes = [];
  for (const f of fs.readdirSync(path.join(ROOT, "app/styles")).filter((f) => f.endsWith(".css")).map((f) => `app/styles/${f}`)) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const ar = m[2].match(/aspect-ratio:\s*([^;]+)/);
      if (ar && m[1].split(",").some((s) => /\.art(?![\w-])/.test(s))) shapes.push(`${f}: ${m[1].trim()} ${ar[1].replace(/\s+/g, "")}`);
    }
  }
  t.ok("the thumbnail frame is 9:16", shapes.some((s) => /marketing\.css: \.art 9\/16$/.test(s)), shapes.join(" | "));
  t.ok("no list gives its thumbnails another shape", shapes.every((s) => s.endsWith(" 9/16")), shapes.join(" | "));
  t.ok("a template's card is not cropped", !/\.art\.docart>\.gcard\{[^}]*margin-top:\s*-/.test(read("app/styles/invite.css")));

  // one kind of picture for every list: no "full" variant left to ask for
  const art = read("components/DesignArt.tsx");
  t.ok("DesignArt draws original designs at 9:16", /artSvg\(d, \{ card: true \}\)/.test(art));
  t.ok("DesignArt has no cropped or full variant", !/\bfull\b/.test(art.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
  const callers = [];
  for (const dir of ["app", "components"]) {
    const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).forEach((e) => {
      const rel = `${d}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.tsx$/.test(e.name) && /<DesignArt\b[^>]*\bfull\b/.test(read(rel))) callers.push(rel);
    });
    walk(dir);
  }
  t.ok("nothing asks DesignArt for a full card", callers.length === 0, callers.join(", "));
};

module.exports = (t) => { names(t); cards(t); };
