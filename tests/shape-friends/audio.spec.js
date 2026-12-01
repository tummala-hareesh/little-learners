// Real audio playback for Shape Friends, with the browser's real autoplay rule (a page may not play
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
    window.__log = [];       // "ok shape-cube" | "blocked shape-cube"
    window.__players = [];   // every distinct audio element that played a clip
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const name = new URL(this.src).pathname.split("/").pop().replace(/\.wav$/, "");
      if (!window.__players.includes(this)) window.__players.push(this);
      const p = play.call(this);
      p.then(() => window.__log.push("ok " + name), () => window.__log.push("blocked " + name));
      return p;
    };
  });
  await page.goto("/apps/shape-friends/index.html");
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
});

const log = (page) => page.evaluate(() => window.__log.slice());

test("what the browser blocked on open is said on the first touch", async ({ page }) => {
  await expect.poll(() => log(page)).toContain("blocked this-is-a");  // no touch yet: the browser refuses
  await page.locator("#prompt").click();
  await expect.poll(() => log(page)).toContain("ok this-is-a");
  await expect.poll(() => log(page)).toContain("ok tap-dot");
});

test("counting and the line go through one audio element", async ({ page }) => {
  await page.evaluate(() => { deck[0] = { type: "meet", shape: "triangle" }; renderQuestion(); });
  for (let i = 0; i < 3; i++) await page.locator(`#board .target[data-part="${i}"]`).click({ force: true });
  await expect.poll(() => log(page), { timeout: 20000 }).toEqual(expect.arrayContaining(["ok n-3", "ok line-triangle", "ok tap-shape"]));
  expect(await page.evaluate(() => window.__players.length)).toBe(1);
});
