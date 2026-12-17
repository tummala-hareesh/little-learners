// The round rules every Little Wonderhands game shares (one retry then lock, the victory shield only when every
// question is right, "Practise again" for the missed ones). Runs over every game, so a new game is checked too.
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const { openApp, ROOT } = require("../helpers");

const GAMES = fs.readdirSync(path.join(ROOT, "apps")).filter((id) => {
  const f = path.join(ROOT, "apps", id, "index.html");
  return fs.existsSync(f) && !/http-equiv="refresh"/.test(fs.readFileSync(f, "utf8"));
});
const START = "\n/* ---------- round rules (";
const END = 'practiseAgain(); });\n';

/** The shared block of one game, minus the two lines that may differ (its shield, Word Pictures' "had a go"). */
function sharedBlock(id) {
  const s = fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
  const a = s.indexOf(START);
  if (a < 0) return null;
  return s.slice(a, s.indexOf(END, a) + END.length).split("\n")
    .filter((l) => !l.startsWith("const SHIELD = ") && !l.startsWith("function anyAnswered()")).join("\n");
}

test("every game carries the same round-rules block, its own shield and no trophy", () => {
  const blocks = GAMES.map((id) => [id, sharedBlock(id)]);
  for (const [id, b] of blocks) expect(b, `${id} has the round-rules block`).not.toBeNull();
  const shields = new Set();
  for (const [id, b] of blocks) {
    expect(b, `${id}'s block matches ${blocks[0][0]}'s`).toBe(blocks[0][1]);
    const s = fs.readFileSync(path.join(ROOT, "apps", id, "index.html"), "utf8");
    const shield = s.match(/^const SHIELD = '(<svg class="shield"[^\n]*<\/svg>)';$/m);
    expect(shield, `${id} draws a shield`).not.toBeNull();
    shields.add(shield[1]);
    expect(s, `${id} shows no trophy`).not.toContain("🏆");
  }
  expect(shields.size, "each game has its own shield").toBe(GAMES.length);
});

for (const id of GAMES) {
  test.describe(id, () => {
    test.beforeEach(async ({ page }) => { await openApp(page, id, { seed: 5 }); });

    test("all right: the victory shield, no Practise again", async ({ page }) => {
      await page.evaluate(() => { states.forEach((s) => { s.solved = true; }); index = deck.length; renderQuestion(); });
      await expect(page.locator(".win .shield")).toBeVisible();
      await expect(page.locator("#practise")).toHaveCount(0);
      await expect(page.locator("#msg")).toContainText("Here is your shield!");
      await expect(page.locator("body")).not.toContainText(/wrong|fail/i);
    });

    test("one missed: Good job, no shield, and Practise again replays just that one", async ({ page }) => {
      const n = await page.evaluate(() => {
        states.forEach((s) => { s.solved = true; });
        states[0].solved = false; states[0].lost = true;
        index = deck.length; renderQuestion();
        return deck.length;
      });
      await expect(page.locator("#msg")).toContainText(`Good job! You got ${n - 1} of ${n}. Let's practise again!`);
      await expect(page.locator(".shield")).toHaveCount(0);
      const missed = await page.evaluate(() => JSON.stringify(deck[0]));
      await page.locator("#practise").click();
      expect(await page.evaluate(() => [deck.length, index, JSON.stringify(deck[0]), states[0].solved])).toEqual([1, 0, missed, false]);
    });

    test("nothing answered: Let's practise, no shield, not logged as a round", async ({ page }) => {
      await page.evaluate(() => { index = deck.length; renderQuestion(); });
      await expect(page.locator("#msg")).toHaveText("Let's practise!");
      await expect(page.locator(".shield")).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
    });

    test("Practise again is a big enough button", async ({ page }) => {
      await page.evaluate(() => { states[0].lost = true; index = deck.length; renderQuestion(); });
      const box = await page.locator("#practise").boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
    });
  });
}
