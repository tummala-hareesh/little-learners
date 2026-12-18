// Browser play-through tests for World Explorer. Level 1: Meet (tap each continent), Find ("Find Africa!"),
// Where's it from? (fly an animal or food home) and Puzzle (tap-tap, drag or keyboard).
// Level 2: Countries (zoom in: how many, five flags) and Fly (Toronto to Hyderabad, curved, then a globe).
const { test, expect } = require("@playwright/test");
const { openApp, playedClips, clipExists, swipe, toggleSettings } = require("../helpers");

/** Replace the round with fixed items: "meet", "puzzle", "countries", "fly", { find: k } or { home: thing }. */
async function setDeck(page, items, lv) {
  await page.evaluate(({ items, lv }) => {
    stopAudio();
    if (lv) level = lv;
    deck = items.map((it) => typeof it === "string" ? { type: it }
      : it.find ? { type: "find", k: it.find } : { type: "home", a: it.home });
    states = deck.map(freshState);
    index = 0;
    lit = null; freshPin = null;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, { items, lv });
}
/** Forget what was said so far (stopping any sentence still playing, so none of it lands after the reset). */
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const reset = (page) => page.evaluate(() => { stopAudio(); window.__spoken.length = 0; window.__clips.length = 0; });
/** What the game said: clip texts (in order), then device-voice speech (in order). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const hit = (page, k) => page.locator(`.hit[data-k="${k}"]`);
const land = (page, k) => page.locator(`.land[data-k="${k}"]`);
const piece = (page, k) => page.locator(`#tray .piece[data-k="${k}"]`);
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const LINE = {
  africa: "Africa is big and hot, with deserts and grasslands.",
  europe: "Europe is small, with lots of countries close together.",
};

test.beforeEach(async ({ page }) => {
  await openApp(page, "world-explorer", { seed: 3 });
});

test("starts with Meet, then Find and Take them home take turns; the game asks to tap a continent", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual(["meet", "find", "home", "find", "home"]);
  await expect(page.locator("#prompt")).toHaveText("Tap a continent to meet it!");
  await expect.poll(() => spoken(page)).toContain("Tap a continent to meet it!");
  await expect(page.locator("#back")).toBeDisabled();
  await expect(page.getByRole("img", { name: /A map of the world/ })).toBeVisible();
  for (const name of ["North America", "South America", "Europe", "Africa", "Asia", "Australia", "Antarctica"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
});

test("Meet: each continent lifts up and says its name, its line and what comes from there; all met = a star", async ({ page }) => {
  await setDeck(page, ["meet", { find: "asia" }], "little");
  await hit(page, "africa").click();
  await expect(land(page, "africa")).toHaveClass(/lit/);
  await expect(page.locator("#msg")).toHaveText(LINE.africa);
  await expect.poll(() => spoken(page)).toEqual(["Africa!", LINE.africa, "Giraffes live in Africa!"]);
  for (const k of ["giraffe", "zebra", "watermelon"]) await expect(page.locator(`.pin[data-k="${k}"]`)).toHaveCount(1);

  // Europe's are foods.
  await reset(page);
  await hit(page, "europe").click();
  await expect.poll(() => spoken(page)).toEqual(["Europe!", LINE.europe, "Pizza comes from Italy, in Europe!"]);
  await expect(page.locator('.pin[data-k="pizza"]')).toHaveCount(1);
  await expect(land(page, "africa")).not.toHaveClass(/lit/);
  await expect(land(page, "africa")).toHaveClass(/met/);

  for (const k of ["north-america", "south-america", "asia", "australia"]) await hit(page, k).click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await reset(page);
  await hit(page, "antarctica").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("You met them all! 🌍");
  await expect.poll(() => spoken(page)).toEqual([
    "Antarctica!", "Antarctica is at the bottom of the world. It is icy and cold.",
    "Emperor penguins live in Antarctica!", "You met them all!"]);
  await expect(page.locator('.pin[data-k="weddell-seal"]')).toHaveCount(1);
  // Tapping one again just meets it again; the star is not counted twice.
  await hit(page, "africa").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Find: a wrong one says its own name and asks again; a second miss locks and lifts the answer; right on the retry counts", async ({ page }) => {
  await setDeck(page, [{ find: "africa" }, { find: "asia" }]);
  await expect(page.locator("#prompt")).toHaveText("Find Africa!");
  await hit(page, "europe").click();
  await expect(land(page, "europe")).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("That's Europe. Try again!");
  await expect.poll(() => spoken(page)).toEqual(["Europe!", "Try again!", "Find", "Africa!"]);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(land(page, "africa")).not.toHaveClass(/hint/);
  await expect(page.locator("body")).not.toContainText(/wrong/i);

  // A second miss locks the question and lifts Africa (golden rule R3).
  await page.waitForTimeout(TAP_GAP);
  await reset(page);
  await hit(page, "asia").click();
  await expect(land(page, "africa")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! That's Africa!");
  await expect.poll(() => spoken(page)).toEqual(["Here it is!", "Africa!"]);
  await page.waitForTimeout(TAP_GAP);
  await hit(page, "africa").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");

  // Right on the retry counts (golden rule R4).
  await page.locator("#next").click();
  await hit(page, "europe").click();
  await page.waitForTimeout(TAP_GAP);
  await reset(page);
  await hit(page, "asia").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText(/That's Asia!$/);
  await expect.poll(async () => (await spoken(page))[1]).toBe("Asia!");
  await expect(land(page, "africa")).not.toHaveClass(/hint/);
});

test("Find: more taps on the map don't cut off the praise; once it ends, a tap says that continent", async ({ page }) => {
  await setDeck(page, [{ find: "africa" }]);
  // A long praise clip: it doesn't end by itself until we say so.
  await page.evaluate(() => {
    window.__hold = true;
    HTMLMediaElement.prototype.play = function () {
      window.__clips.push(new URL(this.src).pathname);
      const el = this;
      (function wait() { if (window.__hold) setTimeout(wait, 20); else el.dispatchEvent(new Event("ended")); })();
      return Promise.resolve();
    };
  });
  await hit(page, "africa").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await spoken(page)).length).toBe(1); // the praise word, still playing
  await page.waitForTimeout(TAP_GAP);
  await hit(page, "europe").click();
  await page.waitForTimeout(200);
  expect(await spoken(page)).toHaveLength(1); // not cut off by "Europe!"
  // The praise finishes: now a tap says the continent's name.
  await page.evaluate(() => { window.__hold = false; });
  await expect.poll(async () => (await spoken(page)).length).toBe(2); // praise, then "Africa!"
  await hit(page, "europe").click();
  await expect.poll(async () => (await spoken(page)).slice(-1)[0]).toBe("Europe!");
});

test("Find: the praise never blocks the map for more than PRAISE_HOLD", async ({ page }) => {
  await setDeck(page, [{ find: "africa" }]);
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = function () { window.__clips.push(new URL(this.src).pathname); return Promise.resolve(); };
  });
  await hit(page, "africa").click();
  await page.waitForTimeout(await page.evaluate(() => PRAISE_HOLD + 100));
  await hit(page, "europe").click();
  await expect.poll(async () => (await spoken(page)).slice(-1)[0]).toBe("Europe!");
});

test("Find: tapping the drawn shape (not only its button) answers too", async ({ page }) => {
  await setDeck(page, [{ find: "asia" }], "big");
  // Far east Siberia: on the shape, away from Asia's button.
  const box = await page.locator("#scene").boundingBox();
  await page.mouse.click(box.x + box.width * (390 / 400), box.y + box.height * (28 / 200));
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Find: tapping a continent's own land near a neighbour's button answers as that continent", async ({ page }) => {
  await setDeck(page, [{ find: "europe" }], "big");
  // Eastern Europe near the Urals (52°E, 60°N), where Asia's bigger button also reaches.
  const box = await page.locator("#scene").boundingBox();
  await page.mouse.click(box.x + box.width * ((52 + 180) / 360), box.y + box.height * ((90 - 60) / 180));
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("a finger sliding across the map never changes the question", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await setDeck(page, [{ home: "kangaroo" }, { find: "asia" }, { find: "africa" }], "big");
  await page.evaluate(() => { index = 1; renderQuestion(); });
  for (const dx of [-150, 150]) {
    await page.evaluate((dx) => {
      const s = document.getElementById("scene"), r = s.getBoundingClientRect();
      const x0 = r.x + r.width / 2, y = r.y + r.height / 2;
      const t0 = new Touch({ identifier: 1, target: s, clientX: x0, clientY: y });
      const t1 = new Touch({ identifier: 1, target: s, clientX: x0 + dx, clientY: y });
      s.dispatchEvent(new TouchEvent("touchstart", { changedTouches: [t0], touches: [t0], bubbles: true }));
      s.dispatchEvent(new TouchEvent("touchend", { changedTouches: [t1], touches: [], bubbles: true }));
    }, dx);
    expect(await page.evaluate(() => index)).toBe(1);
  }
});

test("Where's it from?: the plane carries the animal; a wrong continent loops it back, the right one lands it", async ({ page }) => {
  await setDeck(page, [{ home: "kangaroo" }, { find: "asia" }], "big");
  await expect(page.locator("#prompt")).toHaveText("🦘 Take me home!");
  await expect(page.locator("#plane")).toBeVisible();
  await expect(page.locator("#rider")).toHaveText("🦘");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["A kangaroo!", "Take me home!"]);

  await reset(page);
  await hit(page, "africa").click();
  await expect(page.locator("#plane")).toHaveClass(/loop/);
  await expect.poll(() => spoken(page)).toEqual(["Africa!", "Try again!", "A kangaroo!", "Take me home!"]);

  await page.waitForTimeout(TAP_GAP);
  await reset(page);
  await hit(page, "australia").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Kangaroos live in Australia!");
  await expect(page.locator('.pin[data-k="kangaroo"]')).toHaveCount(1);
  await expect.poll(async () => (await spoken(page))[1]).toBe("Kangaroos live in Australia!");
  const pos = await page.evaluate(() => [$("plane").style.left, $("plane").style.top]);
  expect(pos).toEqual([`${345 / 4}%`, `${128 / 2}%`]);
  // The kangaroo stays home for the rest of the round.
  await page.locator("#next").click();
  await expect(page.locator('.pin[data-k="kangaroo"]')).toHaveCount(1);
  await expect(page.locator("#plane")).toBeHidden();
});

test("Where's it from?: a food asks where it's from, and says the country and continent", async ({ page }) => {
  await setDeck(page, [{ home: "pizza" }, { find: "asia" }], "little");
  await expect(page.locator("#prompt")).toHaveText("🍕 Where am I from?");
  await expect(page.locator("#rider")).toHaveText("🍕");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Pizza!", "Where am I from?"]);
  await reset(page);
  await hit(page, "asia").click();
  await expect.poll(() => spoken(page)).toEqual(["Asia!", "Try again!", "Pizza!", "Where am I from?"]);
  await page.waitForTimeout(TAP_GAP);
  await reset(page);
  await hit(page, "europe").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Pizza comes from Italy, in Europe!");
  await expect.poll(async () => (await spoken(page))[1]).toBe("Pizza comes from Italy, in Europe!");
  await expect(page.locator('.pin[data-k="pizza"]')).toHaveCount(1);
});

test("Antarctica's things: the emperor penguin and the Weddell seal (and never a polar bear)", async ({ page }) => {
  await setDeck(page, [{ home: "weddell-seal" }], "little");
  await expect(page.locator("#prompt")).toHaveText("🦭 Take me home!");
  await hit(page, "antarctica").click();
  await expect(page.locator("#prompt")).toHaveText("Weddell seals live in Antarctica!");
  expect(await page.evaluate(() => ITEMS.some((a) => a.e === "🐻‍❄️"))).toBe(false);
});

test("Puzzle: tap a piece (it says its name), then tap its place; all back = a star", async ({ page }) => {
  await setDeck(page, ["puzzle"], "little");
  await expect(page.locator("#tray .piece")).toHaveCount(7);
  await expect(land(page, "africa")).toHaveClass(/hole/);
  await expect(land(page, "europe")).toHaveClass(/hole/);

  // Nothing in hand: an empty place asks for a piece.
  await hit(page, "africa").click();
  await expect.poll(() => spoken(page)).toEqual(["Pick a piece!"]);

  await reset(page);
  await piece(page, "africa").click();
  await expect(piece(page, "africa")).toHaveClass(/picked/);
  await expect.poll(() => spoken(page)).toEqual(["Africa!"]);
  await reset(page);
  await hit(page, "asia").click();
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "Africa!"]);
  await expect(page.locator("#tray .piece")).toHaveCount(7);

  await hit(page, "africa").click();
  await expect(page.locator("#tray .piece")).toHaveCount(6);
  await expect(land(page, "africa")).not.toHaveClass(/hole/);
  for (const k of ["asia", "north-america", "south-america", "europe", "australia"]) {
    await piece(page, k).click();
    await hit(page, k).click();
  }
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await reset(page);
  await piece(page, "antarctica").click();
  await hit(page, "antarctica").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#tray .piece")).toHaveCount(0);
  await expect(page.locator("#prompt")).toHaveText("You put the whole world together! 🧩");
  await expect.poll(() => spoken(page)).toEqual(["Antarctica!", "Antarctica!", "You put the whole world together!"]);
});

test("Puzzle: dragging a piece onto its place puts it back, and a drag never changes the page", async ({ page }) => {
  await setDeck(page, ["puzzle", { find: "asia" }], "big");
  await expect(page.locator("#tray .piece")).toHaveCount(7);
  const from = await piece(page, "australia").boundingBox();
  const to = await hit(page, "australia").boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y - 20, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator("#tray .piece")).toHaveCount(6);
  await expect(land(page, "australia")).not.toHaveClass(/hole/);
  expect(await page.evaluate(() => index)).toBe(0);

  // Dropped in the sea: nothing placed, the piece goes back to the tray.
  const p2 = await piece(page, "europe").boundingBox();
  const scene = await page.locator("#scene").boundingBox();
  await page.mouse.move(p2.x + p2.width / 2, p2.y + p2.height / 2);
  await page.mouse.down();
  await page.mouse.move(scene.x + scene.width * 0.42, scene.y + scene.height * 0.75, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator("#tray .piece")).toHaveCount(6);
  // Back in the tray (no drag offset), still in hand so a tap on its place finishes the job.
  expect(await piece(page, "europe").evaluate((b) => b.style.transform)).toBe("");
  await expect(piece(page, "europe")).toHaveClass(/picked/);
  await hit(page, "europe").click();
  await expect(page.locator("#tray .piece")).toHaveCount(5);
  expect(await page.evaluate(() => index)).toBe(0);
});

test("Puzzle: pieces don't start a swipe on touch screens", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await setDeck(page, ["puzzle", { find: "asia" }], "big");
  await page.evaluate(() => {
    const b = document.querySelector("#tray .piece");
    const r = b.getBoundingClientRect();
    const t0 = new Touch({ identifier: 1, target: b, clientX: r.x + 10, clientY: r.y + 10 });
    const t1 = new Touch({ identifier: 1, target: b, clientX: r.x - 150, clientY: r.y + 10 });
    b.dispatchEvent(new TouchEvent("touchstart", { changedTouches: [t0], touches: [t0], bubbles: true }));
    b.dispatchEvent(new TouchEvent("touchend", { changedTouches: [t1], touches: [], bubbles: true }));
  });
  expect(await page.evaluate(() => index)).toBe(0);
});

test("keyboard: Down/Up move through the continents west to east; Enter picks; a held Enter taps once", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [{ find: "africa" }, { find: "asia" }], "big");
  const order = [];
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press("ArrowDown");
    order.push(await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  }
  expect(order).toEqual(["North America", "South America", "Europe", "Africa", "Asia", "Australia", "Antarctica"]);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp"); // Africa
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");

  // A held Enter on a wrong continent counts as one try only.
  await setDeck(page, [{ find: "africa" }]);
  await hit(page, "europe").focus();
  await page.keyboard.down("Enter");
  for (let i = 0; i < 4; i++) await page.keyboard.down("Enter"); // auto-repeat
  await page.keyboard.up("Enter");
  expect(await page.evaluate(() => states[0].tries)).toBe(1);
});

test("keyboard: a whole puzzle with Enter and the arrows", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, ["puzzle"], "little");
  for (let n = 0; n < 7; n++) {
    await page.locator("#tray .piece").first().focus();
    await page.keyboard.press("Enter");
    const k = await page.evaluate(() => states[0].sel);
    await hit(page, k).focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("arrow keys move between items; browser shortcuts don't", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => index)).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect(await page.evaluate(() => index)).toBe(0);
  await page.keyboard.press("Alt+ArrowRight");
  expect(await page.evaluate(() => index)).toBe(0);
});

test("swipe left goes to the next item, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect(await page.evaluate(() => index)).toBe(1);
  await swipe(page, 150);
  expect(await page.evaluate(() => index)).toBe(0);
});

test("Help me makes the answer glow; the hint also comes by itself after 10 seconds", async ({ page }) => {
  await page.clock.install();
  await openApp(page, "world-explorer", { seed: 3 });
  await setDeck(page, [{ find: "australia" }], "big");
  await page.locator("#hintBtn").click();
  await expect(land(page, "australia")).toHaveClass(/hint/);
  await expect(page.locator("#msg")).toHaveText("Here's a clue! 💡");
  await setDeck(page, [{ home: "panda" }], "big");
  await expect(land(page, "asia")).not.toHaveClass(/hint/);
  await page.clock.fastForward(10_500);
  await expect(land(page, "asia")).toHaveClass(/hint/);
});

test("finish: the whole world lights up with every animal taken home; Practise again, then the shield", async ({ page }) => {
  await setDeck(page, [{ home: "giraffe" }, { home: "panda" }], "little");
  await hit(page, "africa").click();
  await page.locator("#next").click();
  await page.locator("#next").click();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#prompt")).toHaveText("All done!");
  await expect(page.locator("#scene")).toHaveClass(/world/);
  await expect(page.locator('.pin[data-k="giraffe"]')).toHaveCount(1);
  await expect(page.locator('.pin[data-k="panda"]')).toHaveCount(0);
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#finish")).toContainText("map or a globe");
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await expect(hit(page, "asia")).toBeDisabled();
  // Practise again: just the panda; taking it home earns the shield
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await hit(page, "asia").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^You got 1 of 1! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();

  await setDeck(page, [{ find: "asia" }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
});

test("settings: each level shows its own games; game, level and round size each start a new game; Esc closes", async ({ page }) => {
  await toggleSettings(page);
  const visible = async () => page.locator('.chip[data-group="mode"]:visible').evaluateAll((cs) => cs.map((c) => c.dataset.val));
  expect(await visible()).toEqual(["meet", "find", "home", "puzzle", "mix"]);
  await expect(chip(page, "mode", "home")).toHaveText("Where's it from?");
  await chip(page, "mode", "find").click();
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  expect(await page.evaluate(() => deck.every((q) => q.type === "find"))).toBe(true);
  await chip(page, "round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  await expect(chip(page, "round", 8)).toHaveAttribute("aria-pressed", "true");
  await chip(page, "mode", "home").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "home"))).toBe(true);

  // Big explorer: Where's it from? isn't one of its games, so the round falls back to Mix.
  await chip(page, "level", "big").click();
  expect(await visible()).toEqual(["countries", "fly", "find", "puzzle", "mix"]);
  await expect(chip(page, "mode", "mix")).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => deck.map((q) => q.type))).toEqual(["countries", "find", "find", "find", "find", "fly"]);
  await chip(page, "mode", "puzzle").click();
  await expect(page.locator("#tray .piece")).toHaveCount(7);
  await chip(page, "mode", "fly").click();
  await expect(page.locator("#flyBtn")).toBeVisible();
  // Find is in both levels: it stays picked when the level changes.
  await chip(page, "mode", "find").click();
  await chip(page, "level", "little").click();
  await expect(chip(page, "mode", "find")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

test("reduced motion: the plane jumps instead of flying, the animal is there at once, same words", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setDeck(page, [{ home: "llama" }], "big");
  await hit(page, "south-america").click();
  const still = await page.evaluate(() => ({
    plane: getComputedStyle($("plane")).transitionDuration,
    pin: Number(getComputedStyle(document.querySelector('.pin[data-k="llama"]')).opacity),
    anims: [...document.querySelectorAll("#scene *")].filter((e) => getComputedStyle(e).animationName !== "none").length,
  }));
  expect(still.plane.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
  expect(still.pin).toBe(1);
  expect(still.anims).toBe(0);
  await expect.poll(async () => (await spoken(page))[1]).toBe("Llamas live in South America!");
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, ["meet", { find: "europe" }, { home: "bison" }, "puzzle"], "big");
  for (const k of ["north-america", "south-america", "europe", "africa", "asia", "australia", "antarctica"]) {
    await hit(page, k).click();
  }
  await toggleSettings(page);
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.evaluate(() => { index = 1; renderQuestion(); });
  await hit(page, "asia").click();
  await hit(page, "europe").click();
  await page.locator("#next").click();
  await hit(page, "africa").click();
  await hit(page, "north-america").click();
  await page.locator("#next").click();
  await piece(page, "australia").click();
  await hit(page, "australia").click();
  await page.waitForTimeout(300);
  const level1 = await playedClips(page); // setDeck clears the record
  await setDeck(page, ["countries", "fly"], "big");
  for (const k of ["africa", "antarctica", "australia"]) {
    await hit(page, k).click();
    await page.locator("#countries .ctry").first().click();
    await page.locator("#zoomOut").click();
  }
  await page.locator("#next").click();
  await page.locator("#flyBtn").click();
  await page.waitForTimeout(300);
  const played = [...level1, ...(await playedClips(page))];
  if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
  else {
    expect(played.some((p) => p.includes("/audio/"))).toBe(true);
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "world-explorer", { seed: 3, failClips: true });
  await setDeck(page, [{ find: "africa" }]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Find", "Africa!"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
// Every continent's button is at least 44px and no two overlap, even small Europe and Australia on a 320px phone.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} the continents' buttons are big enough, never overlap, and nothing sits under the arrows`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const problems = [];
    for (const items of [[{ find: "europe" }], ["puzzle"]]) {
      await setDeck(page, items, "big");
      problems.push(...(await page.evaluate(() => {
        const out = [];
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const name = (e) => e.dataset.k || e.id || e.className;
        const els = [...document.querySelectorAll("#scene, .hit, #tray .piece, .buttons .btn, #prompt")];
        for (const e of els) {
          const r = e.getBoundingClientRect();
          if (arrows.some((a) => hit(a, r))) out.push(`${name(e)} under an arrow`);
          if (r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${name(e)} off screen`);
          if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        const scene = document.getElementById("scene").getBoundingClientRect();
        const hits = [...document.querySelectorAll(".hit")];
        hits.forEach((a, i) => {
          const ra = a.getBoundingClientRect();
          if (ra.top < scene.top - 0.5 || ra.bottom > scene.bottom + 0.5 || ra.left < scene.left - 0.5 || ra.right > scene.right + 0.5) out.push(`${a.dataset.k} outside the map`);
          hits.slice(i + 1).forEach((b) => { if (hit(ra, b.getBoundingClientRect())) out.push(`${a.dataset.k} overlaps ${b.dataset.k}`); });
        });
        return out;
      })));
    }
    expect(problems).toEqual([]);
  });
}

/* ---------- Level 2 ---------- */

test("Countries: a continent zooms in, says how many countries, and shows five flags to tap", async ({ page }) => {
  await setDeck(page, ["countries", { find: "asia" }], "big");
  await expect(page.locator("#prompt")).toHaveText("Tap a continent to see its countries!");
  await expect(page.locator("#countries .ctry")).toHaveCount(0);

  await hit(page, "africa").click();
  await expect(page.locator("#scene")).toHaveClass(/zoomed/);
  expect(await page.locator("#map").getAttribute("viewBox")).not.toBe("0 0 400 200");
  await expect(land(page, "europe")).toHaveClass(/dim/);
  await expect(page.locator("#msg")).toHaveText("Africa: 54 countries. Tap a flag!");
  await expect.poll(() => spoken(page)).toEqual(["Africa!", "Africa has 54 countries!"]);
  await expect(page.locator("#countries .ctry:not(.back)")).toHaveText(["Egypt", "Kenya", "South Africa", "Nigeria", "Morocco"]);
  await expect(page.locator("#over .flagpin")).toHaveCount(5);
  // Every flag is a drawing, never an emoji.
  await expect(page.locator("#countries .ctry svg.flag")).toHaveCount(5);

  await reset(page);
  await page.getByRole("button", { name: "Kenya" }).click();
  await expect(page.getByRole("button", { name: "Kenya" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#over .flagpin.on[data-k="ke"]')).toHaveCount(1);
  await expect.poll(() => spoken(page)).toEqual(["Kenya!"]);

  // Back to the whole world, by the button or by tapping the sea.
  await page.getByRole("button", { name: "Whole world" }).click();
  await expect(page.locator("#scene")).not.toHaveClass(/zoomed/);
  expect(await page.locator("#map").getAttribute("viewBox")).toBe("0 0 400 200");
  await expect(page.locator("#msg")).toHaveText("1 of 7 continents visited");

  await reset(page);
  await hit(page, "australia").click();
  await expect.poll(() => spoken(page)).toEqual(["Australia!", "Australia and the islands near it are called Oceania. Oceania has 14 countries!"]);
  await expect(page.locator("#msg")).toHaveText("Oceania: 14 countries. Tap a flag!");
  const scene = await page.locator("#scene").boundingBox();
  await page.mouse.click(scene.x + 6, scene.y + 6); // the sea in the corner
  await expect(page.locator("#scene")).not.toHaveClass(/zoomed/);

  for (const k of ["north-america", "south-america", "europe", "asia"]) {
    await hit(page, k).click();
    await page.locator("#zoomOut").click();
  }
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await reset(page);
  await hit(page, "antarctica").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(() => spoken(page)).toEqual([
    "Antarctica!", "Antarctica has zero countries! Only scientists live there, and they take turns.", "You visited every continent!"]);
  await expect(page.locator("#countries .ctry:not(.back)")).toHaveText([/Scientists$/]);
  await reset(page);
  await page.getByRole("button", { name: "Scientists" }).click();
  await expect.poll(() => spoken(page)).toEqual(["Scientists from many countries come here to study the ice."]);
});

test("Countries: tapping another continent while zoomed in moves there; Help me lights the next one", async ({ page }) => {
  await setDeck(page, ["countries"], "big");
  await page.locator("#hintBtn").click();
  await expect(land(page, "north-america")).toHaveClass(/hint/);
  await hit(page, "europe").click();
  // Asia sits next to Europe, so part of it is on screen: tapping its land moves there.
  const at = await page.evaluate(() => { // 70°E 55°N, in Asia and still on screen while zoomed into Europe
    const svg = $("map"), p = svg.createSVGPoint();
    [p.x, p.y] = project([70, 55]);
    const s = p.matrixTransform(svg.getScreenCTM());
    return [s.x, s.y];
  });
  await page.mouse.click(at[0], at[1]);
  await expect(page.locator("#msg")).toHaveText("Asia: 48 countries. Tap a flag!");
  await page.locator("#hintBtn").click();
  await expect(page.locator("#zoomOut")).toHaveClass(/hint/);
});

test("Fly: the plane flies the curved way from Toronto to Hyderabad, then a globe shows it straight", async ({ page }) => {
  await setDeck(page, ["fly", { find: "asia" }], "big");
  await expect(page.locator("#prompt")).toHaveText("Fly from Toronto to Hyderabad! ✈️");
  await expect(page.locator("#msg")).toHaveText("About 12,900 km. Tap the plane to fly!");
  await expect(page.locator("#over .city text")).toHaveText(["Toronto", "Hyderabad"]);
  await expect(page.locator("#over .straight")).toHaveCount(1);
  await expect(page.locator("#globeBox")).toBeHidden();
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["Let's fly from Toronto, in Canada, to Hyderabad, in India!", "Tap the plane to fly!"]);
  // The plane waits in Toronto.
  const planeAt = () => page.evaluate(() => [parseFloat($("plane").style.left), parseFloat($("plane").style.top)]);
  const [sx, sy] = await planeAt();
  expect(sx).toBeCloseTo((-79.63 + 180) / 360 * 100, 2);
  expect(sy).toBeCloseTo((90 - 43.68) / 180 * 100, 2);

  await reset(page);
  await page.locator("#flyBtn").click();
  // Reduced motion (the test default): it lands at once, with the same words.
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#globeBox")).toBeVisible();
  await expect(page.locator("#prompt")).toHaveText("On a globe, the way is straight! 🌍");
  await expect.poll(() => spoken(page)).toEqual([
    "Look! The plane flies up, near the top of the world.",
    "The Earth is round like a ball, so the shortest way looks curved on a flat map.",
    "On a globe, the way is straight!"]);
  const [ex, ey] = await planeAt();
  expect(ex).toBeCloseTo((78.43 + 180) / 360 * 100, 2);
  expect(ey).toBeCloseTo((90 - 17.24) / 180 * 100, 2);
  // The drawn way goes far north of both cities (it bends up), unlike the straight line.
  const top = await page.evaluate(() => Math.min(...document.querySelector("#over .route").getAttribute("points").split(" ").map((p) => +p.split(",")[1])));
  expect(top).toBeLessThan((90 - 70) / 0.9);
  await expect(page.locator("#flyBtn")).toHaveText(/Fly again/);
  await expect(page.locator("#globe polyline.route")).toHaveCount(1);
});

test("Fly: with motion the plane really flies (about 4 seconds), and leaving mid-air starts it over", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setDeck(page, ["fly", { find: "asia" }], "big");
  await page.locator("#flyBtn").click();
  await expect(page.locator("#flyBtn")).toBeDisabled();
  await page.waitForTimeout(1200);
  const mid = await page.evaluate(() => states[0].prog);
  expect(mid).toBeGreaterThan(5);
  expect(mid).toBeLessThan(60);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  // Next and back again: the trip waits in Toronto again.
  await page.locator("#next").click();
  await page.locator("#back").click();
  expect(await page.evaluate(() => [states[0].stage, states[0].prog])).toEqual([0, 0]);
  await page.locator("#flyBtn").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 1", { timeout: 8000 });
  await expect(page.locator("#globeBox")).toBeVisible();
});

test("the old World Puzzle address opens World Explorer", async ({ page }) => {
  await page.goto("/apps/world-puzzle/index.html");
  await expect(page).toHaveURL(/\/apps\/world-explorer\/index\.html$/);
  await expect(page.locator("h1")).toHaveText("World Explorer");
});

test("rounds played as World Puzzle carry over to World Explorer", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("ll.plays", JSON.stringify({ v: 1, days: {
    "2026-12-01": { "world-puzzle": { rounds: 2, stars: 7 }, "number-pals": { rounds: 1, stars: 3 } },
    "2026-12-02": { "world-puzzle": { rounds: 1, stars: 2 }, "world-explorer": { rounds: 1, stars: 4 } },
  } })));
  await page.reload();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("ll.plays")));
  expect(log.days).toEqual({
    "2026-12-01": { "world-explorer": { rounds: 2, stars: 7 }, "number-pals": { rounds: 1, stars: 3 } },
    "2026-12-02": { "world-explorer": { rounds: 2, stars: 6 } },
  });
});

