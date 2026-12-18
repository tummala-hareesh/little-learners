// The Little Wonderhands name and logo (locked 2026-12-17) are the same on every page: the old name is gone, every
// page has the same favicon, and every logo is an exact copy of tests/brand/logo.js (colour on screens,
// one colour in prints and books).
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, ROOT } = require("../helpers");
const { COLOR, MONO, FAVICON, VIEWBOX, NAME } = require("./logo");

const SITE = ["index.html", "apps", "hub", "welcome"];
const BOOKS = "books";

function walk(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return [rel];
  return fs.readdirSync(p).filter((n) => n !== "out").flatMap((n) => walk(path.join(rel, n)));
}
const html = (dirs) => dirs.flatMap(walk).filter((f) => f.endsWith(".html"));
const text = (dirs) => dirs.flatMap(walk).filter((f) => /\.(html|js|md|json)$/.test(f));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const PAGES = html(SITE);
const PRINTS = PAGES.filter((f) => /extras\/print-[^/]+\.html$/.test(f));
const BOOK_FILES = html([BOOKS]).filter((f) => f.endsWith("book.html"));

test("the old name is gone from the site, the books and the README", () => {
  expect(PAGES.length).toBeGreaterThan(50);
  for (const f of [...text(SITE), ...BOOK_FILES, "README.md"]) expect(read(f), f).not.toMatch(/little\s+learners/i);
});

test("every page has the Little Wonderhands favicon (redirect stubs aside)", () => {
  for (const f of PAGES.filter((f) => !/http-equiv="refresh"/.test(read(f)))) expect(read(f), f).toContain(`<link rel="icon" href="${FAVICON}">`);
});

test("the old Sparkle logo is gone everywhere", () => {
  for (const f of [...PAGES, ...BOOK_FILES]) {
    const s = read(f);
    expect(s, f).not.toContain("85.3,10.7");
    expect(s, f).not.toContain("M38 96V134H64");
  }
});

test("screens carry the colour logo, prints and books the one-colour logo, copied exactly", () => {
  for (const f of ["index.html", "welcome/index.html"]) expect(read(f), f).toContain(`viewBox="${VIEWBOX}"`), expect(read(f), f).toContain(COLOR);
  expect(PRINTS.length).toBeGreaterThanOrEqual(40);
  for (const f of PRINTS) expect(read(f), f).toContain(MONO);
  expect(BOOK_FILES.length).toBe(8);
  for (const f of BOOK_FILES) expect(read(f), f).toContain(`const LOGO = '${MONO}';`);
});

test("the hub and the welcome page are titled and branded Little Wonderhands", async ({ page }) => {
  await prepare(page);
  for (const url of ["/index.html", "/welcome/index.html"]) {
    await page.goto(url);
    await expect(page, url).toHaveTitle(new RegExp(NAME));
    const logo = page.locator(`svg[viewBox="${VIEWBOX}"]`).first();
    await expect(logo, url).toBeVisible();
    const box = await logo.boundingBox();
    expect(box.width, url).toBeGreaterThanOrEqual(32);
    await expect(page.locator("body"), url).toContainText(NAME);
  }
});
