// Browser play-through tests for Animal Explorers.
const { test, expect } = require("@playwright/test");
const TAP_GAP = 400; // ms, longer than the game's one-tap window (golden rule R1)
const { openApp, playedClips, clipExists, swipe } = require("../helpers");

const current = (page) =>
  page.evaluate(() => {
    if (index >= deck.length) return null;
    const q = deck[index];
    return { index, type: q.type, answer: answerOf(q), animal: q.animal.k };
  });

/** Replace the round with fixed questions: { winter: "<animal>" } or { groups: "<animal>" }. */
async function setDeck(page, qs) {
  await page.evaluate((qs) => {
    stopAudio();
    deck = qs.map((q) => {
      const type = q.winter ? "winter" : "groups";
      return { type, animal: ANIMALS.find((a) => a.k === (q.winter || q.groups)) };
    });
    states = deck.map(freshState);
    index = 0;
    renderQuestion();
    window.__spoken.length = 0;
    window.__clips.length = 0;
  }, qs);
}

/** What the game said: clip texts (in order), then device-voice speech (in order). */
const spoken = (page) =>
  page.evaluate(() => [
    ...window.__clips.map((p) => clipText(decodeURIComponent(p).split("/").pop().replace(/\.wav$/, ""))),
    ...window.__spoken,
  ]);
const choice = (page, v) => page.locator(`#choices .choice[data-value="${v}"]`);
const chip = (page, g, v) => page.locator(`.chip[data-group="${g}"][data-val="${v}"]`);

test.beforeEach(async ({ page }) => {
  await openApp(page, "animal-explorers", { seed: 5 });
});

test("starts an 8-question round with a spoken prompt", async ({ page }) => {
  await expect(page.locator("#progress .dot")).toHaveCount(8);
  const q = await current(page);
  await expect(page.locator("#choices .choice")).toHaveCount(3);
  await expect(page.locator("#card")).toBeVisible();
  if (q.type === "winter") {
    await expect(page.locator("#prompt")).toHaveText(/! What does it do in winter\?$/);
    await expect.poll(() => spoken(page)).toContain("What does it do in winter?");
  } else {
    await expect(page.locator("#prompt")).toHaveText(/! Which group is it in\?$/);
    await expect.poll(() => spoken(page)).toContain("Which group is it in?");
  }
  await expect(page.locator("#back")).toBeDisabled();
});

test("Winter ways: three labelled buttons; the bear sleeps, with the real word and a fact", async ({ page }) => {
  await setDeck(page, [{ winter: "bear" }, { winter: "duck" }]);
  await expect(page.locator("#prompt")).toHaveText("Bear! What does it do in winter?");
  await expect(page.locator("#card")).toHaveClass(/winter/);
  await expect(page.locator("#card")).toHaveAttribute("aria-label", "A bear");
  await expect(page.locator("#choices .choice")).toHaveText(["😴Sleep", "🧳Trip", "🧣Stay"]);
  await expect(choice(page, "trip")).toHaveAttribute("aria-label", "Go on a long trip");
  await page.locator("#sayBtn").click();
  await expect.poll(() => spoken(page)).toEqual(["bear", "What does it do in winter?"]);
  await page.evaluate(() => { window.__spoken.length = 0; window.__clips.length = 0; });
  await choice(page, "sleep").click();
  await expect(choice(page, "sleep")).toHaveClass(/done/);
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect(page.locator("#prompt")).toHaveText("Bear: Sleep all winter!");
  await expect(page.locator("#fx")).toHaveText("💤");
  await expect(page.locator("#msg")).toHaveText(/Sleep! That's called hibernating\. Bears sleep all winter in a cozy den\.$/);
  await expect.poll(async () => (await spoken(page)).slice(1)).toEqual([
    "Sleep! That's called hibernating.", "Bears sleep all winter in a cozy den.",
  ]);
});

test("Winter ways: the monarch butterfly goes on a trip and flies off the card", async ({ page }) => {
  await setDeck(page, [{ winter: "butterfly" }]);
  await expect(page.locator("#prompt")).toHaveText("Monarch butterfly! What does it do in winter?");
  await choice(page, "trip").click();
  await expect(page.locator("#animal")).toHaveClass("away");
  await expect(page.locator("#msg")).toContainText("That's called migrating.");
  await expect(page.locator("#card")).toHaveAttribute("aria-label", "A monarch butterfly");
});

test("a wrong answer wobbles, fades and says Try again; the second miss locks and shows the answer", async ({ page }) => {
  await setDeck(page, [{ winter: "owl" }]);
  await choice(page, "sleep").click();
  await expect(choice(page, "sleep")).toHaveClass(/wobble/);
  await expect(choice(page, "sleep")).toHaveClass(/faded/);
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator(".hint")).toHaveCount(0);
  await expect.poll(() => spoken(page)).toEqual(["Try again!", "owl", "What does it do in winter?"]);
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "trip").click();
  await expect(choice(page, "stay")).toHaveClass(/answer/);
  await expect(page.locator("#msg")).toHaveText(/^Here it is! It stays and keeps warm!/);
  await expect.poll(async () => (await spoken(page)).includes("Here it is!")).toBe(true);
  // locked: the right answer now changes nothing
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "stay").click();
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await expect(page.locator("#progress .dot.lost")).toHaveCount(1);
  await expect(page.locator("body")).not.toContainText(/wrong/i);
});

