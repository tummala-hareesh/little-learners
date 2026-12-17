// Browser play-through tests for Animal Detectives: Meet the groups (the child taps each group's clues)
// and Which group? (name an animal's group, with a magnifying-glass clue).
const { test, expect } = require("@playwright/test");
const { openApp, playedClips, clipExists, swipe } = require("../helpers");

/** Replace the round with fixed items: "meet", or { quiz: "<animal>", choices?: [...] }. */
async function setDeck(page, items) {
  await page.evaluate((items) => {
    stopAudio();
    deck = items.map((it) => it === "meet" ? { type: "meet" }
      : { type: "quiz", animal: it.quiz, choices: it.choices || quizChoices(it.quiz) });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, items);
}
const reset = (page) => page.evaluate(() => { window.__spoken.length = 0; window.__clips.length = 0; });
/** What the game said: clip texts (in order), then device-voice speech (in order). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const big = (page) => page.evaluate(() => { level = "big"; });
const pick = (page, g) => page.locator(`.pick[data-group="${g}"]`);
const target = (page, t) => page.locator(`.target[data-target="${t}"]`);
/** Tap a scene target. The glowing one pulses forever, so it is never "stable" for a normal click. */
const tap = (page, t) => target(page, t).click({ force: true });
const choice = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
/** One tap answers (golden rule R1); wait out the one-tap window so the next tap counts. */
const answer = async (page, v) => { await choice(page, v).click({ force: true }); await page.waitForTimeout(TAP_GAP); };
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const scene = (page) => page.locator("#scene");
const TARGETS = { mammal: ["fur", "puppies"], bird: ["wing", "egg"], fish: ["gill", "fin"], reptile: ["back", "nest"], amphibian: ["skin", "pond", "pond", "pond"] };

test.beforeEach(async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3 });
});

test("starts with three groups to meet, then four quiz questions; the picker shows pictures, not names", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(7);
  await expect(page.locator("#progress .dot.loop")).toHaveCount(3);
  await expect(page.locator("#prompt")).toHaveText("Pick an animal to look at!");
  await expect(page.locator(".pick")).toHaveText(["🐶", "🐔", "🐠"]);
  await expect(page.getByRole("button", { name: "A dog with two puppies" })).toBeVisible();
  await expect(scene(page)).toBeHidden();
  await expect.poll(() => spoken(page)).toContain("Pick an animal to look at!");
  await expect(page.locator("#back")).toBeDisabled();
});

test("Meet: tap the two clues, then hear and read the group's name, and it gets a badge", async ({ page }) => {
  await setDeck(page, ["meet", "meet"]);
  await pick(page, "bird").click();
  await expect(scene(page)).toHaveClass(/g-bird/);
  await expect(page.locator(".s-bird")).toBeVisible();
  await expect(page.locator(".s-mammal")).toBeHidden();
  await expect(page.locator("#prompt")).toHaveText("Tap the wing!");
  await expect(target(page, "wing")).toHaveClass(/glow/);
  await expect(page.locator(".target.glow")).toHaveCount(1);
  await expect(page.locator("#word")).toHaveText("");
  await expect.poll(() => spoken(page)).toEqual(["Tap the wing!"]);

  await reset(page);
  await tap(page, "wing");
  await expect(scene(page)).toHaveClass(/b1/);
  await expect(page.locator("#msg")).toHaveText("Only birds have feathers.");
  await expect(target(page, "egg")).toHaveClass(/glow/);
  await expect(page.locator("#word")).toHaveText("");
  await expect.poll(() => spoken(page)).toEqual(["Only birds have feathers.", "Tap the egg!"]);

  await reset(page);
  await tap(page, "egg");
  await expect(scene(page)).toHaveClass(/b2/);
  await expect(page.locator("#word")).toHaveText("Bird");
  await expect(page.locator("#prompt")).toHaveText("You found a bird!");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator(".target.glow")).toHaveCount(0);
  await expect.poll(() => spoken(page)).toEqual(["Baby birds hatch from eggs.", "Feathers and eggs. That's a bird!"]);

  // the next pick: bird is found, and just says its name again
  await page.locator("#next").click();
  await expect(pick(page, "bird")).toHaveClass(/met/);
  await expect(pick(page, "bird")).toHaveAttribute("aria-label", "Bird, found");
  await reset(page);
  await pick(page, "bird").click();
  await expect.poll(() => spoken(page)).toEqual(["Feathers and eggs. That's a bird!"]);
  await expect(page.locator("#picker")).toBeVisible();
  await pick(page, "fish").click();
  await expect(scene(page)).toHaveClass(/g-fish/);
});

