// Browser play-through tests for Shape Friends' Meet (tap the parts, then change the shape) and Build a picture.
const { test, expect } = require("@playwright/test");
const { openApp, playedClips, clipExists } = require("../helpers");

/** Start the app in a mode and level, with the sound log cleared. */
async function start(page, mode, level = "little", at = 0) {
  await page.evaluate(([m, l, i]) => {
    mode = m; level = l; meetAt = 0;
    showOptions();
    newGame();
    if (i) { index = i; renderQuestion(); }
    stopAudio();
    window.__clips.length = 0;
  }, [mode, level, at]);
}
async function meet(page, shape) {
  await start(page, "meet", "big");
  await page.evaluate((s) => { deck = [{ type: "meet", shape: s }]; states = deck.map(freshState); index = 0; renderQuestion(); }, shape);
}
const clips = (page) => page.evaluate(() => window.__clips.map((p) => p.split("/").pop().replace(".wav", "")));
const spot = (page, i) => page.locator(`#board .target[data-part="${i}"]`);
/** Forget the double-tap guard, as if the child waited. */
const calm = (page) => page.evaluate(() => { quietUntil = 0; });
const tap = async (loc) => { await calm(loc.page()); await loc.click({ force: true }); }; // glowing things pulse, so they are never "stable"
const whole = (page) => page.locator("#board .target.whole");
const build = (page) => page.evaluate(() => ({ tray: trayOf(deck[index], states[index]), open: openParts(deck[index], states[index]).map((p) => ({ k: p.k, shape: p.shape })), solved: states[index].solved, index }));
/** Screen point in the middle of a part's place, on the part itself. */
const spotOn = (page, k) => page.evaluate((k) => {
  const p = sceneOf(deck[index].scene).parts.find((x) => x.k === k), b = bbox(partPts(p)), r = document.getElementById("board").getBoundingClientRect();
  return { x: r.left + (b.x + b.w / 2) / 200 * r.width, y: r.top + (b.y + b.h / 2) / 200 * r.height };
}, k);
async function drag(page, shape, to, kind = "mouse") {
  const b = await page.locator(`.piece[data-shape="${shape}"]`).first().boundingBox();
  const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await openApp(page, "shape-friends", { seed: 3 }); });

/* ---------- Meet ---------- */
test("a new player starts with Meet, at the Little level", async ({ page }) => {
  expect(await page.evaluate(() => [mode, level, deck.map((q) => q.type)])).toEqual(["meet", "little", Array(5).fill("meet")]);
  await expect(page.locator("#prompt")).toHaveText("This is a circle!");
});

test("Meet: each tap is counted aloud, then the line, then the change earns a star", async ({ page }) => {
  await meet(page, "triangle");
  await tap(spot(page, 2));
  await expect(spot(page, 2)).toHaveAttribute("data-n", "1");
  await tap(spot(page, 2)); // counted already: says it again, doesn't count twice
  await tap(spot(page, 0));
  await expect(whole(page)).toHaveCount(0);
  await tap(spot(page, 1));
  await expect.poll(() => clips(page)).toEqual(["n-1", "n-1", "n-2", "n-3", "line-triangle", "tap-shape"]);
  await expect(page.locator("#msg")).toHaveText("A triangle has three straight sides and three corners.");
  await expect(page.locator("#stars")).toHaveText("⭐ 0");
  await tap(whole(page));
  await expect(page.locator("#stars")).toHaveText("⭐ 1");
  await expect.poll(() => clips(page)).toContain("still-triangle");
  await expect(page.locator("#board .frame")).toHaveCount(3); // reduced motion: before and after, side by side
});

test("Meet: every shape can be finished, in any order of taps", async ({ page }) => {
  for (const s of await page.evaluate(() => SHAPES_2D)) {
    await meet(page, s);
    const n = await page.locator("#board .target").count();
    for (let i = n - 1; i >= 0; i--) await tap(spot(page, i));
    await tap(whole(page));
    await expect(page.locator("#msg"), s).toContainText("Is it still");
    expect(await page.evaluate(() => states[0].solved), s).toBe(true);
  }
});

