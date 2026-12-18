// "Do it together": hands-on activities on every game's grown-ups page (table ACTIVITIES; owner 2026-12-17).
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { REFERENCE_HOSTS, SMALL_PARTS } = require("./rules");

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const APPS = vm.runInNewContext(html.match(/const APPS = (\[[\s\S]*?\n\]);/)[1]).filter((a) => a.extras);

for (const app of APPS) {
  test.describe(`${app.name} activities`, () => {
    const url = `/apps/${app.id}/extras/index.html`;

    test("each card is complete, safe, and cites only known sources", async ({ page }) => {
      await prepare(page);
      await page.goto(url);
      const { ACTIVITIES, names } = await page.evaluate(() => ({ ACTIVITIES, names: PRINTS.map((p) => p.name) }));
      expect(ACTIVITIES.length).toBeGreaterThanOrEqual(2);
      for (const a of ACTIVITIES) {
        expect(a.e && a.name && a.time && a.ages && a.older, a.name).toBeTruthy();
        expect(["free", "$", "$$", "$$$"], a.name).toContain(a.cost);
        expect(a.need.length, a.name).toBeGreaterThanOrEqual(1);
        expect(a.steps, a.name).toHaveLength(3);
        expect(a.say, a.name).toHaveLength(3);
        if (a.from) expect(names, a.name).toContain(a.from);
        const words = [a.name, a.older, ...a.need, ...a.steps, ...a.say].join(" ");
        expect(words, a.name).not.toMatch(SMALL_PARTS);
        expect(words, a.name).not.toMatch(/paper ?clips?|elastic|rubber band|\btorch\b|\bmiles?\b|\bcolor/i);
        for (const s of a.src) {
          const u = new URL(s.u);
          expect(u.protocol, s.u).toBe("https:");
          expect(u.search, s.u).toBe("");
          expect(REFERENCE_HOSTS, s.u).toContain(u.hostname);
        }
      }
    });

    test("still fits a phone when the web font can't load and the device's own font is wide", async ({ page, isMobile }) => {
      test.skip(!isMobile, "a phone layout check");
      await prepare(page);
      for (let n = 1, pages = 1; n <= pages; n++) {
        await page.goto(`${url}?page=${n}`);
        await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });
        pages = await page.evaluate(() => PAGES.length);
        const r = await page.evaluate(() => ({ b: document.querySelector("main").getBoundingClientRect().bottom, h: innerHeight }));
        expect.soft(r.b, `page ${n}`).toBeLessThanOrEqual(r.h);
      }
    });

    test("every activity and project shows once, every page fits a phone, and cards open", async ({ page, isMobile }) => {
      await prepare(page);
      await page.goto(url);
      const want = await page.evaluate(() => ({ a: ACTIVITIES.map((x) => x.name), c: CRAFTS.map((x) => x.name),
        p: SHOWN.map((x) => x.href), pages: PAGES.length }));
      const got = { a: [], c: [], p: [] };
      for (let n = 1; n <= want.pages; n++) {
        await page.goto(`${url}?page=${n}`);
        got.a.push(...await page.locator("#activities summary b").allTextContents());
        got.c.push(...await page.locator("#crafts summary b").allTextContents());
        got.p.push(...await page.locator("#prints a").evaluateAll((as) => as.map((x) => x.getAttribute("href"))));
        if (isMobile) {
          const r = await page.evaluate(() => ({ b: document.querySelector("main").getBoundingClientRect().bottom, h: innerHeight }));
          expect(r.b, `page ${n}`).toBeLessThanOrEqual(r.h);
        }
      }
      expect(got).toEqual({ a: want.a, c: want.c, p: want.p });

      await page.goto(url);
      const card = page.locator("#activities details").first();
      await card.locator("summary").click();
      await expect(card.locator("ol li")).toHaveCount(3);
      await expect(card.locator("ol li").first()).toBeVisible();
      for (const l of await page.locator("#activities a").evaluateAll((as) => as.map((x) => ({ rel: x.rel, t: x.target })))) {
        expect(l.t).toBe("_blank");
        expect(l.rel).toContain("noopener");
        expect(l.rel).toContain("noreferrer");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  });
}
