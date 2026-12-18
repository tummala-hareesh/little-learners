// Off-screen extras for grown-ups: every app with an `extras` page on the hub must have
//   · free one-page prints (one page on Letter and on A4, no external links); which show is set in hub/extras-config.js,
//   · a print-on-demand book of 30–60 pages (source in books/<id>/, never published) with 3–5 low-quality previews,
//   · at least one craft project with what you need and how to make it,
// all reached only from the hub's grown-ups corner.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openHub, isCleanAmazonLink, ROOT } = require("../helpers");
const { SMALL_PARTS, REFERENCE_HOSTS } = require("./rules");

/** The hub's APPS table, read from the file (tests are made per app, before any page opens). */
function hubApps() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const src = html.match(/const APPS = (\[[\s\S]*?\n\]);/)[1];
  return new Function(`return ${src};`)();
}
const WITH_EXTRAS = hubApps().filter((a) => a.extras);

/** Width and height of a baseline or progressive JPEG, from its SOF marker. */
function jpegSize(file) {
  const b = fs.readFileSync(file);
  expect(b[0] === 0xff && b[1] === 0xd8, `${file} is a JPEG`).toBe(true);
  for (let i = 2; i < b.length;) {
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc2) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), bytes: b.length };
    i += 2 + len;
  }
  throw new Error(`no size in ${file}`);
}

test("the Amazon link check accepts only plain product pages", () => {
  expect(isCleanAmazonLink("https://www.amazon.com/dp/B0EXAMPLE1")).toBe(true);
  expect(isCleanAmazonLink("https://www.amazon.ca/dp/1234567890")).toBe(true);
  expect(isCleanAmazonLink("https://www.amazon.com/dp/B0EXAMPLE1?tag=me-20")).toBe(false);
  expect(isCleanAmazonLink("https://www.amazon.com/dp/B0EXAMPLE1/ref=sr_1_1")).toBe(false);
  expect(isCleanAmazonLink("https://amzn.to/abc")).toBe(false);
  expect(isCleanAmazonLink("http://www.amazon.com/dp/B0EXAMPLE1")).toBe(false);
  expect(isCleanAmazonLink("https://amazon.com.evil.example/dp/1")).toBe(false);
});

