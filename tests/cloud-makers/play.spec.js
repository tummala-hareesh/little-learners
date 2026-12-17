// Browser play-through tests for Cloud Makers: Make it rain (the child does each step of the water cycle)
// and What's happening? (name the step the scene shows).
const { test, expect } = require("@playwright/test");
const { openApp, playedClips, clipExists, swipe } = require("../helpers");

/**
 * Replace the round with fixed items: "make" (one loop at the current level) or
 * { quiz: "<step>", choices?: [...], cold? }.
 */
async function setDeck(page, items) {
  await page.evaluate((items) => {
    stopAudio();
    deck = items.map((it) => it === "make" ? makeLoop()
      : { type: "quiz", step: it.quiz, cold: !!it.cold, choices: it.choices || quizChoices(it.quiz) });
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
const target = (page, t) => page.locator(`.target[data-target="${t}"]`);
/** Tap a scene target. The glowing one pulses forever, so it is never "stable" for a normal click. */
const tap = (page, t) => target(page, t).click({ force: true });
const choice = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
/** One tap answers (golden rule R1); wait out the one-tap window so the next tap counts. */
const answer = async (page, v) => { await choice(page, v).click({ force: true }); await page.waitForTimeout(TAP_GAP); };
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);
const scene = (page) => page.locator("#scene");
const LINES = {
  evap: "The sun warms the water. It floats up, so tiny you can't see it. That's called evaporation!",
  cond: "High up, the air is cold. Tiny drops huddle together and make a cloud. That's called condensation!",
  prec: "The cloud gets full and heavy. Down comes the rain! That's called precipitation!",
  coll: "The rain runs down the hill back to the sea. That's called collection!",
};

test.beforeEach(async ({ page }) => {
  await openApp(page, "cloud-makers", { seed: 3 });
});

test("starts with a Make it rain loop, then four quiz questions; the sun glows and the game says tap it", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(page.locator("#progress .dot.loop")).toHaveCount(1);
  await expect(page.locator("#prompt")).toHaveText("Tap the sun!");
  await expect(target(page, "sun")).toHaveClass(/glow/);
  await expect(page.locator(".target.glow")).toHaveCount(1);
  await expect(target(page, "cloud")).toBeHidden();
  await expect.poll(() => spoken(page)).toContain("Tap the sun!");
  await expect(page.locator("#back")).toBeDisabled();
});

test("Make it rain: a whole loop, each big word shown and said right after the child does it", async ({ page }) => {
  await setDeck(page, ["make", { quiz: "evap" }]);
  await tap(page, "sun");
  await expect(scene(page)).toHaveClass(/evap/);
  await expect(page.locator("#word")).toHaveText("Evaporation");
  await expect(page.locator("#msg")).toHaveText(LINES.evap);
  await expect(page.locator("#prompt")).toHaveText("Blow the cold wind!");
  await expect(target(page, "wind")).toHaveClass(/glow/);
  await expect.poll(() => spoken(page)).toEqual([LINES.evap, "Blow the cold wind!"]);

  await reset(page);
  await tap(page, "wind");
  await expect(scene(page)).toHaveClass(/cond/);
  await expect(scene(page)).not.toHaveClass(/evap/);
  await expect(page.locator("#word")).toHaveText("Condensation");
  await expect(target(page, "cloud")).toBeVisible();
  await expect(target(page, "cloud")).toHaveClass(/glow/);
  await expect.poll(() => spoken(page)).toEqual([LINES.cond, "Fill the cloud!"]);

  // The cloud fills up and goes grey over three taps, then it rains.
  await reset(page);
  await tap(page, "cloud");
  await expect(scene(page)).toHaveClass(/f1/);
  await tap(page, "cloud");
  await expect(scene(page)).toHaveClass(/f2/);
  await expect(page.locator("#word")).toHaveText("Condensation");
  await tap(page, "cloud");
  await expect(scene(page)).toHaveClass(/rain/);
  await expect(scene(page)).toHaveClass(/f3/);
  await expect(target(page, "cloud")).toBeHidden();
  await expect(page.locator("#word")).toHaveText("Precipitation");
  await expect(page.locator("#prompt")).toHaveText("Where does the water go? Tap the sea!");
  await expect.poll(() => spoken(page)).toEqual([LINES.prec, "Where does the water go? Tap the sea!"]);

  await reset(page);
  await tap(page, "sea");
  await expect(scene(page)).toHaveClass(/flow/);
  await expect(page.locator("#word")).toHaveText("Water cycle");
  await expect(page.locator("#prompt")).toHaveText("You made it rain! 🌧️");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#msg")).toHaveText("Round and round it goes. That's the water cycle!");
  await expect(page.locator(".target.glow")).toHaveCount(0);
  await expect.poll(() => spoken(page)).toEqual([LINES.coll, "Round and round it goes. That's the water cycle!"]);
});

test("the scene's targets are real buttons for assistive tech (not hidden inside the picture)", async ({ page }) => {
  await setDeck(page, ["make"]);
  await expect(page.getByRole("img", { name: /The sun, the sea, a hill and the sky/ })).toBeVisible();
  for (const name of ["Sun", "Cold wind", "Sea"]) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
});

test("Make it rain: tapping the wrong thing just repeats what to tap, never 'wrong'", async ({ page }) => {
  await setDeck(page, ["make"]);
  await tap(page, "sea");
  await expect(target(page, "sea")).toHaveClass(/wobble/);
  await expect(page.locator("#prompt")).toHaveText("Tap the sun!");
  await expect.poll(() => spoken(page)).toEqual(["Tap the sun!"]);
  expect(await page.evaluate(() => states[0].at)).toBe(0);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("Big explorer: pick cold air and it snows, then the snow melts back to the sea", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "level", "big").click();
  await chip(page, "mode", "make").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#progress .dot.loop")).toHaveCount(3);
  await setDeck(page, ["make"]);
  await tap(page, "sun");
  await tap(page, "wind");
  await expect(page.locator("#prompt")).toHaveText("Warm air or cold air?");
  await expect(page.locator("#choices .choice")).toHaveText(["☀️Warm", "❄️Cold"]);
  await expect(choice(page, "cold")).toHaveAttribute("aria-label", "Cold air");
  await expect(page.locator(".target.glow")).toHaveCount(0);
  await choice(page, "cold").click();
  await expect(scene(page)).toHaveClass(/cold/);
  await expect(page.locator("#choices .choice")).toHaveCount(0);
  await expect(page.locator("#prompt")).toHaveText("Fill the cloud!");
  for (let i = 0; i < 3; i++) await tap(page, "cloud");
  await expect(scene(page)).toHaveClass(/snow/);
  await expect(page.locator("#msg")).toHaveText("It's so cold, the drops freeze. Down comes the snow! That's precipitation too!");
  await expect(page.locator("#word")).toHaveText("Precipitation");
  await tap(page, "sea");
  await expect(page.locator("#prompt")).toHaveText("You made it snow! ❄️");
  await expect.poll(() => spoken(page)).toContain("The snow melts and runs down the hill back to the sea. That's called collection!");
});

test("Big explorer: warm air makes rain", async ({ page }) => {
  await page.evaluate(() => { level = "big"; });
  await setDeck(page, ["make"]);
  await tap(page, "sun");
  await tap(page, "wind");
  await choice(page, "warm").click();
  for (let i = 0; i < 3; i++) await tap(page, "cloud");
  await expect(scene(page)).toHaveClass(/rain/);
  await expect(scene(page)).not.toHaveClass(/snow/);
});

test("What's happening?: one tap answers; the right one gets praise and the line", async ({ page }) => {
  await setDeck(page, [{ quiz: "cond", choices: ["evap", "cond"] }]);
  await expect(page.locator("#prompt")).toHaveText("What's happening?");
  await expect(scene(page)).toHaveClass(/cond/);
  await expect(page.locator("#pic")).toHaveAttribute("aria-label", /tiny drops making a cloud/);
  await expect(page.locator("#choices .choice")).toHaveText(["☀️Evaporation", "☁️Condensation"]);
  await expect(page.locator(".target:not(:disabled)")).toHaveCount(0);
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["What's happening?"]);

  await reset(page);
  await choice(page, "cond").click();
  await expect(choice(page, "cond")).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Condensation!");
  await expect(page.locator("#word")).toHaveText("Condensation");
  await expect(page.locator("#msg")).toHaveText(new RegExp(`${LINES.cond.replace(/[.!?]/g, "\\$&")}$`));
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual([LINES.cond]);
});

