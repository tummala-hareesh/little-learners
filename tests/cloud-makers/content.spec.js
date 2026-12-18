// Content-table integrity, the science wording and round generation for Cloud Makers.
const { test, expect } = require("@playwright/test");
const { openApp, missingClips } = require("../helpers");
const { allClips: sharedAllClips } = require("./clips");

let C;

test.beforeEach(async ({ page }) => {
  await openApp(page, "cloud-makers");
  C = await page.evaluate(() => ({ STEPS, AIRS, PRAISE, PHRASES, DEVICE_PHRASES, CLIPS_RECORDED }));
});

/** Every clip name the game can play, derived from the content tables (shared with tools/voices). */
const allClips = () => sharedAllClips(C);

test("the water cycle has four steps in order, each with its real word spelled right", () => {
  expect(C.STEPS.map((s) => s.k)).toEqual(["evap", "cond", "prec", "coll"]);
  expect(C.STEPS.map((s) => s.word)).toEqual(["Evaporation", "Condensation", "Precipitation", "Collection"]);
  expect(C.STEPS.map((s) => s.target)).toEqual(["sun", "wind", "cloud", "sea"]);
  for (const s of C.STEPS) {
    expect(s.e, s.k).toBeTruthy();
    expect(s.e, s.k).not.toMatch(/[A-Za-z0-9]/);
  }
});

// The big word comes last, after the plain sentence: "… That's called evaporation!"
test("every line says what happened first and ends with its big word", () => {
  for (const s of C.STEPS) {
    for (const line of [s.line, s.snow].filter(Boolean)) {
      expect(line, s.k).toMatch(/^[A-Z].*!$/);
      const at = line.toLowerCase().indexOf(s.word.toLowerCase());
      expect(at, `${s.k}: ${line}`).toBeGreaterThan(20);
      expect(line.toLowerCase().endsWith(`${s.word.toLowerCase()}!`) || line.toLowerCase().endsWith(`${s.word.toLowerCase()} too!`), line).toBe(true);
      expect(line.split(" ").length, s.k).toBeLessThanOrEqual(18);
    }
  }
});

