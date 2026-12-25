// The ten language packs: every phrase, occasion, function name and sample is there, in the right alphabet,
// with the English placeholders kept, and nothing left untranslated.
module.exports = ({ eq, ok, load }) => {
  const L = load("lib/langs.ts");
  const { PACKS, packOf } = load("lib/lang/index.ts");
  const { G } = load("lib/i18n.ts");
  const D = load("lib/designs.ts");
  const { EVENT_KINDS } = load("lib/details.ts");
  // the templates' and the card editor's own lines, keyed by their English text
  const phrases = new Set();
  const walk = (v) => {
    if (!v || typeof v !== "object") return;
    if (typeof v.en === "string" && Object.keys(v).every((k) => ["en", "hi", "mr"].includes(k))) return void phrases.add(v.en);
    Object.values(v).forEach(walk);
  };
  walk(load("lib/templates.ts")); walk(load("lib/cardart.ts"));
  const EN = {
    guest: G.en,
    occ: Object.fromEntries(D.cats.map((c) => [c.id, c.en])),
    events: Object.fromEntries(EVENT_KINDS.map((e) => [e.id, e.en])),
    phrases: Object.fromEntries([...phrases].map((p) => [p, p])),
  };
  const holes = (s) => (s.match(/\{[a-z+]+\}/gi) || []).map((h) => h.replace("{occ+}", "{occ}")).sort();
  // words every language writes the same way (festivals, a greeting, a chant, a saying)
  const SAME = new Set(["Haldi", "Sangeet", "Puja", "Diwali", "Holi", "Ganesh Chaturthi", "Navratri", "Eid", "Eid Mubarak", "Baby shower", "Party",
    "॥ गणपती बाप्पा मोरया ॥", "Bura na mano, Holi hai"]);
  const newLangs = L.LANGS.filter((l) => L.isNewLang(l.id)).map((l) => l.id);
  eq("a pack for each new language", Object.keys(PACKS).sort(), [...newLangs].sort());
  eq("no pack for the first three", ["en", "hi", "mr"].map((l) => packOf(l)), [undefined, undefined, undefined]);
  for (const id of newLangs) {
    const p = PACKS[id], script = L.scriptOf(id), indic = script !== "latn";
    const text = (where, en, v) => {
      if (typeof v !== "string" || !v.trim()) return ok(`${id} ${where}: missing`, false);
      eq(`${id} ${where}: placeholders`, holes(v), holes(en));
      if (indic) {
        // written in the language's own alphabet, with no letters of another Indian alphabet mixed in
        ok(`${id} ${where}: in its alphabet`, L.scriptOfText(v) === script && [...v].every((c) => ["latn", script].includes(L.scriptOfText(c))), v);
        // no English left behind: the only Latin words are the brand (placeholders aside)
        const latin = v.replace(/\{[a-z+]+\}/gi, "").match(/[A-Za-z]+/g) || [];
        ok(`${id} ${where}: no English words`, latin.every((w) => w === "Nimantran"), latin.join(" "));
      } else {
        ok(`${id} ${where}: translated`, v !== en || SAME.has(en), v);
        ok(`${id} ${where}: in Latin letters`, L.scriptOfText(v) === "latn" || SAME.has(en), v);
      }
    };
    for (const part of ["guest", "occ", "events", "phrases"]) {
      eq(`${id} ${part}: same keys as English`, Object.keys(p[part]).sort(), Object.keys(EN[part]).sort());
      for (const [k, en] of Object.entries(EN[part])) text(`${part}.${k}`, en, p[part][k]);
    }
    if (p.occArt) {
      eq(`${id} occArt: every occasion`, Object.keys(p.occArt).sort(), Object.keys(EN.occ).sort());
      ok(`${id}: {occ+} only with articles`, Object.values(p.phrases).some((v) => v.includes("{occ+}")));
    } else ok(`${id}: no {occ+} without articles`, !Object.values(p.phrases).some((v) => v.includes("{occ+}")));
    eq(`${id} samples: every occasion`, Object.keys(p.samples).sort(), [...D.SAMPLE_OCCASIONS].sort());
    for (const occ of D.SAMPLE_OCCASIONS) {
      const en = D.sampleFor(occ, "en"), s = p.samples[occ] || {};
      for (const f of ["n1", "time_text", "venue", "msg"]) text(`samples.${occ}.${f}`, "-", s[f]);
      ok(`${id} samples.${occ}.n2: present exactly when English has one`, !!s.n2 === !!en.n2, JSON.stringify(s.n2));
      if (s.n2) text(`samples.${occ}.n2`, "-", s.n2);
    }
    for (const f of ["n1", "n2", "time_text", "venue", "msg"]) text(`long.${f}`, "-", p.long[f]);
    ok(`${id} long message is long`, p.long.msg.length >= 120, String(p.long.msg.length));
    text("names", "-", p.names);
    ok(`${id} names: two names joined by &`, / & /.test(p.names), p.names);
    const t = p.time;
    ok(`${id} time: clock`, ["period", "ampm", "24h"].includes(t.clock));
    ok(`${id} time: from/range`, t.from.includes("{t}") && t.range.includes("{a}") && t.range.includes("{b}"));
    if (t.clock === "period") ok(`${id} time: periods through the day`, Array.isArray(t.periods) && t.periods.length >= 4 && t.periods.every(([h], i, a) => !i || h > a[i - 1][0]));
    if (t.clock === "ampm") ok(`${id} time: am/pm words`, Array.isArray(t.ampm) && t.ampm.length === 2);
    if (t.article) ok(`${id} time: articles for one o'clock and the rest`, t.article.length === 2 && t.article.every((a) => typeof a === "string" && a));
  }
};
