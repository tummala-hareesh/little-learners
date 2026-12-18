// The settings gate every Little Wonderhands game shares: changing a setting starts a new game, so a child can't
// open settings by accident. Hold ⚙ (or hold Enter/Space on it) to open; a tap only nudges; one tap closes.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, ROOT } = require("../helpers");

const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((id) => {
  const f = path.join(ROOT, "apps", id, "index.html");
  return fs.existsSync(f) && !/http-equiv="refresh"/.test(fs.readFileSync(f, "utf8"));
});
const START = "/* ---------- settings gate (the same in every game) ---------- */\n";
const END = "/* ---------- end settings gate ---------- */\n";

/** The game's two copies of the gate (CSS and script). */
function gateBlocks(id) {
  const s = fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
  const out = [];
  for (let a = s.indexOf(START); a >= 0; a = s.indexOf(START, a + 1)) out.push(s.slice(a, s.indexOf(END, a) + END.length));
  return out;
}

test("every game carries the same settings gate, and nothing else opens settings", () => {
  const first = gateBlocks(GAMES[0]);
  expect(first).toHaveLength(2);
  for (const id of GAMES) {
    expect(gateBlocks(id), `${id}'s gate matches ${GAMES[0]}'s`).toEqual(first);
    const s = fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
    expect(s.match(/setSettings\(true\)/g) || [], `${id}: only the gate opens settings`).toHaveLength(1);
    expect(s.match(/setSettings\(!/g) || [], `${id}: no plain toggle`).toEqual([]);
  }
});

/** Press ⚙ with the pointer for ms, then let go (or slide off). */
async function press(page, ms, { slideOff = false } = {}) {
  const box = await page.locator("#settingsBtn").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  if (slideOff) await page.mouse.move(box.x + box.width / 2, box.y + box.height + 120);
  await page.mouse.up();
}

for (const id of GAMES) {
  test.describe(id, () => {
    test.beforeEach(async ({ page }) => { await openApp(page, id, { seed: 3 }); });

    test("settings: a tap only nudges, an early release or slide-off cancels, a full hold opens, a tap closes", async ({ page }) => {
      const btn = page.locator("#settingsBtn"), setup = page.locator("#setup");
      const hold = await page.evaluate(() => SETTINGS_HOLD);
      expect(hold).toBe(2000);
      await expect(btn).toHaveAttribute("aria-label", /press and hold/);
      await btn.click();
      await expect(btn).toHaveClass(/nudge/);
      await expect(setup).not.toHaveClass(/open/);
      await press(page, hold / 2);
      await page.waitForTimeout(hold / 2 + 200);
      await expect(setup).not.toHaveClass(/open/);
      await press(page, hold / 2, { slideOff: true });
      await page.waitForTimeout(hold / 2 + 200);
      await expect(setup).not.toHaveClass(/open/);
      await press(page, hold + 150);
      await expect(setup).toHaveClass(/open/);
      await expect(btn).toHaveAttribute("aria-expanded", "true");
      await btn.click();
      await expect(setup).not.toHaveClass(/open/);
      await expect(btn).toHaveAttribute("aria-expanded", "false");
    });

    test("settings: holding Enter opens them from the keyboard, a quick press does not", async ({ page, isMobile }) => {
      test.skip(isMobile, "a keyboard check");
      const btn = page.locator("#settingsBtn"), setup = page.locator("#setup");
      await btn.focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      await expect(setup).not.toHaveClass(/open/);
      await page.keyboard.down("Enter");
      await page.waitForTimeout(2150);
      await page.keyboard.up("Enter");
      await expect(setup).toHaveClass(/open/);
      await page.keyboard.press("Escape");
      await expect(setup).not.toHaveClass(/open/);
    });
  });
}
