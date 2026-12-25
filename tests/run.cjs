// node tests/run.cjs [name...]: runs the checks in tests/checks (all, or those whose file name contains a name).
// Prints each failure and a summary; exits 1 if anything failed.
const fs = require("fs"), path = require("path");
const load = require("./load.cjs");
let pass = 0; const fails = [];
const show = (v) => JSON.stringify(v);
const t = {
  load,
  eq: (name, got, want) => (show(got) === show(want) ? pass++ : fails.push(`${name}: got ${show(got)}, want ${show(want)}`)),
  ok: (name, cond, info = "") => (cond ? pass++ : fails.push(name + (info ? `: ${info}` : ""))),
};
const only = process.argv.slice(2);
const dir = path.join(__dirname, "checks");
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".cjs")).sort()) {
  if (only.length && !only.some((o) => f.includes(o))) continue;
  try { require(path.join(dir, f))(t); } catch (e) { fails.push(`${f} threw: ${String(e.stack).split("\n").slice(0, 4).join(" | ")}`); }
}
for (const f of fails.slice(0, 60)) console.log("FAIL " + f);
if (fails.length > 60) console.log(`… and ${fails.length - 60} more`);
console.log(fails.length ? `${fails.length} failed, ${pass} passed` : `ALL PASSED (${pass})`);
process.exit(fails.length ? 1 : 0);
