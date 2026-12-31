// node tests/thumbs.cjs: every design picture (.art, components/DesignArt.tsx) is the card's own shape, 9:16,
// shows the whole card edge to edge, and is the same size as the others in its list; on desktop and on a phone.
// Needs the local stack (bash tests/stack/up.sh) and the dev server (BASE_URL, default http://localhost:3100).
// First the share picture of a scene invitation (Royal Portico, published for the run): its card panel is the whole
// 9:16 card, as the guest sees it. Then the pages: sign-in (its fan of designs), the template gallery and a template's
// preview ("More … designs"), the Midnight Club's start page and the design system's cards; as the test host (owner1,
// given a draft and made a local admin for the run): the studio home with its draft, live list and designs to start
// from, my invitations, the wizard's template step and the admin lists; as owner2 (no invitations yet) the studio's
// first-visit fan. What the run added (the draft, the published invitation, the admin row) is removed afterwards.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const path = require("path");
const sharp = require("sharp");

const BASE = process.env.BASE_URL || "http://localhost:3100";
const sql = (q) => execFileSync("psql", ["-h", "127.0.0.1", "-U", "postgres", "-d", "nm", "-v", "ON_ERROR_STOP=1", "-qAtc", q], { encoding: "utf8" }).trim();

/** Every design picture on the page: its layout size (transforms such as a tilt aside), what fills it, and its list. */
const measure = () => {
  const lists = new Map();
  return [...document.querySelectorAll(".art")].filter((a) => a.offsetWidth > 0 && a.getClientRects().length).map((a, i) => {
    const doc = a.classList.contains("docart");
    const kid = a.querySelector(doc ? ":scope > .gcard" : ":scope > svg");
    // a picture outside any list (a page's one poster, a style guide's samples) stands alone
    const box = a.closest(".tgrid, .tpgrid, .tvmore, .picks, .itiles, .livelist, .authfan, .firstart, .resumeart, table, ul, ol") || a;
    if (!lists.has(box)) lists.set(box, box === a ? `alone#${i}` : `${box.tagName.toLowerCase()}.${[...box.classList].join(".")}#${lists.size}`);
    const vb = !doc && kid && kid.viewBox ? kid.viewBox.baseVal : null;
    return {
      name: a.getAttribute("aria-label") || kid?.getAttribute("aria-label") || "?", cls: a.className.replace(/\s+/g, " ").trim(), list: lists.get(box),
      w: a.offsetWidth, h: a.offsetHeight, iw: a.clientWidth, ih: a.clientHeight,
      // a card (an HTML element) has a layout size; a drawing (svg) fills the frame by its style, so its own shape counts
      kid: kid ? { w: kid.offsetWidth ?? null, h: kid.offsetHeight ?? null, mt: getComputedStyle(kid).marginTop } : null,
      vb: vb && vb.width ? vb.width / vb.height : null,
    };
  });
};

