// node tests/e2e.cjs [lang[:Template]...]: an invitation in each language, made the way a host makes one.
// Needs the local stack (bash tests/stack/up.sh) and the dev server (BASE_URL, default http://localhost:3100).
// As the test host, for each language (default: the ten newer ones, each on its own template): start a new
// invitation in the wizard on that template, pick the language, save the draft, check the studio reopens it in
// that language, publish it (on the local database, as an admin would), then open its guest page as a guest and
// fetch the picture chat apps show with its link.
// The card and the page must carry that language's words and no English: none of the English guest-page strings
// and none of the lines the same template shows in English. The invitations are deleted afterwards.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const load = require("./load.cjs");

const BASE = process.env.BASE_URL || "http://localhost:3100";
const { G } = load("lib/i18n.ts");
const { sampleFor, designBy } = load("lib/designs.ts");
const { isLang } = load("lib/langs.ts");

const TEMPLATES = {
  gu: "Garba Raas", ta: "Ivory Edition", kn: "Golden Hour", te: "Bappa Morya", ml: "Silver Laurels",
  bn: "Deepavali", pa: "Royal Portico", es: "Confetti Night", "es-MX": "Oh Baby", de: "Winter Wreath",
};
const runs = (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TEMPLATES)).map((a) => {
  const [l, t] = a.split(":");
  if (!isLang(l)) throw new Error(`not a language: ${l}`);
  return { l, t: t || TEMPLATES[l] || "Shubh Vivah" };
});

const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-U", "postgres", "-d", "nm", "-v", "ON_ERROR_STOP=1", "-qAtc", q], { encoding: "utf8" }).trim();
const norm = (s) => s.replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A phrase found as whole words: not run into other letters (so "Cancel" is not found in "Cancelar"). */
const has = (text, phrase) => new RegExp(`(?<![\\p{L}\\p{M}])${esc(phrase)}(?![\\p{L}\\p{M}])`, "u").test(text);
/** English words: a phrase with a run of three Latin letters (ornaments, numbers and "&" are not English). */
const english = (s) => /[A-Za-z]{3,}/.test(s);

/** Words a language uses as its own, though English has them too: Spanish says "baby shower" (lib/lang/es.ts). */
const OWN_WORDS = { es: ["Baby shower"], "es-MX": ["Baby shower"] };
/** The English guest-page strings as phrases: placeholders split a string; the brand alone is not English. */
const EN_GUEST = [...new Set(Object.values(G.en).flatMap((v) => v.split(/\{\w+\}/)).map((f) => f.replace(/^[\s,.!?:;…]+|[\s,.!?:;…]+$/g, "")))]
  .filter((f) => english(f) && f !== "Nimantran");

// Everything a person can read on the page or hear from a screen reader: text, and the labelling attributes.
const readable = () => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n.nodeType === 1 && ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) out.push(n.nodeValue); continue; }
    for (const a of ["aria-label", "title", "placeholder", "alt", "aria-description"]) if (n.getAttribute(a)) out.push(n.getAttribute(a));
    if (n.matches('input[type="submit"], input[type="button"]') && n.value) out.push(n.value);
  }
  return out;
};
/** A card's lines: the text of each element with no element inside it. */
const cardLines = (el) => [...el.querySelectorAll("*")].filter((n) => n.children.length === 0 && n.textContent.trim()).map((n) => n.textContent.trim());

