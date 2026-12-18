#!/usr/bin/env node
// Make an app's print-on-demand book: the interior PDF and its low-quality preview pictures.
//   node tools/book.js shape-friends
// Reads books/<app>/book.html (not published on the website) and writes
//   books/<app>/out/<app>-interior.pdf     the file to upload to the printer (git-ignored)
//   apps/<app>/extras/peek-<n>.jpg          3–5 tiny, blurry, PREVIEW-stamped pages for the grown-ups extras page
// Uses the Playwright Chromium that `npm install` already brings; build time only, nothing runs on the site.
const fs = require("fs");
const path = require("path");
const { chromium } = require("@playwright/test");

const ROOT = path.join(__dirname, "..");
const PEEK_SCALE = 0.25;   // 8.5 × 11 in page → about 204 × 264 px
const PEEK_QUALITY = 35;   // JPEG quality: readable layout, unreadable fine print

async function main() {
  const app = process.argv[2];
  if (!app || !/^[a-z0-9-]+$/.test(app)) { console.error("usage: node tools/book.js <app-id>"); process.exit(1); }
  const src = path.join(ROOT, "books", app, "book.html");
  if (!fs.existsSync(src)) { console.error(`no book at ${path.relative(ROOT, src)}`); process.exit(1); }
  const url = "file://" + src;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url, { waitUntil: "networkidle" });   // lets the Fredoka web font load when online
    if (errors.length) throw new Error("book page errors: " + errors.join("; "));
    const { pages, peeks } = await page.evaluate(() => ({ pages: document.querySelectorAll(".page").length, peeks: BOOK.peeks }));
    const overflow = await page.evaluate(() => [...document.querySelectorAll(".page")]
      .filter((p) => p.scrollHeight > p.clientHeight + 1).map((p) => p.dataset.n));
    if (overflow.length) throw new Error("content runs off page(s) " + overflow.join(", "));
    if (pages < 30 || pages > 60 || pages % 2) throw new Error(`the book has ${pages} pages; it needs an even number from 30 to 60`);

    const outDir = path.join(ROOT, "books", app, "out");
    fs.mkdirSync(outDir, { recursive: true });
    const pdfPath = path.join(outDir, `${app}-interior.pdf`);
    await page.pdf({ path: pdfPath, preferCSSPageSize: true, printBackground: false });
    console.log(`interior: ${path.relative(ROOT, pdfPath)} (${pages} pages)`);

    const extras = path.join(ROOT, "apps", app, "extras");
    fs.mkdirSync(extras, { recursive: true });
    for (const f of fs.readdirSync(extras)) if (/^peek-\d+\.jpg$/.test(f)) fs.rmSync(path.join(extras, f));
    const w = Math.round(816 * PEEK_SCALE), h = Math.round(1056 * PEEK_SCALE);
    for (const [i, n] of peeks.entries()) {
      const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await p.goto(`${url}?peek=${n}`, { waitUntil: "networkidle" });
      await p.evaluate((s) => document.body.style.setProperty("--peek", s), String(PEEK_SCALE));
      const out = path.join(extras, `peek-${i + 1}.jpg`);
      await p.screenshot({ path: out, type: "jpeg", quality: PEEK_QUALITY, clip: { x: 0, y: 0, width: w, height: h } });
      await p.close();
      console.log(`preview: ${path.relative(ROOT, out)} (page ${n}, ${w}×${h})`);
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