test("What's happening?: a wrong pick says the word and Try again; a second miss locks and shows the answer", async ({ page }) => {
  await page.evaluate(() => { level = "big"; });
  await setDeck(page, [{ quiz: "prec", choices: ["evap", "coll", "prec"] }]);
  await expect(scene(page)).toHaveClass(/rain/);
  await answer(page, "evap");
  await expect(choice(page, "evap")).toHaveClass(/faded/);
  await expect(choice(page, "evap")).toHaveClass(/wobble/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(page.locator(".hint")).toHaveCount(0);
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["Evaporation", "Try again!", "What's happening?"]);
  await answer(page, "coll");
  await expect(choice(page, "prec")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText(/^Here it is!/);
  await answer(page, "prec"); // locked: changes nothing
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("What's happening? in cold air: snow falls, and the line says so", async ({ page }) => {
  await setDeck(page, [{ quiz: "prec", cold: true, choices: ["prec", "evap"] }]);
  await expect(scene(page)).toHaveClass(/snow/);
  await expect(page.locator("#pic")).toHaveAttribute("aria-label", /snow falling/);
  await choice(page, "prec").click();
  await choice(page, "prec").click();
  await expect(page.locator("#msg")).toContainText("Down comes the snow!");
});

test("Little explorer quiz has two words to pick from, Big explorer three", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "mode", "quiz").click();
  await expect(page.locator("#choices .choice")).toHaveCount(2);
  await chip(page, "level", "big").click();
  await expect(page.locator("#choices .choice")).toHaveCount(3);
});

test("a solved item shows the same result when you come back", async ({ page }) => {
  await setDeck(page, [{ quiz: "evap", choices: ["evap", "coll"] }, "make"]);
  await choice(page, "evap").click();
  await choice(page, "evap").click();
  await page.locator("#next").click();
  await tap(page, "sun");
  await page.locator("#back").click();
  await expect(choice(page, "evap")).toHaveClass(/done/);
  await expect(page.locator("#msg")).toHaveText(LINES.evap);
  await page.locator("#next").click();
  await expect(page.locator("#prompt")).toHaveText("Blow the cold wind!");
  await expect(page.locator("#word")).toHaveText("Evaporation");
});

test("keys: Up/Down reach the glowing target and Enter taps it; 1–3 tap the quiz words", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, ["make", { quiz: "coll", choices: ["coll", "cond"] }]);
  await page.keyboard.press("ArrowDown");
  await expect(target(page, "sun")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#word")).toHaveText("Evaporation");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("2");
  await expect(choice(page, "cond")).toHaveClass(/faded/);
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("1");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("Help me makes the right thing glow and repeats the prompt", async ({ page }) => {
  await setDeck(page, ["make", { quiz: "evap", choices: ["cond", "evap"] }]);
  await page.locator("#hintBtn").click();
  await expect(target(page, "sun")).toHaveClass(/hint/);
  await expect(page.locator("#msg")).toHaveText("Here's a clue! 💡");
  await expect.poll(() => spoken(page)).toEqual(["Tap the sun!"]);
  await page.locator("#next").click();
  await page.locator("#hintBtn").click();
  await expect(choice(page, "evap")).toHaveClass(/hint/);
  await expect(page.locator("#choices .hint")).toHaveCount(1);
});

test("a hint appears by itself after 10 seconds", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator(".hint")).toHaveCount(1);
});

