// The database's list of invitation languages is the registry's, in setup.sql and in the migration alike.
const fs = require("fs");
const path = require("path");
module.exports = ({ eq, load }) => {
  const ids = load("lib/langs.ts").LANGS.map((l) => l.id);
  for (const f of ["supabase/setup.sql", "supabase/migrations/2026-12-21-languages.sql"]) {
    const sql = fs.readFileSync(path.join(__dirname, "../..", f), "utf8");
    const m = [...sql.matchAll(/add constraint invites_lang_check\s+check \(lang in \(([^)]*)\)\)/g)];
    eq(`${f}: one language check`, m.length, 1);
    eq(`${f}: the thirteen languages`, m[0] ? m[0][1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")) : [], ids);
  }
  const setup = fs.readFileSync(path.join(__dirname, "../../supabase/setup.sql"), "utf8");
  eq("setup.sql: no older inline language check", /check \(lang in \('en','hi','mr'\)\)/.test(setup), false);
};