// The most common water-cycle mix-up: clouds are made of vapor. They are tiny drops; vapor is invisible.
test("the science is right: vapor is invisible, clouds are tiny drops, snow only when it's cold", () => {
  const line = (k) => C.STEPS.find((s) => s.k === k);
  expect(line("evap").line).toMatch(/can't see it/);
  expect(line("cond").line).toMatch(/drops/);
  expect(line("cond").line).toMatch(/cold/);
  const all = C.STEPS.flatMap((s) => [s.line, s.snow || ""]).join(" ");
  expect(all).not.toMatch(/cloud.{0,20}vapou?r|vapou?r.{0,20}cloud|steam/i);
  expect(line("prec").snow).toMatch(/cold/);
  expect(line("prec").snow).toMatch(/snow/);
  expect(line("coll").snow).toMatch(/melts/);
  expect(line("evap").snow).toBeUndefined();
  expect(line("cond").snow).toBeUndefined();
  expect(C.AIRS.map((a) => a.k)).toEqual(["warm", "cold"]);
});

test("US spelling, like the other apps (vapor, color)", () => {
  const text = JSON.stringify([C.STEPS, C.PHRASES, C.PRAISE]);
  expect(text).not.toMatch(/vapour|colour/i);
});

test("five praise lines, one per p-<i> clip; copy is never punitive", async ({ page }) => {
  expect(C.PRAISE.length).toBe(5);
  const lines = await page.evaluate((names) => names.map((n) => clipText(n)), allClips());
  for (const t of lines) expect(t).not.toMatch(/\bwrong\b|\bno\b|\bbad\b/i);
});

test("every clip has text for the device voices", async ({ page }) => {
  const empty = await page.evaluate((names) => names.filter((n) => !clipText(n)), allClips());
  expect(empty).toEqual([]);
  const texts = await page.evaluate(() => [clipText("word-prec"), clipText("tap-sun"), clipText("snow-prec"), clipText("p-1")]);
  expect(texts).toEqual(["Precipitation", "Tap the sun!",
    "It's so cold, the drops freeze. Down comes the snow! That's precipitation too!", "You made a cloud!"]);
});

// Recorded clips are the product; until both voices are recorded the built-in voices use the device
// voice. CLIPS_RECORDED must say which: true needs every clip, and a full set means flip it to true.
test("clips exist in both voices, or CLIPS_RECORDED says they aren't recorded yet", () => {
  const missing = missingClips("cloud-makers", allClips());
  if (C.CLIPS_RECORDED) expect(missing).toEqual([]);
  else expect(missing.length, "every clip exists: set CLIPS_RECORDED = true").toBeGreaterThan(0);
});

test("every clip the game can ask for is in the content tables", async ({ page }) => {
  const asked = await page.evaluate(() => {
    const out = new Set(["great", "try-again", "cycle", "whats-happening", "here-it-is", "all-right", "practise-again", "lets-practise"]);
    for (const lv of ["little", "big"]) {
      level = lv;
      const loop = makeLoop();
      for (const s of loop.steps) out.add(promptClip(s));
      for (const s of STEPS) { out.add(lineClip(s.k, false)); out.add(lineClip(s.k, true)); out.add(`word-${s.k}`); }
    }
    level = "little";
    PRAISE.forEach((_, i) => out.add(`p-${i}`));
    return [...out];
  });
  const known = new Set(allClips());
  expect(asked.filter((c) => !known.has(c))).toEqual([]);
});

test("generated rounds fit the mode and level, and the quiz covers every word", async ({ page }) => {
  const problems = await page.evaluate(() => {
    const out = [];
    for (const lv of ["little", "big"]) {
      for (const m of ["make", "quiz", "both"]) {
        for (const size of [4, 6, 8]) {
          for (let r = 0; r < 40; r++) {
            mode = m; level = lv; roundSize = size;
            const d = makeDeck();
            const loops = d.filter((q) => q.type === "make"), quiz = d.filter((q) => q.type === "quiz");
            const wantLoops = m === "make" ? (lv === "big" ? 3 : 2) : m === "both" ? 1 : 0;
            if (loops.length !== wantLoops) out.push(`${lv}/${m}: ${loops.length} loops`);
            if (quiz.length !== (m === "make" ? 0 : size)) out.push(`${lv}/${m}/${size}: ${quiz.length} questions`);
            if (m === "both" && d[0].type !== "make") out.push("both: the loop comes first");
            for (const q of loops) {
              const want = lv === "big" ? ["evap", "cond", "air", "prec", "coll"] : ["evap", "cond", "prec", "coll"];
              if (q.steps.join() !== want.join()) out.push(`${lv}: loop ${q.steps}`);
            }
            const steps = quiz.map((q) => q.step);
            if (quiz.length && new Set(steps.slice(0, 4)).size !== 4) out.push(`${lv}/${m}/${size}: first four not all words`);
            for (let i = 1; i < steps.length; i++) if (steps[i] === steps[i - 1]) out.push(`${m}/${size}: same word twice in a row`);
            for (const q of quiz) {
              if (!q.choices.includes(q.step)) out.push(`${q.step}: answer not offered`);
              if (q.choices.length !== (lv === "big" ? 3 : 2)) out.push(`${lv}: ${q.choices.length} choices`);
              if (new Set(q.choices).size !== q.choices.length) out.push("repeated choice");
              if (q.cold && (lv === "little" || !["prec", "coll"].includes(q.step))) out.push(`${lv}/${q.step}: snow`);
            }
          }
        }
      }
    }
    mode = "both"; level = "little"; roundSize = 4;
    return [...new Set(out)].slice(0, 20);
  });
  expect(problems).toEqual([]);
});