test("Meet: 🔊 on a finished card counts, says the line and changes it again", async ({ page }) => {
  await meet(page, "semicircle");
  await tap(spot(page, 0)); await tap(spot(page, 1)); await tap(whole(page));
  await page.evaluate(() => { stopAudio(); window.__clips.length = 0; });
  await page.locator("#sayBtn").click();
  await expect.poll(() => clips(page)).toEqual(["this-is-a", "shape-semicircle", "straight", "curved", "line-semicircle", "still-semicircle"]);
});

test("Meet: with motion, the shape really changes and ends in its last pose", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await meet(page, "square");
  for (let i = 0; i < 4; i++) await tap(spot(page, i));
  const before = await page.locator("#board .body").getAttribute("points");
  await tap(whole(page));
  const end = await page.evaluate(() => ptsAttr(pose("square", { rot: 45 })));
  expect(end).not.toBe(before);
  await expect.poll(() => page.locator("#board .body").getAttribute("points"), { timeout: 8000 }).toBe(end);
});

test("Meet: playing again meets the next shapes", async ({ page }) => {
  const first = await page.evaluate(() => deck.map((q) => q.shape));
  await page.evaluate(() => newGame());
  const second = await page.evaluate(() => deck.map((q) => q.shape));
  expect(new Set([...first, ...second]).size).toBe(7);
});

test("leaving a card while it is talking doesn't draw on the next one", async ({ page }) => {
  await start(page, "meet");
  await page.evaluate(() => { deck = [{ type: "meet", shape: "square" }, { type: "find", target: "square", obj: OBJECTS.find((o) => o.k === "waffle"), choices: [] }]; states = deck.map(freshState); states[0] = { ...freshState(), phase: 1, solved: true }; renderQuestion(); });
  await page.locator("#sayBtn").click();
  await page.locator("#next").click();
  await page.waitForTimeout(150);
  await expect(page.locator("#board svg")).toHaveCount(0);
  await expect(page.locator("#prompt")).toHaveText("Find the square");
});

test("Meet: a double-tap on the last part doesn't skip the line", async ({ page }) => {
  await meet(page, "circle");
  const b = await spot(page, 0).boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height - 4);
  expect(await page.evaluate(() => [states[0].phase, states[0].solved])).toEqual([1, false]);
  await expect.poll(() => clips(page)).toContain("line-circle");
});

/* ---------- Build ---------- */
test("Build: a double-tap on a place isn't a miss, and dropping a wrong shape only says Try again", async ({ page }) => {
  await start(page, "build");
  const { x, y } = await spotOn(page, "wall");
  await page.mouse.dblclick(x, y - 8);
  expect(await page.evaluate(() => [states[0].placed, states[0].misses])).toEqual([["wall"], 0]);
  await start(page, "build", "big");
  await drag(page, "triangle", await spotOn(page, "sun"));
  await page.waitForTimeout(100);
  expect(await clips(page)).toEqual(["shape-triangle", "try-again"]);
});

for (const how of ["drag", "tap", "keyboard"]) {
  for (const level of ["little", "big"]) {
    test(`Build: every ${level} scene finishes by ${how}`, async ({ page, isMobile }) => {
      test.skip(isMobile && how === "keyboard", "keyboard is a desktop feature");
      test.slow();
      await start(page, "build", level);
      const n = await page.evaluate(() => deck.length);
      expect(n).toBe(level === "little" ? 2 : 5);
      for (let i = 0; i < n; i++) {
        const total = (await build(page)).open.length;
        for (let j = 0; j < total; j++) {
          const { tray, open } = await build(page);
          const part = open.find((p) => p.shape === tray[0]);
          const piece = page.locator(`.piece[data-shape="${tray[0]}"]`).first();
          if (how === "drag") await drag(page, tray[0], await spotOn(page, part.k));
          else if (how === "tap") { const at = await spotOn(page, part.k); await tap(piece); await page.mouse.click(at.x, at.y); }
          else { await piece.focus(); await page.keyboard.press("Enter"); await page.locator(`.place[data-part="${part.k}"]`).focus(); await page.keyboard.press("Enter"); }
          const now = await build(page);
          expect(now.index).toBe(i); // a drag never changes the page
          expect(now.open.length, `${i}: ${part.k}`).toBe(open.length - 1);
        }
        await expect(page.locator("#stars")).toHaveText(`⭐ ${i + 1}`);
        await expect(page.locator("#board .slot")).toHaveCount(0);
        await page.locator("#next").click();
      }
      await expect(page.locator("#msg")).toContainText(`You got ${n} of ${n}!`);
    });
  }
}