(async () => {
  const browser = await chromium.launch();
  let fails = 0, passes = 0, seen = 0;
  const check = (label, ok, detail = "") => {
    if (ok) passes++;
    else { fails++; if (fails <= 40) console.log(`FAIL ${label}${detail ? `: ${detail}` : ""}`); }
  };
  /** The page's pictures: each 9:16, filled from edge to edge, and each list's pictures one size. */
  const look = async (page, where) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const arts = await page.evaluate(measure);
    seen += arts.length;
    console.log(`${where}: ${arts.length} pictures`);
    check(`${where}: shows design pictures`, arts.length > 0);
    for (const a of arts) {
      const it = `${where}: ${a.name} (${a.cls})`;
      check(`${it} is 9:16`, Math.abs(a.h - (a.w * 16) / 9) <= 1.5, `${a.w}x${a.h}`);
      if (!a.kid) { check(`${it} has a picture`, false); continue; }
      if (a.cls.includes("docart")) {
        // the card fills the frame: its size, and it starts at the top (not pulled up and cropped)
        check(`${it}: the card fills the frame`, Math.abs(a.kid.w - a.iw) <= 1 && Math.abs(a.kid.h - a.ih) <= 1.5, `card ${a.kid.w}x${a.kid.h} in ${a.iw}x${a.ih}`);
        check(`${it}: the whole card shows`, parseFloat(a.kid.mt) === 0, `margin-top ${a.kid.mt}`);
      } else {
        check(`${it}: the drawing is 9:16 (no bands)`, a.vb !== null && Math.abs(a.vb - 9 / 16) < 0.006, `drawn ${a.vb && a.vb.toFixed(4)}`);
      }
    }
    const by = new Map();
    for (const a of arts) by.set(a.list, [...(by.get(a.list) ?? []), a]);
    for (const [list, xs] of by) {
      const ws = xs.map((a) => a.w);
      check(`${where}: the pictures in ${list} are one size`, Math.max(...ws) - Math.min(...ws) <= 1, ws.join(","));
    }
    return arts.length;
  };
  const signIn = async (ctx, email) => {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 180000 });
    await page.fill("#email", email);
    await page.fill("#password", "password123");
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 }), page.click("button[type=submit]")]);
    return page;
  };

  const owner = sql("select id from auth.users where email = 'owner1@example.com'");
  const sceneSlug = `thumbsc${Date.now()}`;
  const added = []; // invitations this run adds
  let madeAdmin = false;
  try {
    added.push(sql(`insert into public.invites (owner, slug, n1, n2, occ, design, status) values ('${owner}', 'thumbs' || floor(random() * 1e9)::bigint, 'Asha', 'Vikram', 'wedding', 'Rang Mahal', 'draft') returning id`).split("\n")[0]);
    madeAdmin = sql(`insert into public.admins (user_id) values ('${owner}') on conflict do nothing returning user_id`) !== "";
    added.push(sql(`insert into public.invites (owner, slug, n1, n2, occ, design, status, published_at) values ('${owner}', '${sceneSlug}', 'Asha', 'Vikram', 'wedding', 'Royal Portico', 'published', now()) returning id`).split("\n")[0]);

    // the share picture (lib/og/cardshare.tsx, 1200 x 630): the card panel 84 from the left, centred, here the whole 9:16 card
    const res = await fetch(`${BASE}/i/${sceneSlug}/poster`);
    check("the scene invitation's share picture is drawn", res.ok, String(res.status));
    if (res.ok) {
      const pic = Buffer.from(await res.arrayBuffer());
      const [pw, ph, inset] = [315, 560, 12];
      const top = Math.round((630 - ph) / 2);
      const area = { left: 84 + inset, top: top + inset, width: pw - 2 * inset, height: ph - 2 * inset };
      // compared at a sixth of the size: the picture's own resampling and compression wash out, a different framing does not
      // (the whole card: about 4 of 255; the card cropped into a 3:4 panel: about 34)
      const [sw, sh] = [Math.round(area.width / 6), Math.round(area.height / 6)];
      const got = await sharp(pic).removeAlpha().extract(area).resize(sw, sh, { fit: "fill" }).raw().toBuffer();
      const card = await sharp(path.join(__dirname, "..", "public/scenes/portico/thumb.webp")).resize(pw, ph, { fit: "cover" }).png().toBuffer();
      const want = await sharp(card).removeAlpha().extract({ left: inset, top: inset, width: area.width, height: area.height })
        .resize(sw, sh, { fit: "fill" }).raw().toBuffer();
      let diff = 0;
      for (let i = 0; i < got.length; i++) diff += Math.abs(got[i] - want[i]);
      const mean = diff / got.length;
      check("the share picture shows the scene's whole 9:16 card", mean < 10, `mean difference ${mean.toFixed(1)} of 255`);
    }

    for (const [w, h, tag] of [[1280, 900, "desktop"], [390, 844, "phone"]]) {
      const guest = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
      const gp = await guest.newPage();
      await gp.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 180000 });
      if (tag === "desktop") await look(gp, `${tag} sign-in`); // the fan shows beside the form on wide screens only
      await gp.goto(`${BASE}/templates`, { waitUntil: "networkidle", timeout: 180000 });
      await look(gp, `${tag} gallery`);
      await gp.locator(".tplopen:has(.art.docart)").first().click();
      await gp.waitForSelector(".tvmore .art", { timeout: 30000 });
      await look(gp, `${tag} template preview`);
      await gp.goto(`${BASE}/create/club`, { waitUntil: "networkidle", timeout: 180000 });
      await look(gp, `${tag} club start`);
      await gp.goto(`${BASE}/design`, { waitUntil: "networkidle", timeout: 180000 });
      await look(gp, `${tag} design system`);
      await guest.close();

      const host = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
      const hp = await signIn(host, "owner1@example.com");
      for (const [url, label] of [["/studio", "studio home"], ["/studio/invitations", "my invitations"], ["/studio/new?step=template", "wizard templates"],
        ["/admin/invitations", "admin invitations"], ["/admin/settings", "admin settings"]]) {
        await hp.goto(`${BASE}${url}`, { waitUntil: "networkidle", timeout: 180000 });
        await look(hp, `${tag} ${label}`);
      }
      await host.close();

      const fresh = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
      const fp = await signIn(fresh, "owner2@example.com");
      await fp.goto(`${BASE}/studio`, { waitUntil: "networkidle", timeout: 180000 });
      await look(fp, `${tag} first visit`);
      await fresh.close();
    }
  } finally {
    if (added.length) sql(`delete from public.invites where id in (${added.map((id) => `'${id}'`).join(", ")})`);
    if (madeAdmin) sql(`delete from public.admins where user_id = '${owner}'`);
    await browser.close();
  }
  console.log(fails ? `THUMBS FAILED (${fails} failed, ${passes} passed, ${seen} pictures)` : `THUMBS PASSED (${passes}, ${seen} pictures)`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