(async () => {
  const browser = await chromium.launch();
  const host = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const page = await host.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`page error: ${e.message.slice(0, 160)}`));
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 180000 });
  await page.fill("#email", "owner1@example.com");
  await page.fill("#password", "password123");
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 }), page.click("button[type=submit]")]);

  const made = [];
  let fails = 0, passes = 0;
  const check = (label, ok, detail = "") => {
    if (ok) passes++;
    else { fails++; console.log(`FAIL ${label}${detail ? `: ${detail}` : ""}`); }
    return ok;
  };
  try {
    for (const { l, t } of runs) {
      const occ = designBy(t).c;
      const want = sampleFor(occ, l);
      await page.goto(`${BASE}/studio/new?d=${encodeURIComponent(t)}&step=occasion`, { waitUntil: "networkidle", timeout: 180000 });
      // The template's own English lines, before the language changes: none may reach the guest page.
      const enLines = (await page.$eval(".gcard", cardLines)).filter(english);
      const radio = page.locator(`input[name="lang"][value="${l}"]`);
      if (!check(`${l}: the wizard offers the language`, (await radio.count()) === 1)) continue;
      await page.locator(`label:has(input[name="lang"][value="${l}"])`).click();
      check(`${l}: the language is chosen`, await radio.isChecked());
      await page.waitForFunction((n1) => document.querySelector(".gcard")?.textContent.includes(n1), want.n1, { timeout: 10000 }).catch(() => {});
      check(`${l}: the card switches to the language's sample wording`, (await page.$eval(".gcard", (el) => el.textContent)).includes(want.n1), want.n1);

      await Promise.all([
        page.waitForURL(/\/studio\/[0-9a-f-]{36}/, { timeout: 120000 }),
        page.click('button[title="Save draft (Ctrl+S)"]'),
      ]);
      await page.waitForLoadState("networkidle");
      const id = page.url().match(/\/studio\/([0-9a-f-]{36})/)[1];
      made.push(id);
      check(`${l}: saved in the language`, sql(`select lang from public.invites where id = '${id}'`) === l);
      check(`${l}: the studio reopens it in the language`, await page.locator(`input[name="lang"][value="${l}"]`).isChecked());
      check(`${l}: the reopened card keeps the wording`, (await page.$eval(".gcard", (el) => el.textContent)).includes(want.n1));

      const slug = sql(`update public.invites set status = 'published', published_at = now(), publish_source = 'admin' where id = '${id}' returning slug`).split("\n")[0];
      const guest = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: "reduce" });
      const gp = await guest.newPage();
      gp.on("pageerror", (e) => errors.push(`${l} guest page error: ${e.message.slice(0, 160)}`));
      await gp.goto(`${BASE}/i/${slug}`, { waitUntil: "networkidle", timeout: 180000 });
      check(`${l}: the guest page is in the language`, (await gp.locator(`.guestpage[lang="${l}"]`).count()) === 1);
      const text = norm((await gp.evaluate(readable)).join("\n") + "\n" + (await gp.title()));
      const card = norm(await gp.$eval(".gcard", (el) => el.textContent));
      check(`${l}: the card carries the names`, card.includes(norm(want.n1)), want.n1);
      check(`${l}: the card carries the message`, card.includes(norm(want.msg)), want.msg);
      for (const k of ["h", "send", "yes", "no"]) check(`${l}: the page says ${k}`, text.includes(norm(G[l][k])), G[l][k]);
      const leaks = [...EN_GUEST, ...enLines].filter((p) => has(text, norm(p)) && !(OWN_WORDS[l] ?? []).includes(p));
      check(`${l}: no English on the guest page`, leaks.length === 0, leaks.map((p) => JSON.stringify(p)).join(", "));
      // The picture chat apps show with the link: drawn for every language (it letters the Latin lines only).
      const pic = await gp.request.get(`${BASE}/i/${slug}/poster`, { timeout: 180000 });
      check(`${l}: the share picture is drawn`, pic.status() === 200 && /^image\/(jpeg|png)$/.test(pic.headers()["content-type"] ?? ""), `${pic.status()} ${pic.headers()["content-type"]}`);
      await guest.close();
      console.log(`${l} (${t}): ${fails ? "checked" : "ok"}`);
    }
  } finally {
    if (made.length) sql(`delete from public.invites where id in (${made.map((i) => `'${i}'`).join(",")})`);
    await browser.close();
  }
  for (const e of errors) check("no script errors", false, e);
  console.log(fails ? `E2E FAILED (${fails} failed, ${passes} passed)` : `E2E PASSED (${passes})`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