test("Animal groups: fur, feathers, fins; a whale is a mammal", async ({ page }) => {
  await setDeck(page, [{ groups: "whale" }]);
  await expect(page.locator("#prompt")).toHaveText("Whale! Which group is it in?");
  await expect(page.locator("#card")).not.toHaveClass(/winter/);
  await expect(page.locator("#choices .choice")).toHaveText(["🐶MammalFur", "🐦BirdFeathers", "🐠FishFins"]);
  await expect(choice(page, "mammal")).toHaveAttribute("aria-label", "Mammal: fur");
  await choice(page, "fish").click();
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "mammal").click();
  await expect(page.locator("#prompt")).toHaveText("A whale is a mammal!");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["whale", "is a", "mammal"]);
});

test("Animal groups: articles are right (An owl is a bird)", async ({ page }) => {
  await setDeck(page, [{ groups: "owl" }]);
  await choice(page, "bird").click();
  await expect(page.locator("#prompt")).toHaveText("An owl is a bird!");
  await expect(page.locator("#card")).toHaveAttribute("aria-label", "An owl");
});

test("Big explorer adds scales and six legs; An ant is an insect", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "level", "big").click();
  await chip(page, "mode", "groups").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#choices .choice")).toHaveCount(5);
  await setDeck(page, [{ groups: "ant" }, { groups: "snake" }]);
  await expect(choice(page, "insect")).toHaveAttribute("aria-label", "Insect: six legs");
  await choice(page, "insect").click();
  await expect(page.locator("#prompt")).toHaveText("An ant is an insect!");
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual(["ant", "is an", "insect"]);
  await page.locator("#next").click();
  await choice(page, "reptile").click();
  await expect(page.locator("#prompt")).toHaveText("A snake is a reptile!");
});

test("Little explorer never asks about reptiles or insects", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "mode", "groups").click();
  await chip(page, "round", 10).click();
  expect(await page.evaluate(() => deck.every((q) => ["mammal", "bird", "fish"].includes(q.animal.group)))).toBe(true);
});

test("a solved question shows the same result when you come back", async ({ page }) => {
  await setDeck(page, [{ winter: "whale" }, { groups: "shark" }]);
  await choice(page, "trip").click();
  await page.locator("#next").click();
  await page.locator("#back").click();
  await expect(choice(page, "trip")).toHaveClass(/done/);
  await expect(page.locator("#animal")).toHaveClass("away");
  await expect(page.locator("#msg")).toHaveText(/^A long trip! That's called migrating\. Many whales swim far away to warm seas\.$/);
});

test("keys: 1–3 pick an answer; Up/Down move focus and Enter taps", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await setDeck(page, [{ winter: "fox" }, { groups: "penguin" }]);
  await page.keyboard.press("1");
  await expect(page.locator("#msg")).toHaveText("Try again!");
  await page.waitForTimeout(TAP_GAP);
  await page.keyboard.press("3");
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, "mammal")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(choice(page, "bird")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#stars")).toHaveText("⭐ 2");
});

test("Help me highlights the right answer and repeats the question", async ({ page }) => {
  await setDeck(page, [{ winter: "hedgehog" }]);
  await page.locator("#hintBtn").click();
  await expect(choice(page, "sleep")).toHaveClass(/hint/);
  await expect(page.locator("#choices .hint")).toHaveCount(1);
  await expect(page.locator("#msg")).toHaveText("Here's a clue! 💡");
  await expect.poll(() => spoken(page)).toEqual(["hedgehog", "What does it do in winter?"]);
});

test("a hint appears by itself after 10 seconds", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await page.waitForFunction(() => typeof deck !== "undefined" && deck.length > 0);
  await expect(page.locator(".hint")).toHaveCount(0);
  await page.clock.fastForward(10_500);
  await expect(page.locator(".hint")).toHaveCount(1);
});

