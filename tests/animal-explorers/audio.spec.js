// Real audio playback for Animal Explorers, with the browser's real autoplay rule (a page may not play
// sound before the child touches it). Unlike the other specs, play() is NOT stubbed here: each clip
// really loads and plays, and we record whether the browser allowed it.
const { test, expect } = require("@playwright/test");

test.use({ launchOptions: { args: ["--autoplay-policy=user-gesture-required"] } });

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    return u.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.__log = [];       // "ok n-3" | "blocked show-me"
    window.__calls = [];     // every clip play() was asked for, in order
    window.__players = [];   // every distinct audio element that played a clip
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const name = new URL(this.src).pathname.split("/").pop().replace(/\.wav$/, "");
      window.__calls.push(name);
      if (!window.__players.includes(this)) window.__players.push(this);
      const p = play.call(this);
      p.then(() => window.__log.push("ok " + name), (e) => window.__log.push((e.name === "NotAllowedError" ? "blocked " : "stopped ") + name));
      return p;
    };
  });
  await page.goto("/apps/animal-explorers/index.html");
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
});

const log = (page) => page.evaluate(() => window.__log.slice());
const firstBlocked = async (page) => {
  await expect.poll(async () => (await log(page)).find((l) => l.startsWith("blocked "))).toBeTruthy();
  return (await log(page)).find((l) => l.startsWith("blocked ")).slice(8);
};

test("what the browser blocked on open is said on the first touch", async ({ page }) => {
  const clip = await firstBlocked(page);                       // no touch yet: the browser refuses
  await page.locator("#prompt").click();                       // the child touches the screen
  await expect.poll(() => log(page)).toContain("ok " + clip);
});

test("every clip goes through one audio element", async ({ page }) => {
  await firstBlocked(page);
  await page.locator("#prompt").click();
  await expect.poll(() => log(page)).toContainEqual(expect.stringMatching(/^ok /));
  await page.locator("#sayBtn").click();                       // say the prompt again
  await expect.poll(async () => (await log(page)).filter((l) => l.startsWith("ok ")).length, { timeout: 15000 }).toBeGreaterThan(1);
  expect(await page.evaluate(() => window.__players.length)).toBe(1);
});

test("a first touch on an answer is not talked over by the late prompt", async ({ page }) => {
  const clip = await firstBlocked(page);
  const choice = page.locator("#choices button:visible").first();
  test.skip(await choice.count() === 0, "this item has no choice buttons");
  const before = await page.evaluate(() => window.__calls.length);
  await choice.click();
  await page.waitForTimeout(150);                              // well inside the first clip
  const after = await page.evaluate((n) => window.__calls.slice(n), before);
  expect(after.length).toBeGreaterThan(0);
  expect(after[after.length - 1]).not.toBe(clip);              // the answer's own sound came last
});
