// Grown-ups pages, owner decisions 2026-12-17:
//   · which prints show, and in what order, is set in one file: hub/extras-config.js (a game left out shows all);
//   · a page that doesn't fit one phone screen continues on page 2, 3… (extras/index.html?page=2).
// Page 1 = up to 6 prints, the book and up to 3 folded cards (2 when a pager is needed); each later page = up to 6 more (prints first).
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");

const CONFIG = path.join(ROOT, "hub", "extras-config.js");
const readConfig = () => {
  const box = {};
  vm.runInNewContext(fs.readFileSync(CONFIG, "utf8"), box);
  return box.EXTRAS_PRINTS;
};
const hubApps = () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  return vm.runInNewContext(html.match(/const APPS = (\[[\s\S]*?\n\]);/)[1]);
};
const WITH_EXTRAS = hubApps().filter((a) => a.extras);

test("the config names only real games and real print files", () => {
  const config = readConfig();
  expect(config && typeof config).toBe("object");
  for (const [id, names] of Object.entries(config)) {
    expect(WITH_EXTRAS.map((a) => a.id), id).toContain(id);
    expect(names.length, id).toBeGreaterThan(0);
    expect(new Set(names).size, `${id}: no print twice`).toBe(names.length);
    for (const n of names) {
      expect(fs.existsSync(path.join(ROOT, "apps", id, "extras", `print-${n}.html`)), `${id}: print-${n}.html`).toBe(true);
    }
  }
});

test("the config is published with the site", () => {
  const script = fs.readFileSync(path.join(ROOT, "tools", "build-site.sh"), "utf8");
  expect(script).toMatch(/SITE_PATHS=\([^)]*\bhub\b/);
});

for (const app of WITH_EXTRAS) {
  test(`${app.name}: the prints shown follow the config`, async ({ page }) => {
    await prepare(page);
    await page.goto(`/apps/${app.id}/extras/index.html`);
    const all = await page.evaluate(() => PRINTS.map((p) => p.href));
    const chosen = readConfig()[app.id];
    const want = chosen ? chosen.map((n) => `print-${n}.html`) : all;
    const shown = await page.locator("#prints a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(shown).toEqual(want.slice(0, 6));
  });
}

// A stub of Shape Friends' page with more prints and cards than fit one page.
async function stubBig(page, { prints = 8, crafts = 9 } = {}) {
  const dir = path.join(ROOT, "apps", "shape-friends", "extras");
  let html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  html = html.replace("const PRINTS = [", "const PRINTS = [" + Array.from({ length: prints - 5 }, (_, i) =>
    `{ href: "print-extra-${i + 1}.html", name: "Extra ${i + 1}", kind: "Test", art: '<circle cx="50" cy="50" r="30"/>' },`).join(""));
  html = html.replace(/\nconst CRAFTS = \[/, "\nconst CRAFTS = [" + Array.from({ length: crafts - 3 }, (_, i) =>
    `{ e: "⭐", name: "Card ${i + 1}", from: "Flat shapes", need: ["paper", "crayons"], steps: ["Draw.", "Talk."] },`).join(""));
  html = html.replace(/\nconst ACTIVITIES = \[[\s\S]*?\n\];/, "\nconst ACTIVITIES = [];");   // only the stub cards count here
  const names = ["flat-shapes", "solid-shapes", "match-shapes", "build-a-truck", "shape-hunt",
    ...Array.from({ length: prints - 5 }, (_, i) => `extra-${i + 1}`)];
  await page.route("**/apps/shape-friends/extras/index.html*", (r) => r.fulfill({ contentType: "text/html", body: html }));
  await page.route("**/hub/extras-config.js", (r) => r.fulfill({ contentType: "text/javascript",
    body: `var EXTRAS_PRINTS = { "shape-friends": ${JSON.stringify(names)} };` }));
}

test("more than fits: the rest continue on page 2, 3…, every page fits a phone, Next and Back work", async ({ page, isMobile }) => {
  await prepare(page);
  await stubBig(page, { prints: 8, crafts: 9 });   // 8 prints + 9 cards → p1: 6 prints + 2 cards; p2: 2 prints + 4 cards; p3: 3 cards
  await page.goto("/apps/shape-friends/extras/index.html");
  await expect(page.locator("#prints a")).toHaveCount(6);
  await expect(page.locator("#crafts details")).toHaveCount(2);
  await expect(page.locator(".book")).toBeVisible();
  await expect(page.locator(".pager")).toContainText("Page 1 of 3");

  await page.locator(".pager a.next").click();
  await expect(page).toHaveURL(/[?&]page=2\b/);
  await expect(page.locator("#prints a")).toHaveCount(2);
  await expect(page.locator("#prints a").first()).toHaveAttribute("href", "print-extra-2.html");   // print 6 of 8 (extra-1) stayed on page 1
  await expect(page.locator("#crafts details")).toHaveCount(4);
  await expect(page.locator(".book")).toBeHidden();
  await expect(page.locator(".pager")).toContainText("Page 2 of 3");

  await page.locator(".pager a.next").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/[?&]page=3\b/);
  await expect(page.locator("#prints a")).toHaveCount(0);
  await expect(page.locator("#printsTitle")).toBeHidden();
  await expect(page.locator("#crafts details")).toHaveCount(3);
  await expect(page.locator(".pager a.next")).toHaveCount(0);

  for (let n = 3; n >= 1; n--) {
    await expect(page.locator(".pager")).toContainText(`Page ${n} of 3`);   // the page has loaded
    if (isMobile) {
      // The web font may not load, and some devices' own font is wide (GitHub's machines, for one).
      await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });
      const { bottom, height } = await page.evaluate(() =>
        ({ bottom: document.querySelector("main").getBoundingClientRect().bottom, height: innerHeight }));
      expect(bottom, `page ${n} fits a phone`).toBeLessThanOrEqual(height);
      for (const h of await page.locator(".pager a").evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) {
        expect(h).toBeGreaterThanOrEqual(44);
      }
    }
    if (n > 1) await page.locator(".pager a.prev").click();
  }
  await expect(page.locator(".pager")).toContainText("Page 1 of 3");
  await expect(page.locator(".pager a.prev")).toHaveCount(0);
});

test("a page number out of range shows page 1", async ({ page }) => {
  await prepare(page);
  await stubBig(page);
  for (const q of ["?page=99", "?page=0", "?page=x"]) {
    await page.goto(`/apps/shape-friends/extras/index.html${q}`);
    await expect(page.locator(".pager"), q).toContainText("Page 1 of");
    await expect(page.locator(".book"), q).toBeVisible();
  }
});

test("with no config file, every print shows", async ({ page }) => {
  await prepare(page);
  await page.route("**/hub/extras-config.js", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto("/apps/shape-friends/extras/index.html");
  const all = await page.evaluate(() => PRINTS.length);
  await expect(page.locator("#prints a")).toHaveCount(Math.min(all, 6));
});

test("when everything fits one page there is no pager", async ({ page }) => {
  await prepare(page);
  await stubBig(page, { prints: 5, crafts: 3 });
  await page.goto("/apps/shape-friends/extras/index.html");
  await expect(page.locator("#crafts details")).toHaveCount(3);
  await expect(page.locator(".pager")).toHaveCount(0);
});