test("finishing a full round shows the score, points outside, and Play again restarts", async ({ page }) => {
  test.slow();
  for (let i = 0; i < 8; i++) {
    const q = await current(page);
    await choice(page, q.answer).click();
    await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
    await page.locator("#next").click();
  }
  await expect(page.locator("#msg")).toHaveText(/^You got 8 of 8! Here is your shield!/);
  await expect(page.locator("#finish .win .shield")).toBeVisible();
  await expect(page.locator("#finish")).not.toContainText("🏆");
  await expect(page.locator("#finish")).toContainText("Can you spot a bird outside, with a grown-up?");
  await expect(page.locator("#next")).toHaveAttribute("aria-label", "Play again");
  await expect(page.locator("#sayBtn")).toBeDisabled();
  await expect.poll(() => spoken(page)).toContain("You got them all! Here is your shield!");
  await page.locator("#next").click();
  expect((await current(page)).index).toBe(0);
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
});

test("skipping everything gets Let's practise, no shield and no round logged", async ({ page }) => {
  await setDeck(page, [{ winter: "frog" }]);
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText("Let's practise!");
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ll.plays"))).toBeNull();
});

test("a missed question: Good job, no shield, and Practise again replays just that one", async ({ page }) => {
  await setDeck(page, [{ winter: "owl" }, { groups: "whale" }]);
  await choice(page, "sleep").click();
  await page.waitForTimeout(TAP_GAP);
  await choice(page, "trip").click();
  await page.locator("#next").click();
  await choice(page, "mammal").click();
  await page.locator("#next").click();
  await expect(page.locator("#msg")).toHaveText(/^Good job! You got 1 of 2\. Let's practise again!/);
  await expect(page.locator("#finish .shield")).toHaveCount(0);
  await page.locator("#practise").click();
  await expect(page.locator("#progress .dot")).toHaveCount(1);
  await expect(page.locator("#prompt")).toContainText("Owl");
  await choice(page, "stay").click();
  await page.locator("#next").click();
  await expect(page.locator("#finish .win .shield")).toBeVisible();
});

test("arrow keys move between questions; browser shortcuts don't", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await page.keyboard.press("ArrowRight");
  expect((await current(page)).index).toBe(1);
  await page.keyboard.press("ArrowLeft");
  expect((await current(page)).index).toBe(0);
  await page.keyboard.press("Alt+ArrowRight");
  expect((await current(page)).index).toBe(0);
});

test("swipe left goes to the next question, swipe right goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await swipe(page, -150);
  expect((await current(page)).index).toBe(1);
  await swipe(page, 150);
  expect((await current(page)).index).toBe(0);
});

test("settings: game type, level and round size each start a new game; Esc closes", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await chip(page, "round", 5).click();
  await expect(page.locator("#progress .dot")).toHaveCount(5);
  await expect(chip(page, "round", 5)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "round", 8)).toHaveAttribute("aria-pressed", "false");

  await chip(page, "mode", "winter").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "winter"))).toBe(true);
  await chip(page, "mode", "groups").click();
  expect(await page.evaluate(() => deck.every((q) => q.type === "groups"))).toBe(true);
  await chip(page, "level", "big").click();
  await expect(page.locator("#choices .choice")).toHaveCount(5);
  await expect(chip(page, "level", "big")).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Escape");
  await expect(page.locator("#setup")).not.toHaveClass(/open/);
  await expect(page.locator("#settingsBtn")).toHaveAttribute("aria-expanded", "false");
});

test("no missing audio (404) during play in either voice", async ({ page }) => {
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await setDeck(page, [{ winter: "reindeer" }, { groups: "puffer" }]);
  await choice(page, "stay").click();
  await choice(page, "trip").click();
  await page.locator("#settingsBtn").click();
  await page.locator("#voice").selectOption("boy");
  await page.keyboard.press("Escape");
  await page.locator("#next").click();
  await choice(page, "fish").click();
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
  await openApp(page, "animal-explorers", { seed: 5, failClips: true });
  await setDeck(page, [{ groups: "bee" }]);
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken.slice())).toEqual(["bee", "Which group is it in?"]);
});

// The ◀ ▶ arrows are fixed on screen; nothing a child taps may sit under them, even on small phones.
for (const [w, h] of [[320, 568], [360, 740], [412, 915], [1280, 720]]) {
  test(`at ${w}×${h} no card, answer or button sits under the ◀ ▶ arrows`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => { level = "big"; });
    const problems = [];
    for (const q of [{ winter: "butterfly" }, { groups: "crocodile" }]) {
      await setDeck(page, [q]);
      problems.push(...(await page.evaluate(() => {
        const arrows = ["back", "next"].map((id) => document.getElementById(id).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return [...document.querySelectorAll("#card, #choices button, .buttons .btn, #prompt")]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => arrows.some((a) => hit(a, r)) || r.bottom > innerHeight || r.right > innerWidth ||
            (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)))
          .map(([e]) => `${deck[0].type}: ${e.id || e.className} ${e.getAttribute("aria-label")}`);
      })));
    }
    expect(problems).toEqual([]);
  });
}
