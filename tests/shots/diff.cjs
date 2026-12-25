// node diff.cjs <dirA> <dirB>: compares same-named PNGs pixel by pixel.
const fs = require("fs"), path = require("path");
const { PNG } = require("pngjs");
const [a, b] = process.argv.slice(2);
let same = 0, diff = [], missing = [];
for (const f of fs.readdirSync(a).filter((f) => f.endsWith(".png")).sort()) {
  if (!fs.existsSync(path.join(b, f))) { missing.push(f); continue; }
  const A = PNG.sync.read(fs.readFileSync(path.join(a, f))), B = PNG.sync.read(fs.readFileSync(path.join(b, f)));
  if (A.width !== B.width || A.height !== B.height) { diff.push(`${f} size ${A.width}x${A.height} vs ${B.width}x${B.height}`); continue; }
  let px = 0, max = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d) { px++; max = Math.max(max, d); }
  }
  if (px) diff.push(`${f} ${px}px max ${max}`); else same++;
}
console.log(`same ${same}, different ${diff.length}, missing ${missing.length}`);
for (const d of diff.slice(0, Number(process.env.SHOW || 15))) console.log("  " + d);
for (const m of missing.slice(0, 5)) console.log("  missing " + m);
process.exit(diff.length || missing.length ? 1 : 0);
