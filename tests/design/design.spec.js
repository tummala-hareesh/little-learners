// One calm look on every screen page (Step 2, approved 2026-12-17): the same design tokens and evening-mode code
// everywhere, AA contrast day and evening, no pure-white backgrounds, calm motion, and an evening mode grown-ups
// choose (Off / On / Match device) that every page follows.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { prepare, openHub, toggleSettings, ROOT } = require("../helpers");

const GAMES = fs.readdirSync(path.join(ROOT, "apps"))
  .filter((d) => fs.existsSync(path.join(ROOT, "apps", d, "extras", "index.html")));
const PAGES = ["index.html", "welcome/index.html", ...GAMES.flatMap((g) => [`apps/${g}/index.html`, `apps/${g}/extras/index.html`])];
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const block = (s, start, end) => { const i = s.indexOf(start), j = s.indexOf(end, i); return i < 0 || j < 0 ? null : s.slice(i, j); };
const TOKENS = ["/* ---------- design tokens (the same in every page) ---------- */", "/* ---------- end design tokens ---------- */"];
const EVENING = ["/* ---------- evening mode (the same in every page) ---------- */", "/* ---------- end evening mode ---------- */"];

test("every screen page has the same design tokens and evening-mode code, in its head", () => {
  expect(GAMES.length).toBe(8);
  const first = { t: block(read(PAGES[0]), ...TOKENS), e: block(read(PAGES[0]), ...EVENING) };
  expect(first.t).toContain("--accent: #e05252");
  expect(first.t).toContain("--card: #fffdf8");
  for (const f of PAGES) {
    const s = read(f), head = s.slice(0, s.indexOf("</head>"));
    expect(block(head, ...TOKENS), f).toBe(first.t);
    expect(block(head, ...EVENING), f).toBe(first.e);
    // Shared colours are only set in the token block.
    const rest = s.replace(first.t, "");
    for (const k of ["--ink", "--card", "--accent", "--accent-dark", "--ok", "--hl"]) expect(rest, `${f} ${k}`).not.toMatch(new RegExp(`${k}:\\s*#`));
    expect(s, f).not.toMatch(/#ff6b6b|#c94444/i);
  }
});

// WCAG contrast of every visible bit of text against the solid colour behind it. Evening mode dims the whole page with
// a CSS filter, so colours are passed through the same filter maths first.
async function contrastProblems(page) {
  return page.evaluate(() => {
    const ev = document.documentElement.hasAttribute("data-evening");
    const f = ev ? getComputedStyle(document.documentElement).filter : "none";
    const num = (re) => { const m = f.match(re); return m ? parseFloat(m[1]) : null; };
    const br = num(/brightness\(([\d.]+)\)/) ?? 1, se = num(/sepia\(([\d.]+)\)/) ?? 0, sa = num(/saturate\(([\d.]+)\)/) ?? 1;
    const filt = ([r, g, b]) => {
      [r, g, b] = [r * br, g * br, b * br];
      const s = se; [r, g, b] = [
        r * (0.393 + 0.607 * (1 - s)) + g * (0.769 - 0.769 * (1 - s)) + b * (0.189 - 0.189 * (1 - s)),
        r * (0.349 - 0.349 * (1 - s)) + g * (0.686 + 0.314 * (1 - s)) + b * (0.168 - 0.168 * (1 - s)),
        r * (0.272 - 0.272 * (1 - s)) + g * (0.534 - 0.534 * (1 - s)) + b * (0.131 + 0.869 * (1 - s))];
      const a = sa; [r, g, b] = [
        r * (0.213 + 0.787 * a) + g * (0.715 - 0.715 * a) + b * (0.072 - 0.072 * a),
        r * (0.213 - 0.213 * a) + g * (0.715 + 0.285 * a) + b * (0.072 - 0.072 * a),
        r * (0.213 - 0.213 * a) + g * (0.715 - 0.715 * a) + b * (0.072 + 0.928 * a)];
      return [r, g, b].map((c) => Math.max(0, Math.min(255, c)));
    };
    const rgb = (s) => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : null; };
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e), v = rgb(cs.backgroundColor);
        if (v && (v.length < 4 || v[3] > 0.5)) return v.slice(0, 3);
        if (cs.backgroundImage !== "none") return null;
      }
      return [255, 255, 255];
    };
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
      const t = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
      if (!t || /^\p{Extended_Pictographic}/u.test(t)) continue;
      const cs = getComputedStyle(el), bg = bgOf(el);
      if (!bg || +cs.opacity < 0.5) continue;
      const fg = filt(rgb(cs.color).slice(0, 3)), b2 = filt(bg);
      const [hi, lo] = [lum(fg), lum(b2)].sort((x, y) => y - x), ratio = (hi + 0.05) / (lo + 0.05);
      const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (big ? 3 : 4.5)) out.push(`${t.slice(0, 24)} ${ratio.toFixed(2)}`);
    }
    return [...new Set(out)];
  });
}

