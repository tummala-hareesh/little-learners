// The grown-ups welcome page (welcome/index.html): what Little Wonderhands is and how to use it at home.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openHub, isCleanAmazonLink, ROOT } = require("../helpers");

const URL_PATH = "/welcome/index.html";

async function open(page, url = URL_PATH) {
  await prepare(page);
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto(url);
  return problems;
}

test("loads cleanly with the logo, the three steps and every game", async ({ page }) => {
  const problems = await open(page);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("header svg")).toBeVisible();
  for (const id of ["how", "games", "paper", "promise"]) await expect(page.locator(`#${id}`)).toBeVisible();
  for (const step of ["Spark", "Continue together", "Practise on paper"]) await expect(page.locator("#how")).toContainText(step);
  const names = await page.evaluate(() => fetch("../index.html").then((r) => r.text()))
    .then((html) => [...html.matchAll(/name: "([^"]+)"/g)].map((m) => m[1]));
  expect(names.length).toBeGreaterThan(0);
  for (const n of names) await expect(page.locator("#games"), n).toContainText(n);
  await expect(page.locator("#games")).toContainText("More games are on the way");
  expect(problems).toEqual([]);
});

test("links stay on the site, except a plain Amazon book link", async ({ page }) => {
  await open(page);
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const h of hrefs) {
    if (h.startsWith("#")) { expect(await page.locator(h).count(), h).toBe(1); continue; }
    if (/^[a-z]+:|^\/\//i.test(h)) { expect(isCleanAmazonLink(h), h).toBe(true); continue; }
    expect(fs.existsSync(path.join(ROOT, "welcome", h)), h).toBe(true);
  }
  await expect(page.locator("body")).not.toContainText(/[$€£₹]\s?\d/);
});

test("Play goes to the playroom, and the playroom's grown-ups corner links back", async ({ page }) => {
  await open(page);
  await page.locator("a", { hasText: "Play now, free" }).click();
  await page.waitForFunction(() => typeof APPS !== "undefined");
  await openHub(page);
  await expect(page.locator('#panel a[href="welcome/index.html"]')).toHaveCount(1);
});

test("fits the phone screen's width and touch targets are big enough", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone layout check");
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  for (const h of await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) {
    expect(h).toBeGreaterThanOrEqual(44);
  }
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
