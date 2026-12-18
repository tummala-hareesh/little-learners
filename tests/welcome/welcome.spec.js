// The grown-ups landing page (welcome/index.html, the "Two hands" design reviewed 2026-12-17): what Little
// Wonderhands is, the three acts (six steps), every topic, builds itemised to a budget, devices and questions.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openHub, isCleanAmazonLink, ROOT } = require("../helpers");

const URL_PATH = "/welcome/index.html";
// Reference sources this grown-ups page may cite (owner decision 2026-12-17). Nothing else leaves the site.
const REFERENCES = new Set(["www.montessori-canada.ca", "en.wikipedia.org", "www.dcp.edu.gov.on.ca", "caringforkids.cps.ca"]);
const STEPS = ["Watch", "Play", "Explore together", "Paper and pencil", "Design it for real", "Build it for real"];
const SOON = ["Watch", "Design it for real", "Build it for real"];
const NUMBER = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];

const hubApps = () => [...fs.readFileSync(path.join(ROOT, "index.html"), "utf8")
  .matchAll(/\{ id: "([^"]+)", href: "[^"]+", e: "[^"]+", name: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));

async function open(page, url = URL_PATH) {
  await prepare(page);
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto(url);
  return problems;
}

test("loads cleanly with the logo, the top bar and every section", async ({ page }) => {
  const problems = await open(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("A big hand, a small hand, and something to wonder about.");
  await expect(page.locator("header svg").first()).toBeVisible();
  for (const id of ["how", "topics", "builds", "questions"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator("header a.play")).toBeVisible();
  await expect(page.locator("header a.play")).toHaveAttribute("href", "../index.html");
  expect(problems).toEqual([]);
});

test("the three acts show all six steps, and the unbuilt ones say coming soon", async ({ page }) => {
  await open(page);
  const how = page.locator("#how");
  for (const act of ["Learn", "Connect", "Build"]) await expect(how.locator("h3", { hasText: new RegExp(`^${act}$`) })).toHaveCount(1);
  const steps = how.locator(".step");
  await expect(steps).toHaveCount(6);
  for (const [i, name] of STEPS.entries()) {
    await expect(steps.nth(i).locator("h4")).toContainText(name);
    await expect(steps.nth(i).locator(".soon")).toHaveCount(SOON.includes(name) ? 1 : 0);
  }
});

test("every game in the playroom is a topic, with Play and grown-ups links", async ({ page }) => {
  await open(page);
  const apps = hubApps();
  expect(apps.length).toBeGreaterThan(0);
  await expect(page.locator("#topics h2")).toHaveText(`${NUMBER[apps.length][0].toUpperCase()}${NUMBER[apps.length].slice(1)} topics to start, more on the way`);
  await expect(page.locator("#topics .topic")).toHaveCount(apps.length);
  for (const { id, name } of apps) {
    const card = page.locator("#topics .topic", { has: page.locator("h3", { hasText: name }) });
    await expect(card.locator(`a[href="../apps/${id}/index.html"]`)).toHaveText("Play");
    if (fs.existsSync(path.join(ROOT, "apps", id, "extras", "index.html"))) {
      await expect(card.locator(`a[href="../apps/${id}/extras/index.html"]`)).toHaveText("Grown-ups page");
    }
  }
});

test("links stay on the site, except clean Amazon links and cited references", async ({ page }) => {
  await open(page);
  const links = await page.locator("a[href]").evaluateAll((as) => as.map((a) => ({ h: a.getAttribute("href"), rel: a.rel })));
  for (const { h, rel } of links) {
    if (h.startsWith("#")) { expect(await page.locator(h).count(), h).toBe(1); continue; }
    if (/^[a-z]+:|^\/\//i.test(h)) {
      const u = new URL(h);
      expect(isCleanAmazonLink(h) || (u.protocol === "https:" && REFERENCES.has(u.hostname)), h).toBe(true);
      expect(rel, h).toContain("noopener");
      expect(rel, h).toContain("noreferrer");
      continue;
    }
    expect(fs.existsSync(path.join(ROOT, "welcome", h.split("#")[0])), h).toBe(true);
  }
  // Every reference the page cites is listed.
  const cited = links.filter(({ h }) => /^https:/.test(h)).map(({ h }) => new URL(h).hostname);
  for (const host of REFERENCES) expect(cited, host).toContain(host);
});

test("the only money shown is the build budget bands", async ({ page }) => {
  await open(page);
  const text = await page.locator("body").innerText();
  const amounts = [...text.matchAll(/(\S+\s)?[$€£₹]\s?\d+(?:[.,]\d+)?/g)].map((m) => m[0].trim());
  expect(amounts.length).toBeGreaterThan(0);
  for (const a of amounts) expect(a, a).toMatch(/^(under|over|·) \$(5|10|20)$|^\$(5|10|20)$/);
  await expect(page.locator("#builds .cost").first()).toHaveText("$ · under $5");
});

test("the example build asks for nothing a small child could choke on", async ({ page }) => {
  await open(page);
  await expect(page.locator("#builds")).not.toContainText(/bottle.?caps?|buttons?\b|pebbles?|sequins?|\bbeads?\b|marbles?|\bcoins?\b/i);
});

test("Canadian spelling, like the rest of the site (owner 2026-12-17)", async ({ page }) => {
  await open(page);
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\bcolor|itemiz|favorite|\bcenter\b|\bpractices\b/i);
  expect(text).toMatch(/colour/);
});

// Questions take little room: the 3 most-asked show, the rest open on "See more" (owner 2026-12-17).
test("questions show the top 3, and See more opens the rest, then Show fewer folds them", async ({ page }) => {
  await open(page);
  const q = page.locator("#questions");
  const visible = () => q.locator("details.faq > summary:visible").count();
  expect(await visible()).toBe(3);
  const more = q.locator("details.more > summary");
  const total = await q.locator("details.faq").count();
  await expect(more).toHaveText(`See ${total - 3} more questions`);
  await more.click();
  expect(await visible()).toBe(total);
  await expect(more).toHaveText("Show fewer questions");
  await more.click();
  expect(await visible()).toBe(3);
});

test("Play goes to the playroom, and the playroom's grown-ups corner links back", async ({ page }) => {
  await open(page);
  await page.locator("main a", { hasText: "Open the playroom" }).first().click();
  await page.waitForFunction(() => typeof APPS !== "undefined");
  await openHub(page);
  await expect(page.locator('#panel a[href="welcome/index.html"]')).toHaveCount(1);
});

// The W in its white ball bounces off the walls of the hero's picture area, then settles home within 10–20 s
// (owner 2026-12-17). The clock is faked so the test runs instantly.
test("the logo ball bounces, then settles home within 20 seconds", async ({ page }) => {
  await page.clock.install();
  await open(page);
  const ball = page.locator(".glow .disc");
  const offset = () => ball.evaluate((d) => { const m = new DOMMatrix(getComputedStyle(d).transform); return Math.hypot(m.m41, m.m42); });
  await expect(page.locator(".glow")).not.toHaveAttribute("data-settled", "");
  const seen = [];
  for (let t = 0; t < 8; t++) { await page.clock.runFor(1000); seen.push(await offset()); }
  expect(Math.max(...seen)).toBeGreaterThan(40); // it really moves
  // It stays inside the hero while it bounces.
  const inside = await page.evaluate(() => {
    const h = document.querySelector(".hero").getBoundingClientRect(), b = document.querySelector(".glow .disc").getBoundingClientRect();
    return b.left >= h.left - 1 && b.right <= h.right + 1 && b.top >= h.top - 1 && b.bottom <= h.bottom + 1;
  });
  expect(inside).toBe(true);
  await page.clock.runFor(12000);
  await expect(page.locator(".glow")).toHaveAttribute("data-settled", "");
  expect(await offset()).toBeLessThan(0.5);
});

test("with reduced motion the logo ball starts at rest", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await open(page);
  await expect(page.locator(".glow")).toHaveAttribute("data-settled", "");
  await page.clock.runFor(1000);
  expect(await page.locator(".glow .disc").evaluate((d) => getComputedStyle(d).transform)).toBe("none");
});

test("fits the phone screen's width, keeps Play in reach, and touch targets are big enough", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await expect(page.locator("header a.play")).toBeVisible();
  const small = await page.locator("a[href]:visible, summary").evaluateAll((els) =>
    els.map((e) => [e.textContent.trim(), e.getBoundingClientRect().height]).filter(([, h]) => h > 0 && h < 44)); // 0 = folded away
  expect(small).toEqual([]);
  const tiny = await page.locator("p, li, summary, td").evaluateAll((els) =>
    els.filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent.trim().slice(0, 40)));
  expect(tiny).toEqual([]);
});

test("works from file:// too", async ({ page }) => {
  const problems = await open(page, "file://" + path.join(ROOT, "welcome", "index.html"));
  await expect(page.locator("h1")).toBeVisible();
  expect(problems).toEqual([]);
});

test("every page carries the logo as its icon", () => {
  const pages = ["index.html", "welcome/index.html",
    ...fs.readdirSync(path.join(ROOT, "apps")).map((d) => `apps/${d}/index.html`)]
    .filter((f) => fs.existsSync(path.join(ROOT, f)) && !/http-equiv="refresh"/.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
  for (const f of pages) expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).toMatch(/<link rel="icon" href="data:image\/svg\+xml,/);
});