test("Build: a piece says its role as it lands, and the last one finishes the picture", async ({ page }) => {
  await start(page, "build");
  const { x, y } = await spotOn(page, "wall");
  await page.mouse.click(x, y + 1);
  await expect(page.locator("#msg")).toHaveText("A rectangle makes the wall!");
  expect(await clips(page)).toContain("part-house-wall");
});

test("Build: a wrong shape goes back with Try again, and two misses show where it fits", async ({ page }) => {
  await start(page, "build", "big");
  const sun = await spotOn(page, "sun");
  for (let i = 0; i < 2; i++) {
    await drag(page, "triangle", sun);
    await expect(page.locator("#msg")).toHaveText("Try again!");
  }
  expect((await build(page)).open.length).toBe(6);
  await expect(page.locator(".place.hint")).toHaveAttribute("data-part", "roof");
  await expect(page.locator('.piece[data-shape="triangle"]')).not.toHaveClass(/drag/);
});

test("Build: dropping a piece on nothing just puts it back", async ({ page }) => {
  await start(page, "build", "big");
  const h = await page.locator("#prompt").boundingBox();
  await drag(page, "circle", { x: h.x + 10, y: h.y + 10 });
  await expect(page.locator("#msg")).not.toHaveText("Try again!");
  expect((await build(page)).open.length).toBe(6);
});

test("Build: at Big the wall and roof share one outline; either part of it takes either shape", async ({ page }) => {
  await start(page, "build", "little");
  await expect(page.locator(".slot.over")).toHaveCount(0);
  await start(page, "build", "big");
  await expect(page.locator(".slot.over")).toHaveCount(2);
  await drag(page, "triangle", await page.evaluate(() => { const r = document.getElementById("board").getBoundingClientRect(); return { x: r.left + r.width * 0.28, y: r.top + r.height * 0.82 }; })); // on the wall
  expect((await build(page)).open.map((p) => p.k)).not.toContain("roof");
  await expect(page.locator(".slot.over")).toHaveCount(0);
});

test("Build: tapping a place with nothing picked asks for a shape first", async ({ page }) => {
  await start(page, "build", "big");
  const sun = await spotOn(page, "sun");
  await page.mouse.click(sun.x, sun.y);
  await expect(page.locator("#msg")).toHaveText("Pick a shape first!");
});

test("Build: a touch that starts on a piece or the picture never turns the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await start(page, "build", "big");
  for (const sel of [".piece", "#board svg"]) {
    await page.locator(sel).first().evaluate((el) => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const fire = (type, dx) => { const t = new Touch({ identifier: 1, target: el, clientX: x + dx, clientY: y }); el.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: type === "touchend" ? [] : [t], bubbles: true })); };
      fire("touchstart", 0); fire("touchend", -200);
    });
    expect((await build(page)).index).toBe(0);
  }
});

test("a held Enter taps once", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard is a desktop feature");
  await start(page, "build");
  await page.locator('.place[data-part="wall"]').focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  expect((await build(page)).open.length).toBe(5); // the house has 6
});

test("settings only show what the chosen game uses", async ({ page }) => {
  await page.locator("#settingsBtn").click();
  await expect(page.locator('.chip[data-group="kind"]').first()).toBeHidden();
  await page.locator('.chip[data-group="mode"][data-val="find"]').click();
  await expect(page.locator('.chip[data-group="kind"]').first()).toBeVisible();
  await page.locator('.chip[data-group="mode"][data-val="build"]').click();
  await expect(page.locator('.chip[data-group="round"]').first()).toBeHidden();
  await page.locator('.chip[data-group="level"][data-val="big"]').click();
  await expect(page.locator("#progress .dot")).toHaveCount(5);
});