for (const evening of ["off", "on"]) {
  test(`all text passes AA contrast on every page (evening ${evening})`, async ({ page }) => {
    await prepare(page);
    await page.addInitScript((m) => { try { localStorage.setItem("ll.evening", m); } catch (e) {} }, evening);
    for (const f of PAGES) {
      await page.goto("/" + f);
      expect(await page.evaluate(() => document.documentElement.hasAttribute("data-evening")), f).toBe(evening === "on");
      expect(await contrastProblems(page), f).toEqual([]);
    }
  });
}

test("no page or card is pure white", async ({ page }) => {
  await prepare(page);
  for (const f of PAGES) {
    await page.goto("/" + f);
    const white = await page.evaluate(() => [...document.querySelectorAll("body, body *")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width * r.height >= 1600 && /^rgba?\(255, 255, 255(, 1)?\)$/.test(getComputedStyle(e).backgroundColor);
    }).map((e) => e.tagName + (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : "")));
    expect(white, f).toEqual([]);
  }
});

test("motion is calm: nothing repeats faster than 3 times a second, and reduced motion stops it all", async ({ page }) => {
  await prepare(page);
  for (const f of PAGES) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/" + f);
    const fast = await page.evaluate(() => document.getAnimations().filter((a) => {
      const t = a.effect.getTiming(); return t.iterations === Infinity && t.duration < 333;
    }).length);
    expect(fast, f).toBe(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/" + f);
    await page.waitForTimeout(100);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" &&
      (a.effect.getTiming().iterations === Infinity || a.effect.getTiming().duration > 1000)).length);
    expect(running, f).toBe(0);
  }
});

const on = (page) => page.evaluate(() => document.documentElement.hasAttribute("data-evening"));

test("evening mode: chosen in the grown-ups corner, followed by every page, remembered", async ({ page }) => {
  await openHub(page, { clock: false });
  expect(await on(page)).toBe(false);
  await page.evaluate(() => { document.getElementById("panel").hidden = false; });
  const choices = page.locator("#panel [data-evening-choice]");
  await expect(choices).toHaveCount(3);
  await expect(page.locator('#panel [data-evening-choice="off"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('#panel [data-evening-choice="on"]').click();
  expect(await on(page)).toBe(true);
  await expect(page.locator('#panel [data-evening-choice="on"]')).toHaveAttribute("aria-pressed", "true");
  for (const f of ["/index.html", "/welcome/index.html", `/apps/${GAMES[0]}/index.html`, `/apps/${GAMES[0]}/extras/index.html`]) {
    await page.goto(f);
    expect(await on(page), f).toBe(true);
  }
});

test("evening mode: Match device follows the device's dark mode", async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => { try { localStorage.setItem("ll.evening", "auto"); } catch (e) {} });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/index.html");
  expect(await on(page)).toBe(false);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => on(page)).toBe(true);
});

test("evening mode: every game's settings offer it, and choosing it keeps the game going", async ({ page }) => {
  await prepare(page);
  for (const g of GAMES) {
    await page.goto(`/apps/${g}/index.html`);
    await toggleSettings(page);
    const row = page.locator("#setup [data-evening-choice]");
    await expect(row, g).toHaveCount(3);
    const before = await page.evaluate(() => typeof index === "undefined" ? null : [index, deck && deck.length]);
    await page.locator('#setup [data-evening-choice="on"]').click();
    expect(await on(page), g).toBe(true);
    expect(await page.evaluate(() => typeof index === "undefined" ? null : [index, deck && deck.length]), g).toEqual(before);
    await page.locator('#setup [data-evening-choice="off"]').click();
    expect(await on(page), g).toBe(false);
  }
});

test("blocked storage: pages still load, in day colours", async ({ page }) => {
  await prepare(page);
  await page.addInitScript(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/welcome/index.html");
  expect(await on(page)).toBe(false);
  expect(errors).toEqual([]);
});