/** Number of pages in a PDF made by Chromium. */
const pdfPages = (buf) => (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;

/** Collects page errors and failed local requests (external ones are blocked by prepare and are allowed). */
function watch(page) {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  page.on("requestfailed", (r) => {
    const u = new URL(r.url());
    if (u.hostname === "127.0.0.1" || u.protocol === "file:") problems.push(`failed ${r.url()}`);
  });
  return problems;
}

// The Shape Friends pilot was confirmed (2026-12-17): every game has its grown-ups extras.
test("every game has extras", () => {
  expect(WITH_EXTRAS.map((a) => a.id).sort()).toEqual(hubApps().map((a) => a.id).sort());
});

test("pages a child can reach never link out: the hub and every game", () => {
  const pages = ["index.html", ...fs.readdirSync(path.join(ROOT, "apps")).map((d) => path.join("apps", d, "index.html"))]
    .filter((f) => fs.existsSync(path.join(ROOT, f)));
  for (const f of pages) {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8");
    expect(html.match(/href\s*=\s*["'`](https?:)?\/\/(?!fonts\.)[^"'`]*/gi) || [], f).toEqual([]);
    expect(html.match(/window\.open\(|location(\.href)?\s*=\s*["'`]https?:/g) || [], f).toEqual([]);
  }
});

test("the book sources are not part of the published site", () => {
  const script = fs.readFileSync(path.join(ROOT, "tools", "build-site.sh"), "utf8");
  expect(script).toMatch(/^SITE_PATHS=\(index\.html apps hub welcome\)$/m);
});

for (const app of WITH_EXTRAS) {
  test.describe(`${app.name} extras`, () => {
    const dir = path.join(ROOT, "apps", app.id, "extras");
    const url = `/${app.extras}`;

    test("the hub links them only from the grown-ups corner, by a relative link", async ({ page }) => {
      expect(app.extras).toBe(`apps/${app.id}/extras/index.html`);
      expect(fs.existsSync(path.join(ROOT, app.extras))).toBe(true);
      await openHub(page);
      await expect(page.locator(`#panel a[href="${app.extras}"]`)).toHaveCount(1);
      await expect(page.locator(`a[href="${app.extras}"]`)).toHaveCount(1); // nowhere else, not on a tile
    });

    test("prints, 3–5 low-quality book previews and craft projects, all on this site", async ({ page }) => {
      await prepare(page);
      const problems = watch(page);
      await page.goto(url);
      const { PRINTS, BOOK, CRAFTS } = await page.evaluate(() => ({ PRINTS, BOOK, CRAFTS }));

      expect(PRINTS.length).toBeGreaterThanOrEqual(1);   // no fixed number (owner 2026-12-17)
      expect(new Set(PRINTS.map((p) => p.href)).size).toBe(PRINTS.length);
      for (const p of PRINTS) {
        expect(p.href, p.name).toMatch(/^print-[a-z0-9-]+\.html$/);
        expect(fs.existsSync(path.join(dir, p.href)), p.href).toBe(true);
        expect(p.name && p.kind && p.art, p.href).toBeTruthy();
      }

      expect(BOOK.pages).toBeGreaterThanOrEqual(30);
      expect(BOOK.pages).toBeLessThanOrEqual(60);
      expect(BOOK.peeks.length).toBeGreaterThanOrEqual(3);
      expect(BOOK.peeks.length).toBeLessThanOrEqual(5);
      for (const p of BOOK.peeks) {
        const size = jpegSize(path.join(dir, p.src));
        expect(size.w, `${p.src} is tiny`).toBeLessThanOrEqual(240);
        expect(size.bytes, `${p.src} is low quality`).toBeLessThanOrEqual(12000);
        expect(p.page).toBeLessThanOrEqual(BOOK.pages);
      }
      expect(["soon", "available"]).toContain(BOOK.status);
      if (BOOK.status === "available") expect(BOOK.isbn).toMatch(/^97[89]-?[\d-]{10,14}$/);
      if (BOOK.url) expect(isCleanAmazonLink(BOOK.url), BOOK.url).toBe(true);

      expect(CRAFTS.length).toBeGreaterThanOrEqual(1);
      for (const c of CRAFTS) {
        expect(c.need.length, c.name).toBeGreaterThanOrEqual(2);
        expect(c.steps.length, c.name).toBeGreaterThanOrEqual(2);
        expect(PRINTS.map((p) => p.name), `${c.name} goes with a print`).toContain(c.from);
        // Nothing a small child could choke on, no wild finds, and Canadian words (owner 2026-12-17).
        const words = [...c.need, ...c.steps].join(" ");
        expect(words, c.name).not.toMatch(SMALL_PARTS);
        expect(words, c.name).not.toMatch(/\btorch\b|\bmiles?\b/i);
      }

      // A grown-up page: links out are the book's plain Amazon page and checked sources.
      const links = await page.locator("a[href]").evaluateAll((as) => as.map((a) => ({ href: a.getAttribute("href"), rel: a.rel })));
      for (const { href, rel } of links) {
        if (!/^[a-z]+:|^\/\//i.test(href)) continue;
        expect(isCleanAmazonLink(href) || REFERENCE_HOSTS.includes(new URL(href).hostname), href).toBe(true);
        expect(rel, href).toContain("noreferrer");
      }
      // Never a price: only the cost bands for materials (under $5 / $10 / $20).
      const visible = await page.evaluate(() => document.querySelector("main").textContent);
      expect(visible.replace(/under \$(5|10|20)(?![\d.,]\d|\d)/gi, "")).not.toMatch(/[$€£₹]\s?\d|buy now/i);
      expect(problems).toEqual([]);
    });

    test("fits one phone screen with the projects closed", async ({ page, isMobile }) => {
      test.skip(!isMobile, "a phone layout check");
      await prepare(page);
      await page.goto(url);
      const { bottom, height } = await page.evaluate(() =>
        ({ bottom: document.querySelector("main").getBoundingClientRect().bottom, height: innerHeight }));
      expect(bottom).toBeLessThanOrEqual(height);
      // Touch targets
      for (const sel of [".back", "#prints a", "#peeks button", "summary"]) {
        for (const box of await page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
          expect(box, sel).toBeGreaterThanOrEqual(44);
        }
      }
    });

    test("a preview opens bigger, steps with the arrows and closes with Esc", async ({ page, isMobile }) => {
      await prepare(page);
      await page.goto(url);
      const peeks = await page.evaluate(() => BOOK.peeks);
      await page.locator("#peeks button").first().click();
      await expect(page.locator("#viewer")).toBeVisible();
      await expect(page.locator("#viewerImg")).toHaveAttribute("src", peeks[0].src);
      await page.locator("#nextPeek").click();
      await expect(page.locator("#viewerImg")).toHaveAttribute("src", peeks[1].src);
      await page.locator("#prevPeek").click();
      await page.locator("#prevPeek").click();
      await expect(page.locator("#viewerImg")).toHaveAttribute("src", peeks[peeks.length - 1].src);
      await expect(page.locator("#viewerCaption")).toContainText(`Page ${peeks[peeks.length - 1].page}`);
      if (!isMobile) {
        await page.keyboard.press("ArrowRight");
        await expect(page.locator("#viewerImg")).toHaveAttribute("src", peeks[0].src);
        await page.keyboard.press("Escape");
      } else {
        await page.locator("#closeViewer").click();
      }
      await expect(page.locator("#viewer")).toBeHidden();
    });

    test("◀ goes back to the playroom", async ({ page }) => {
      await prepare(page);
      await page.goto(url);
      await page.locator(".back").click();
      await expect(page).toHaveURL(/\/index\.html$/);
      await page.waitForFunction(() => typeof APPS !== "undefined");
    });

    test("prints and the book ask for nothing a small child could choke on", async () => {
      const files = fs.readdirSync(dir).filter((f) => /^print-.*\.html$/.test(f)).map((f) => path.join(dir, f));
      files.push(path.join(ROOT, "books", app.id, "book.html"));
      for (const f of files) {
        const text = fs.readFileSync(f, "utf8").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
        // A coin may be pictured (it's one of Shape Friends' objects); nothing small is to be gathered.
        expect(text.replace(/\bcoins?\b/gi, ""), path.relative(ROOT, f)).not.toMatch(SMALL_PARTS);
        expect(text, path.relative(ROOT, f)).not.toMatch(/(find|hunt|collect)[^.]{0,40}\bcoins?\b|"a coin/i);
      }
    });

    test("every print is one page on Letter and on A4, loads cleanly and links back", async ({ page, isMobile }) => {
      test.skip(isMobile, "PDF output doesn't depend on the device; run once");
      await prepare(page);
      await page.goto(url);
      const prints = await page.evaluate(() => PRINTS.map((p) => p.href));
      for (const href of prints) {
        const problems = watch(page);
        await page.goto(`/apps/${app.id}/extras/${href}`);
        await expect(page.locator(".sheet"), href).toBeVisible();
        expect(await page.locator(".sheet").evaluate((s) => s.scrollHeight - s.clientHeight), `${href}: nothing spills off the sheet`).toBeLessThanOrEqual(0);
        for (const format of ["Letter", "A4"]) {
          expect(pdfPages(await page.pdf({ format })), `${href} on ${format}`).toBe(1);
        }
        await expect(page.locator('.bar a[href="index.html"]'), href).toHaveCount(1);
        const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
        expect(hrefs, href).toEqual(["index.html"]);
        await page.emulateMedia({ media: "print" });
        await expect(page.locator(".bar"), `${href}: buttons don't print`).toBeHidden();
        await page.emulateMedia({ media: null }); // back to normal: pdf() then uses print CSS again
        expect(problems, href).toEqual([]);
      }
    });

    test("the book: 30–60 pages, even, nothing off the page, and the previews come from it", async ({ page, isMobile }) => {
      test.skip(isMobile, "PDF output doesn't depend on the device; run once");
      test.setTimeout(120_000);   // a whole book to PDF takes 11–13 s alone, far more on a busy machine
      const src = path.join(ROOT, "books", app.id, "book.html");
      expect(fs.existsSync(src), "books/<id>/book.html").toBe(true);
      await prepare(page);
      await page.goto(url);
      const listed = await page.evaluate(() => BOOK);

      const problems = watch(page);
      await page.goto(`/books/${app.id}/book.html`);
      const n = await page.locator(".page").count();
      expect(n).toBeGreaterThanOrEqual(30);
      expect(n).toBeLessThanOrEqual(60);
      expect(n % 2, "an even number of pages").toBe(0);
      expect(listed.pages, "the extras page gives the real page count").toBe(n);
      const spill = await page.evaluate(() => [...document.querySelectorAll(".page")]
        .filter((p) => p.scrollHeight > p.clientHeight + 1).map((p) => p.dataset.n));
      expect(spill, "pages whose content runs off").toEqual([]);
      expect(pdfPages(await page.pdf({ preferCSSPageSize: true })), "one PDF page per book page").toBe(n);
      const peeks = await page.evaluate(() => BOOK.peeks);
      expect(listed.peeks.map((p) => p.page), "the extras page shows the book's chosen pages").toEqual(peeks);
      expect(listed.peeks.map((p) => p.src)).toEqual(peeks.map((_, i) => `peek-${i + 1}.jpg`));
      expect(problems).toEqual([]);
    });
  });
}