test("a clip that fails falls back to the device voice; no clip is missing on disk", async ({ page }) => {
  await meet(page, "heart");
  for (let i = 0; i < 3; i++) await tap(spot(page, i));
  await tap(whole(page));
  await page.waitForTimeout(200);
  expect((await playedClips(page)).filter((c) => !clipExists(c))).toEqual([]);
  await openApp(page, "shape-friends", { seed: 3, failClips: true });
  await meet(page, "heart");
  await page.locator("#sayBtn").click();
  await expect.poll(() => page.evaluate(() => window.__spoken)).toContain("Tap the two round tops and the point!");
});

/* ---------- layout ---------- */
for (const [w, h] of [[320, 568], [360, 640], [360, 740], [412, 915], [568, 320], [740, 360], [768, 1024], [1280, 720]]) {
  test(`at ${w}×${h} everything fits, nothing sits under the arrows, and buttons are at least 44px`, async ({ page, isMobile }) => {
    test.skip(isMobile, "viewport set explicitly; run once");
    await page.setViewportSize({ width: w, height: h });
    const out = await page.evaluate(() => {
      const out = [];
      const look = (tag) => {
        document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} });
        const arrows = ["back", "next"].map((i) => document.getElementById(i).getBoundingClientRect());
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const top = document.querySelector("header").getBoundingClientRect().bottom;
        const vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().width > 0);
        const bar = vis(".buttons .btn").map((e) => e.getBoundingClientRect());
        vis("#progress, #prompt, #board, #stage, #msg, .piece, .choice, .target, .buttons .btn").forEach((e) => {
          const r = e.getBoundingClientRect(), n = `${tag}: ${e.id || e.className} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
          if (arrows.some((a) => hit(a, r))) out.push(`${n} under an arrow`);
          if (r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.top < top - 10) out.push(`${n} off screen`);
          if (!e.closest(".buttons") && bar.some((b) => hit(b, r))) out.push(`${n} under the buttons`);
          if (e.tagName === "BUTTON" && (r.width < 44 || r.height < 44)) out.push(`${n} too small`);
        });
        vis(".place").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width < 43.9 || r.height < 43.9) out.push(`${tag} place too small`); });
        const t = vis(".target").map((e) => e.getBoundingClientRect());
        t.forEach((a, i) => t.slice(i + 1).forEach((b) => { if (Math.hypot(a.left - b.left, a.top - b.top) < 38) out.push(`${tag}: spots too close`); }));
      };
      for (const lv of ["little", "big"]) {
        level = lv;
        mode = "build"; newGame();
        deck.forEach((q, i) => {
          index = i; renderQuestion(); look(`${lv} ${q.scene}`);
          states[i].solved = true; states[i].placed = sceneOf(q.scene).parts.map((p) => p.k); renderQuestion(); look(`${lv} ${q.scene} done`);
        });
        mode = "meet"; roundSize = 10; newGame();
        deck = flatShapes().map((shape) => ({ type: "meet", shape })); states = deck.map(freshState);
        deck.forEach((q, i) => { index = i; renderQuestion(); look(`${lv} ${q.shape}`); states[i].phase = 1; renderQuestion(); look(`${lv} ${q.shape} line`); states[i].solved = true; renderQuestion(); document.getElementById("msg").textContent = SHAPE_INFO[q.shape].still; look(`${lv} ${q.shape} done`); });
        mode = "find"; roundSize = 5;
        for (const n of [2, 3, 4]) { choiceCount = n; newGame(); deck.forEach((q, i) => { index = i; renderQuestion(); look(`${lv} ${q.type} ${n}`); }); }
      }
      return [...new Set(out)].slice(0, 25);
    });
    expect(out).toEqual([]);
  });
}

test("a real finger drags a piece into place without turning the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch only");
  await start(page, "build", "big");
  const b = await page.locator('.piece[data-shape="circle"]').boundingBox();
  const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 }, to = await spotOn(page, "sun");
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
  await send("touchStart", from);
  for (let f = 0.2; f <= 1.01; f += 0.2) await send("touchMove", { x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f });
  await send("touchEnd");
  const now = await build(page);
  expect(now.index).toBe(0);
  expect(now.open.map((p) => p.k)).not.toContain("sun");
});