// Level 2 controls on phones: the flag buttons and the Fly button are big enough and never under the arrows.
// Also with a wide fallback font (no Fredoka offline, and no Trebuchet MS on Linux): longer names wrap more.
for (const [w, h, font] of [[320, 568], [360, 740], [412, 915], [320, 568, "DejaVu Sans"]]) {
  test(`at ${w}×${h}${font ? ` in ${font}` : ""} the flag buttons, Fly and the globe fit and are big enough`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    if (font) await page.addStyleTag({ content: `body, button { font-family: "${font}" !important; }` });
    const problems = [];
    for (const [items, k] of [[["countries"], "europe"], [["countries"], "australia"], [["fly"], null]]) {
      await setDeck(page, items, "big");
      if (k) await hit(page, k).click(); else await page.locator("#flyBtn").click();
      problems.push(...(await page.evaluate(() => {
        const out = [];
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        for (const e of document.querySelectorAll("#countries .ctry, #flybar:not([hidden]) #flyBtn")) {
          const r = e.getBoundingClientRect();
          const name = e.dataset.k || e.id;
          if (arrows.some((a) => over(a, r))) out.push(`${name} under an arrow`);
          if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${name} off screen`);
          if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        return out;
      })));
    }
    expect(problems).toEqual([]);
  });
}