test("finishing a full round shows the stars, points at the sky, and Play again restarts", async ({ page }) => {
  test.slow();
  const n = await page.evaluate(() => deck.length);
  for (let i = 0; i < n; i++) {
    const q = await page.evaluate(() => ({ type: deck[index].type, step: deck[index].step }));
    if (q.type === "make") {
      await tap(page, "sun");
      await tap(page, "wind");
      for (let j = 0; j < 3; j++) await tap(page, "cloud");
      await tap(page, "sea");
    } else {
      await answer(page, q.step);
    }
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 5 of 5! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish")).not.toContainText("🌈");
  await expect(page.locator("#finish")).toContainText("Can you spot a cloud?");
  await expect(page.locator("#scene")).toBeHidden();
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#sayBtn")).toBeDisabled();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  await page.locator("#next").click();
  expect(await page.evaluate(() => index)).toBe(0);
  await expect(page.locator("#finish")).toHaveCount(0);
  await expect(page.locator("#scene")).toBeVisible();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("skipping gets Let's practise and isn't logged; a miss gets Practise again for just that one", async ({ page }) => {
  await setDeck(page, [{ quiz: "evap" }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
  await page.evaluate(() => { level = "big"; });
  await setDeck(page, [{ quiz: "prec", choices: ["evap", "coll", "prec"] }, { quiz: "evap", choices: ["evap", "cond"] }]);
  await answer(page, "evap");
  await answer(page, "coll");
  await page.locator("#next").click();
  await answer(page, "evap");
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await answer(page, "prec");
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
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

test("settings: game, level and quiz size each start a new game; Esc closes", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "mode", "quiz").click();
  await expect(page.locator("#progress .dot")).toHaveCount(4);
  expect(await page.evaluate(() => deck.every((q) => q.type === "quiz"))).toBe(true);
  await chip(page, "round", 8).click();
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  await expect(chip(page, "round", 8)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "round", 4)).toHaveAttribute("aria-pressed", "false");
  await chip(page, "mode", "make").click();
  await expect(page.locator("#progress .dot.loop")).toHaveCount(2);
  await chip(page, "level", "big").click();
  await expect(page.locator("#progress .dot.loop")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

test("reduced motion: nothing animates, but each step's picture still shows and the game plays", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setDeck(page, ["make"]);
  await tap(page, "sun");
  const wisp = await page.evaluate(() => {
    const w = getComputedStyle(document.querySelector(".wisp"));
    return { anim: w.animationName, opacity: Number(w.opacity) };
  });
  expect(wisp.anim).toBe("none");
  expect(wisp.opacity).toBeGreaterThan(0.5);
  await tap(page, "wind");
  for (let j = 0; j < 3; j++) await tap(page, "cloud");
  const still = await page.evaluate(() => ({
    rain: Number(getComputedStyle(document.querySelector(".rain line")).opacity),
    cloud: Number(getComputedStyle(document.querySelector(".cloud")).opacity),
    anims: [...document.querySelectorAll("#scene *")].filter((e) => getComputedStyle(e).animationName !== "none").length,
  }));
  expect(still).toEqual({ rain: 0.9, cloud: 1, anims: 0 });
  await tap(page, "sea");
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".river")).strokeDashoffset)).toBe("0px");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await page.evaluate(() => { level = "big"; });
  await setDeck(page, ["make", { quiz: "coll", cold: true, choices: ["coll", "evap", "prec"] }]);
  await tap(page, "sun");
  await tap(page, "wind");
  await choice(page, "cold").click();
  for (let j = 0; j < 3; j++) await tap(page, "cloud");
  await tap(page, "sea");
  await page.locator("#settingsBtn").click();
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await choice(page, "evap").click();
  await choice(page, "evap").click();
  await choice(page, "coll").click();
  await choice(page, "coll").click({ force: true });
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
  await openApp(page, "cloud-makers", { seed: 3, failClips: true });
  await setDeck(page, ["make"]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["Tap the sun!"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} nothing to tap sits under the ◀ ▶ arrows or off screen, and targets are big enough`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => { level = "big"; });
    const problems = [];
    // a loop at the cloud step (all four targets showing), at the warm/cold pick, and a 3-word quiz
    const views = [
      () => { states[0].at = 3; renderQuestion(); },
      () => { states[0].at = 2; renderQuestion(); },
      null,
    ];
    for (let v = 0; v < views.length; v++) {
      await setDeck(page, [v < 2 ? "make" : { quiz: "prec", choices: ["evap", "cond", "prec"] }]);
      if (views[v]) await page.evaluate(views[v]);
      problems.push(...(await page.evaluate((v) => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return [...document.querySelectorAll("#scene, .target:not([hidden]):not(:disabled), #choices button, .buttons .btn, #prompt, #msg")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth ||
            (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)))
          .map(([e, r]) => `view ${v}: ${e.id || e.className} ${Math.round(r.width)}x${Math.round(r.height)} @${Math.round(r.left)},${Math.round(r.top)}`);
      }, v)));
    }
    expect(problems).toEqual([]);
  });
}