test("Meet: a found clue plays again when tapped; a later clue just repeats what to tap", async ({ page }) => {
  await setDeck(page, ["meet"]);
  await pick(page, "mammal").click();
  await reset(page);
  await tap(page, "puppies");
  await expect(target(page, "puppies")).toHaveClass(/wobble/);
  expect(await page.evaluate(() => states[0].at)).toBe(0);
  await expect.poll(() => spoken(page)).toEqual(["Tap the fur!"]);
  await tap(page, "fur");
  await tap(page, "puppies");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  // Finding the last clue plays two clips; let the second one start before clearing, or it lands after the reset.
  await expect.poll(async () => (await spoken(page)).at(-1)).toBe("Hair and milk. That's a mammal!");
  await reset(page);
  await tap(page, "fur");
  await expect(scene(page)).toHaveClass(/p1/);
  await expect(scene(page)).toHaveClass(/b2/);
  await expect.poll(() => spoken(page)).toEqual(["Mammals have hair or fur, even if it's only a little."]);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("Meet the amphibian: three taps on the pond, eggs to tadpole to legs to frog; tapping again replays", async ({ page }) => {
  await big(page);
  await setDeck(page, ["meet"]);
  await expect(page.locator(".pick")).toHaveCount(5);
  await pick(page, "amphibian").click();
  await tap(page, "skin");
  await expect(scene(page)).toHaveClass(/ch0/);
  await tap(page, "pond");
  await expect(scene(page)).toHaveClass(/ch1/);
  await expect(page.locator("#msg")).toHaveText("A tadpole!");
  await expect(page.locator(".s-amphibian")).toHaveAttribute("aria-label", /a tadpole$/);
  await tap(page, "pond");
  await expect(scene(page)).toHaveClass(/ch2/);
  await expect(page.locator("#msg")).toHaveText("Now it has legs!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await reset(page);
  await tap(page, "pond");
  await expect(scene(page)).toHaveClass(/ch3/);
  await expect(page.locator("#word")).toHaveText("Amphibian");
  await expect(page.locator("#prompt")).toHaveText("You found an amphibian!");
  await expect.poll(() => spoken(page)).toEqual(["Most start life in water and change as they grow.", "Damp skin and a big change. That's an amphibian!"]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await tap(page, "pond");
  await expect(scene(page)).toHaveClass(/ch0/);
  await expect(scene(page)).toHaveClass(/ch3/, { timeout: 6000 });
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("leaving a pond replay stops it from touching the next scene", async ({ page }) => {
  await big(page);
  await setDeck(page, ["meet", "meet"]);
  await page.evaluate(() => { Object.assign(states[0], { group: "amphibian", at: 2, change: 3, solved: true }); renderQuestion(); });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await tap(page, "pond");
  await page.locator("#next").click();
  await pick(page, "fish").click();
  await page.waitForTimeout(3000);
  expect(await scene(page).getAttribute("class")).toBe("g-fish");
});

test("every group's scene can be found at Big explorer; each target is a button of its own", async ({ page }) => {
  await big(page);
  await setDeck(page, Object.keys(TARGETS).map(() => "meet"));
  let n = 0;
  for (const [g, list] of Object.entries(TARGETS)) {
    await pick(page, g).click();
    await expect(page.locator(`.s-${g}`)).toHaveAttribute("aria-label", /.+/);
    await expect(page.locator("#scene").getByRole("button")).toHaveCount(2);
    for (const t of list) await tap(page, t);
    await expect(page.locator("#stars")).toHaveText(`⭐ ${++n}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 5 of 5! Here is your shield!/);
});

test("a group left half-way carries on when it's picked again later", async ({ page }) => {
  await setDeck(page, ["meet", "meet"]);
  await pick(page, "fish").click();
  await tap(page, "gill");
  await page.locator("#next").click();
  await pick(page, "fish").click();
  await expect(page.locator("#prompt")).toHaveText("Tap the fin!");
  await page.locator("#back").click();
  await expect(page.locator("#picker")).toBeVisible(); // the first item is free for another animal
  expect(await page.evaluate(() => states.map((s) => s.group))).toEqual([null, "fish"]);
});

test("Which group?: one tap answers; the right one gets praise, the clue and the sentence", async ({ page }) => {
  await setDeck(page, [{ quiz: "bat" }]);
  await expect(page.locator("#prompt")).toHaveText("A bat! Which group is it in?");
  await expect(page.locator("#animal")).toHaveAttribute("aria-label", "bat");
  await expect(page.locator("#choices .choice")).toHaveText(["Mammal", "Bird", "Fish"]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["A bat", "Which group is it in?"]);
  await reset(page);
  await choice(page, "mammal").click();
  await expect(choice(page, "mammal")).toHaveClass(/done/);
  await expect(page.locator("#prompt")).toHaveText("A bat is a mammal!");
  await expect(page.locator("#word")).toHaveText("Mammal");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await spoken(page)).slice(1))
    .toEqual(["It flies, but it has fur, and its baby drinks milk.", "A bat", "is a", "mammal"]);
});

test("Which group?: a miss says the group, Try again and the clue; a second miss locks and shows the answer", async ({ page }) => {
  await setDeck(page, [{ quiz: "dolphin" }]);
  await answer(page, "fish");
  await expect(choice(page, "fish")).toHaveClass(/faded/);
  await expect(choice(page, "fish")).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("Try again! It swims like a fish, but its baby drinks milk.");
  await expect(page.locator("#card")).toHaveClass(/look/);
  await expect(page.locator(".hint")).toHaveCount(0);
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["fish", "Try again!", "It swims like a fish, but its baby drinks milk."]);
  await answer(page, "bird");
  await expect(choice(page, "mammal")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText("Here it is! A dolphin is a mammal!");
  await answer(page, "mammal"); // locked: changes nothing
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("the magnifying glass plays the animal's clue without giving the answer away", async ({ page }) => {
  await setDeck(page, [{ quiz: "penguin" }, "meet"]);
  await page.locator("#hintBtn").click();
  await expect(page.locator("#card")).toHaveClass(/look/);
  await expect(page.locator("#msg")).toHaveText("It can't fly, but it has feathers. 🔍");
  await expect(page.locator(".hint")).toHaveCount(0);
  await expect.poll(() => spoken(page)).toEqual(["It can't fly, but it has feathers."]);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await expect(page.locator(".pick.hint")).toHaveCount(3);
  await pick(page, "fish").click({ force: true });
  await page.locator("#hintBtn").click();
  await expect(target(page, "gill")).toHaveClass(/hint/);
});

test("drawn animals show a drawing; a lookalike's group is always one of the answers", async ({ page }) => {
  await big(page);
  await setDeck(page, [{ quiz: "newt" }, { quiz: "eel" }]);
  await expect(page.locator("#animal svg use")).toHaveAttribute("href", "#art-newt");
  await expect(choice(page, "reptile")).toBeVisible();
  await expect(choice(page, "amphibian")).toBeVisible();
  await answer(page, "amphibian");
  await expect(page.locator("#prompt")).toHaveText("A newt is an amphibian!");
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("An eel! Which group is it in?");
  await expect(choice(page, "reptile")).toBeVisible();
});

test("a hint appears by itself after 10 seconds", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator(".pick.hint")).toHaveCount(3);
});

test("a solved item shows the same result when you come back", async ({ page }) => {
  await setDeck(page, [{ quiz: "owl" }, "meet"]);
  await answer(page, "bird");
  await page.locator("#next").click();
  await pick(page, "mammal").click();
  await tap(page, "fur");
  await page.locator("#back").click();
  await expect(choice(page, "bird")).toHaveClass(/done/);
  await expect(page.locator("#msg")).toHaveText("It has soft feathers.");
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("Tap the puppies!");
  await expect(scene(page)).toHaveClass(/b1/);
});

test("keys: numbers pick an animal, Up/Down reach the clues and Enter taps; 1–3 tap the groups", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, ["meet", { quiz: "shark" }]);
  await page.keyboard.press("2");
  await expect(scene(page)).toHaveClass(/g-bird/);
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowDown");
  await expect(target(page, "wing")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(target(page, "wing")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("3");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("a held Enter taps once: it can't race through the pond or answer twice", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await big(page);
  await setDeck(page, ["meet", { quiz: "frog" }]);
  await page.evaluate(() => { Object.assign(states[0], { group: "amphibian", at: 1 }); renderQuestion(); });
  await target(page, "pond").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.down("Enter"); // the 2nd onwards are repeats
  await page.keyboard.up("Enter");
  await expect(scene(page)).toHaveClass(/ch1/);
  await page.locator("#next").click();
  await choice(page, "amphibian").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(choice(page, "amphibian")).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("settings fit a small sideways phone (the panel scrolls)", async ({ page, isMobile }) => {
  test.skip(isMobile, "viewport set explicitly; run once");
  await page.setViewportSize({ width: 568, height: 320 });
  await page.locator("#settingsBtn").click();
  expect(await page.evaluate(() => document.getElementById("setup").getBoundingClientRect().bottom <= innerHeight)).toBe(true);
  await page.locator("#voice").selectOption("boy");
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

test("finishing a full round shows the stars and Play again restarts", async ({ page }) => {
  test.slow();
  const n = await page.evaluate(() => deck.length);
  const groups = ["mammal", "bird", "fish"];
  for (let i = 0; i < n; i++) {
    const g = await page.evaluate(() => deck[index].type === "quiz" ? animalOf(deck[index].animal).group : null);
    if (g) await answer(page, g);
    else {
      await pick(page, groups[i]).click();
      for (const t of TARGETS[groups[i]]) await tap(page, t);
    }
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 7 of 7! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish")).not.toContainText("🔍");
  await expect(page.locator("#finish")).toContainText("Can you spot an animal outside");
  await expect(page.locator("#card")).toBeHidden();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#sayBtn")).toBeDisabled();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  await page.locator("#next").click();
  expect(await page.evaluate(() => index)).toBe(0);
  await expect(page.locator("#finish")).toHaveCount(0);
  await expect(page.locator("#picker")).toBeVisible();
  await expect(page.locator(".pick.met")).toHaveCount(0);
});

test("skipping gets Let's practise and isn't logged; a miss gets Practise again for just that one", async ({ page }) => {
  await setDeck(page, [{ quiz: "dog" }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
  await setDeck(page, [{ quiz: "dog" }, { quiz: "dolphin" }]);
  await answer(page, "bird");
  await answer(page, "fish");
  await page.locator("#next").click();
  await answer(page, "mammal");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#prompt")).toHaveText("A dog! Which group is it in?");
  await answer(page, "mammal");
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
});

test("settings: game, level, groups to meet and quiz size each start a new game; Esc closes", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "mode", "quiz").click();
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  await chip(page, "round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  await chip(page, "mode", "meet").click();
  await expect(page.locator("#progress .dot.loop")).toHaveCount(3);
  await chip(page, "level", "big").click();
  await expect(page.locator("#progress .dot.loop")).toHaveCount(5);
  await chip(page, "meets", 2).click();
  await expect(page.locator("#progress .dot.loop")).toHaveCount(2);
  await expect(chip(page, "meets", 2)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "meets", 5)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

for (const motion of ["reduce", "no-preference"]) {
  test(`every clue ends on a readable still picture (motion: ${motion})`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: motion });
    await big(page);
    for (const [g, list] of Object.entries(TARGETS)) {
      await setDeck(page, ["meet"]);
      await pick(page, g).click();
      const op = (c) => page.evaluate(([g, c]) => [...document.querySelectorAll(`.s-${g} ${c}`)].map((e) => Number(getComputedStyle(e).opacity)), [g, c]);
      expect(new Set([...(await op(".a1")), ...(await op(".a2"))]), g).toEqual(new Set([0]));
      for (const t of list) await tap(page, t);
      if (motion === "reduce") {
        expect(await page.evaluate(() => document.getAnimations().length), g).toBe(0);
      } else {
        await page.evaluate((g) => Promise.all([...document.querySelectorAll(`.s-${g} *`)].flatMap((e) => e.getAnimations()).map((a) => a.finished)), g);
      }
      const after = [...(await op(".a1")), ...(await op(".a2"))];
      expect(after.length + (g === "amphibian" ? 1 : 0), g).toBeGreaterThan(1);
      expect(new Set(after), g).toEqual(new Set([1]));
      if ((await op(".x2")).length) expect(new Set(await op(".x2")), g).toEqual(new Set([0]));
      if (g === "amphibian") expect(await op(".st")).toEqual([0, 0, 0, 1]);
    }
  });
}

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await big(page);
  await setDeck(page, ["meet", { quiz: "toad" }]);
  await pick(page, "amphibian").click();
  for (const t of TARGETS.amphibian) await tap(page, t);
  await page.locator("#settingsBtn").click();
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await answer(page, await page.evaluate(() => deck[1].choices.find((c) => c !== "amphibian")));
  await answer(page, "amphibian");
  await page.waitForTimeout(300);
  const played = await playedClips(page);
  if (!(await page.evaluate(() => CLIPS_RECORDED))) expect(played).toEqual([]);
  else {
    expect(played.some((p) => p.includes("/audio/"))).toBe(true);
    expect(played.some((p) => p.includes("/audio-m/"))).toBe(true);
    expect(played.filter((p) => !clipExists(p))).toEqual([]);
  }
  expect(bad).toEqual([]);
});

test("a clip that fails to play falls back to the device voice", async ({ page }) => {
  await openApp(page, "animal-detectives", { seed: 3, failClips: true });
  await setDeck(page, [{ quiz: "duck" }]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["A duck", "Which group is it in?"]);
});

test("a clip blocked before the first touch is said on that touch", async ({ page }) => {
  test.skip(!(await page.evaluate(() => CLIPS_RECORDED)), "needs clips");
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    let touched = false;
    addEventListener("click", () => { touched = true; }, true);
    HTMLMediaElement.prototype.play = function () {
      return touched ? play.call(this) : Promise.reject(new DOMException("blocked", "NotAllowedError"));
    };
  });
  await page.reload();
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  expect(await spoken(page)).toEqual([]);
  await page.locator("#prompt").click();
  await expect.poll(() => spoken(page)).toEqual(["Pick an animal to look at!"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [360, 740], [568, 320], [740, 360], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} nothing to tap sits under the ◀ ▶ arrows or off screen, and targets are big enough`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await big(page);
    const problems = [];
    const views = [["picker", null], ...Object.keys(TARGETS).map((g) => [g, g]), ["quiz", null], ["solved", null]];
    for (const [name, g] of views) {
      await setDeck(page, [name === "quiz" || name === "solved" ? { quiz: "salamander" } : "meet"]);
      if (g) await page.evaluate((g) => { Object.assign(states[0], { group: g, at: 2, change: 3, solved: true }); renderQuestion(); }, g);
      if (name === "solved") await answer(page, "amphibian");
      problems.push(...(await page.evaluate((name) => {
        document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} }); // endless ones can't finish
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const top = document.querySelector("header").getBoundingClientRect().bottom;
        const ts = [...document.querySelectorAll(".target")].filter((t) => t.offsetParent).map((t) => t.getBoundingClientRect());
        const over = ts.length === 2 && hit(ts[0], ts[1]) ? [`${name}: targets overlap`] : [];
        return over.concat([...document.querySelectorAll("header, #progress, #scene, #card, .pick, .target, #choices button, .buttons .btn, #prompt, #msg")]
          .filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed")
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => r.width && (arrows.some((a) => hit(a, r)) || (e.tagName !== "HEADER" && r.top < top - 4) || (e.id === "msg" && [...document.querySelectorAll(".buttons .btn, #choices button")].some((x) => hit(r, x.getBoundingClientRect()))) || r.bottom > innerHeight || r.right > innerWidth || r.left < 0 ||
            (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44))))
          .map(([e, r]) => `${name}: ${e.id || e.className} ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.left)},${Math.round(r.top)}`));
      }, name)));
    }
    expect(problems).toEqual([]);
  });
}
