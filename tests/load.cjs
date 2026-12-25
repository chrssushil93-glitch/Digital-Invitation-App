// Loads the app's TypeScript modules in plain Node for the checks: TypeScript is transpiled on the fly
// (no type checking; `npx tsc --noEmit` does that), "@/" is the repository root, and CSS imports are empty.
const fs = require("fs"), path = require("path"), Module = require("module");
const ts = require("typescript");
const ROOT = path.resolve(__dirname, "..");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (req, parent, ...rest) {
  if (req.startsWith("@/")) req = path.join(ROOT, req.slice(2));
  try { return resolve.call(this, req, parent, ...rest); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { return resolve.call(this, req + ext, parent, ...rest); } catch {} }
    throw e;
  }
};
const opts = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true };
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, file) => m._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: opts, fileName: file }).outputText, file);
require.extensions[".css"] = () => {};
module.exports = (p) => require(path.join(ROOT, p));
